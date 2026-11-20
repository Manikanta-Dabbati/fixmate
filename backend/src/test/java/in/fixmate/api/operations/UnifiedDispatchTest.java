package in.fixmate.api.operations;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @ActiveProfiles("production") @AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="FIXMATE_TEST_DATABASE",matches="true")
class UnifiedDispatchTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    @Autowired Dispatch dispatch;
    private static final String API = "/api/v1/work";

    @TestConfiguration
    static class Identity {
        @Bean ClientRegistrationRepository clientRegistrationRepository(){
            var client=ClientRegistration.withRegistrationId("fixmate").clientId("test").clientId("test").clientSecret("test")
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE).scope("openid")
                .redirectUri("{baseUrl}/login/oauth2/code/fixmate").authorizationUri("https://id.test/authorize")
                .tokenUri("https://id.test/token").jwkSetUri("https://id.test/keys").build();
            return new InMemoryClientRegistrationRepository(client);
        }
    }

    private RequestPostProcessor user(String subject){
        return oidcLogin().idToken(t->t.subject(subject).issuer("https://id.test").claim("name",subject));
    }
    private int postAction(String subject, String path, Object body) throws Exception {
        return mvc.perform(post(API+path).with(user(subject)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(body))).andReturn().getResponse().getStatus();
    }
    private long createTechnician(String subject) throws Exception {
        mvc.perform(get(API+"/dashboard").with(user(subject))).andExpect(status().isOk());
        long techId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, subject);
        assertEquals(200, postAction("owner", "/technicians/" + techId, Map.of()));
        return techId;
    }
    private void approveSkill(long techId, String service, int wheels, boolean tube) {
        db.update("""
            INSERT INTO technician_skill(technician,service,wheels,tube,status,approved_at)
            VALUES(?,?,?,?,'APPROVED',now())
            ON CONFLICT(technician,service) DO UPDATE SET wheels=excluded.wheels,tube=excluded.tube,status='APPROVED'
            """, techId, service, wheels, tube);
    }
    private void setOnline(String subject, long techId, String service, int wheels, double lat, double lon) throws Exception {
        approveSkill(techId, service, wheels, false);
        assertEquals(200, mvc.perform(put(API + "/availability").with(user(subject)).with(csrf())
            .contentType("application/json").content(json.writeValueAsBytes(Map.of(
                "service", service, "wheels", wheels, "lat", lat, "lon", lon
            )))).andReturn().getResponse().getStatus());
    }

    @BeforeEach @AfterEach void cleanup() {
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'ud-tech-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'ud-tech-%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'ud-cust-%'))");
        db.update("DELETE FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'ud-cust-%')");
    }

    @Test void immediateDispatchWorksAcrossAllServicesWith120sTimeout() throws Exception {
        // Test all non-roadside services: Vehicle repair, AC repair, TV repair, Washing machine repair
        List<String> services = List.of("Vehicle repair", "AC repair", "TV repair", "Washing machine repair");
        for (String service : services) {
            String techSubject = "ud-tech-" + UUID.randomUUID();
            long techId = createTechnician(techSubject);
            setOnline(techSubject, techId, service, 4, 17.40, 78.40);

            UUID bookingId = UUID.randomUUID();
            String cust = "ud-cust-" + UUID.randomUUID();
            assertEquals(200, postAction(cust, "/bookings", Map.of(
                "id", bookingId, "service", service, "wheels", 4, "tyre", "Unknown",
                "lat", 17.41, "lon", 78.41, "address", "Hyd Home", "issue", service + " urgent issue",
                "dispatch", true
            )));

            // Core business rule: automatically OFFERED with ~120s timeout
            assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
            assertEquals(techId, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));

            OffsetDateTime expires = db.queryForObject("SELECT expires FROM booking WHERE id=?", OffsetDateTime.class, bookingId);
            OffsetDateTime now = db.queryForObject("SELECT clock_timestamp()", OffsetDateTime.class);
            assertNotNull(expires);
            long secs = Duration.between(now, expires).toSeconds();
            assertTrue(secs >= 105 && secs <= 125, "Urgent offer expiration for " + service + " must be ~120s but was: " + secs);

            // Explicit technician acceptance confirms the booking
            assertEquals(200, postAction(techSubject, "/bookings/" + bookingId, Map.of("action", "accept")));
            assertEquals("ASSIGNED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        }
    }

    @Test void progressiveSearchRadiusExpandsFrom15kmTo25km() throws Exception {
        // Customer at (17.40, 78.40)
        // Tech 1: 17.55 latitude -> ~16.65 km distance (outside 15km, inside 25km)
        String tech1 = "ud-tech-" + UUID.randomUUID();
        long tech1Id = createTechnician(tech1);
        setOnline(tech1, tech1Id, "AC repair", 4, 17.55, 78.40);

        // Tech 2: 17.70 latitude -> ~33.3 km distance (outside 25km operating boundary)
        String tech2 = "ud-tech-" + UUID.randomUUID();
        long tech2Id = createTechnician(tech2);
        setOnline(tech2, tech2Id, "AC repair", 4, 17.70, 78.40);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("ud-cust-radius", "/bookings", Map.of(
            "id", bookingId, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.40, "lon", 78.40, "address", "Hyd South", "issue", "Cooling failure",
            "dispatch", true
        )));

        // No candidate in 15km, expanded to 25km: Tech 1 receives offer!
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(tech1Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));
    }

    @Test void declinedOfferAdvancesAcrossProgressiveRadius() throws Exception {
        // Tech 1 at 17.45 lat -> ~5.5 km (within 15km)
        String tech1 = "ud-tech-" + UUID.randomUUID();
        long tech1Id = createTechnician(tech1);
        setOnline(tech1, tech1Id, "TV repair", 2, 17.45, 78.40);

        // Tech 2 at 17.56 lat -> ~17.7 km (outside 15km, within 25km)
        String tech2 = "ud-tech-" + UUID.randomUUID();
        long tech2Id = createTechnician(tech2);
        setOnline(tech2, tech2Id, "TV repair", 2, 17.56, 78.40);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("ud-cust-advance", "/bookings", Map.of(
            "id", bookingId, "service", "TV repair", "wheels", 2, "tyre", "Unknown",
            "lat", 17.40, "lon", 78.40, "address", "Hyd Center", "issue", "Display panel broken",
            "dispatch", true
        )));

        // Offered to Tech 1 first (closest within 15km)
        assertEquals(tech1Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Tech 1 declines -> advances to Tech 2 in expanded radius (25km)
        assertEquals(200, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "decline")));
        assertEquals(tech2Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Tech 2 accepts
        assertEquals(200, postAction(tech2, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals("ASSIGNED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
    }

    @Test void exhaustedCandidatesAcrossOperatingAreaMarksBookingUnavailable() throws Exception {
        // Tech at ~35 km (outside 25km)
        String tech = "ud-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        setOnline(tech, techId, "Washing machine repair", 4, 17.75, 78.40);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("ud-cust-exhausted", "/bookings", Map.of(
            "id", bookingId, "service", "Washing machine repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.40, "lon", 78.40, "address", "Hyd East", "issue", "Drum leak",
            "dispatch", true
        )));

        // Exceeds 25km boundary -> marked UNAVAILABLE for admin escalation
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertNull(db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));
        assertTrue(db.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM booking_event WHERE booking=? AND state='UNAVAILABLE')
            """, Boolean.class, bookingId));
    }

    @Test void tyreRequirementEnforcedOnlyOnPunctureAssistance() throws Exception {
        db.update("DELETE FROM availability");
        String tech = "ud-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        // Tech has tube = false
        approveSkill(techId, "Puncture assistance", 4, false);
        approveSkill(techId, "Vehicle repair", 4, false);
        setOnline(tech, techId, "Puncture assistance", 4, 17.41, 78.41);

        // 1. Puncture request with Tube-type tyre -> Tech cannot be matched because tube=false
        UUID puncBooking = UUID.randomUUID();
        assertEquals(200, postAction("ud-cust-tube", "/bookings", Map.of(
            "id", puncBooking, "service", "Puncture assistance", "wheels", 4, "tyre", "Tube-type",
            "lat", 17.40, "lon", 78.40, "address", "Roadside", "issue", "Flat tube tyre"
        )));
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, puncBooking));

        // 2. Vehicle repair request with Unknown tyre -> Tech CAN be matched despite tube=false
        setOnline(tech, techId, "Vehicle repair", 4, 17.41, 78.41);
        UUID vehBooking = UUID.randomUUID();
        assertEquals(200, postAction("ud-cust-tube", "/bookings", Map.of(
            "id", vehBooking, "service", "Vehicle repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.40, "lon", 78.40, "address", "Roadside", "issue", "Brake noise",
            "dispatch", true
        )));
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, vehBooking));
        assertEquals(techId, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, vehBooking));
    }
}
