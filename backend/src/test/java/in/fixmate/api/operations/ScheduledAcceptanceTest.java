package in.fixmate.api.operations;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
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
class ScheduledAcceptanceTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    @Autowired Dispatch dispatch;
    private static final String API = "/api/v1/work";

    @TestConfiguration
    static class Identity {
        @Bean ClientRegistrationRepository clientRegistrationRepository(){
            var client=ClientRegistration.withRegistrationId("fixmate").clientId("test").clientSecret("test")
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

    @AfterEach void cleanup() {
        db.update("DELETE FROM visit_slot WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'customer-sched-%'))");
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'customer-sched-%'))");
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'sched-acc-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'sched-acc-%')");
        db.update("DELETE FROM visit_slot WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'sched-acc-%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'customer-sched-%'))");
        db.update("DELETE FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'customer-sched-%')");
    }

    @Test void scheduledSlotBookingCreatesOfferWith300sTimeoutAndRequiresAcceptance() throws Exception {
        String tech = "sched-acc-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "AC repair", 4, false);

        OffsetDateTime starts = OffsetDateTime.now().plusDays(2).withNano(0);
        assertEquals(200, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", starts.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));
        UUID slotId = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, techId);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("customer-sched-1", "/bookings", Map.of(
            "id", bookingId, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.4, "lon", 78.4, "address", "Residence", "issue", "Cooling issue", "slot", slotId
        )));

        // Core business rule: booking is OFFERED, not yet SCHEDULED
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(techId, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));

        // 300-second acceptance timeout verification
        OffsetDateTime expires = db.queryForObject("SELECT expires FROM booking WHERE id=?", OffsetDateTime.class, bookingId);
        OffsetDateTime now = db.queryForObject("SELECT clock_timestamp()", OffsetDateTime.class);
        assertNotNull(expires);
        long remainingSeconds = Duration.between(now, expires).toSeconds();
        assertTrue(remainingSeconds >= 285 && remainingSeconds <= 305,
            "Scheduled offer expiration must be ~300s, but was: " + remainingSeconds);

        // Explicit technician acceptance transitions to SCHEDULED
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals("SCHEDULED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
    }

    @Test void declinedScheduledOfferFreesSlotAndAdvances() throws Exception {
        String tech = "sched-acc-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "AC repair", 4, false);
        db.update("DELETE FROM technician_skill WHERE service='AC repair' AND technician != ?", techId);
        db.update("DELETE FROM visit_slot WHERE service='AC repair' AND technician != ?", techId);

        OffsetDateTime starts = OffsetDateTime.now().plusDays(3).withNano(0);
        assertEquals(200, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", starts.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));
        UUID slotId = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, techId);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("customer-sched-2", "/bookings", Map.of(
            "id", bookingId, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.4, "lon", 78.4, "address", "Residence", "issue", "Filter repair", "slot", slotId
        )));

        // Slot is reserved while offered
        assertEquals(bookingId, db.queryForObject("SELECT booking FROM visit_slot WHERE id=?", UUID.class, slotId));

        // Technician declines
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "decline")));

        // Slot is released
        assertNull(db.queryForObject("SELECT booking FROM visit_slot WHERE id=?", UUID.class, slotId));
        // Booking marked UNAVAILABLE since no other candidate
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
    }

    @Test void expiredScheduledOfferCannotBeAcceptedAndFreesSlot() throws Exception {
        String tech = "sched-acc-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "AC repair", 4, false);
        db.update("DELETE FROM technician_skill WHERE service='AC repair' AND technician != ?", techId);
        db.update("DELETE FROM visit_slot WHERE service='AC repair' AND technician != ?", techId);

        OffsetDateTime starts = OffsetDateTime.now().plusDays(4).withNano(0);
        assertEquals(200, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", starts.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));
        UUID slotId = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, techId);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("customer-sched-3", "/bookings", Map.of(
            "id", bookingId, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.4, "lon", 78.4, "address", "Residence", "issue", "Filter repair", "slot", slotId
        )));

        // Force expiry
        db.update("UPDATE booking SET expires = clock_timestamp() - interval '1 second' WHERE id=?", bookingId);

        // Cannot accept expired offer
        assertEquals(409, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));

        // Expiration processor runs -> slot released and booking marked UNAVAILABLE
        dispatch.expire();
        assertNull(db.queryForObject("SELECT booking FROM visit_slot WHERE id=?", UUID.class, slotId));
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
    }

    @Test void durationAwareCapacityRejectsOverlappingAppointment() throws Exception {
        String tech = "sched-acc-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "AC repair", 4, false);

        OffsetDateTime starts = OffsetDateTime.now().plusDays(5).withNano(0);
        assertEquals(200, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", starts.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));
        UUID slotId = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, techId);

        UUID booking1 = UUID.randomUUID();
        assertEquals(200, postAction("customer-sched-4", "/bookings", Map.of(
            "id", booking1, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.4, "lon", 78.4, "address", "Residence", "issue", "No cooling", "slot", slotId
        )));
        assertEquals(200, postAction(tech, "/bookings/" + booking1, Map.of("action", "accept")));
        assertEquals("SCHEDULED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, booking1));

        // AC repair duration is 90 mins + 30 mins buffer = 120 mins window
        // An overlapping appointment at starts + 60 mins cannot be scheduled (fixmate_technician_busy returns true)
        assertTrue(db.queryForObject("SELECT fixmate_technician_busy(?, ?, NULL)", Boolean.class, techId, starts.plusMinutes(60)));

        // An appointment outside the 120 min window (starts + 150 mins) is NOT busy
        assertFalse(db.queryForObject("SELECT fixmate_technician_busy(?, ?, NULL)", Boolean.class, techId, starts.plusMinutes(150)));
    }

    @Test void scheduledFallbackTriesNextCandidateWithProvisionalHoldBeforeUnavailable() throws Exception {
        String tech1 = "sched-acc-" + UUID.randomUUID();
        long tech1Id = createTechnician(tech1);
        approveSkill(tech1Id, "AC repair", 4, false);

        String tech2 = "sched-acc-" + UUID.randomUUID();
        long tech2Id = createTechnician(tech2);
        approveSkill(tech2Id, "AC repair", 4, false);
        db.update("DELETE FROM technician_skill WHERE service='AC repair' AND technician NOT IN (?, ?)", tech1Id, tech2Id);
        db.update("DELETE FROM visit_slot WHERE service='AC repair' AND technician NOT IN (?, ?)", tech1Id, tech2Id);

        OffsetDateTime starts = OffsetDateTime.now().plusDays(6).withNano(0);
        assertEquals(200, postAction(tech1, "/slots", Map.of(
            "service", "AC repair", "starts", starts.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));
        UUID slot1 = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, tech1Id);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("customer-sched-5", "/bookings", Map.of(
            "id", bookingId, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.4, "lon", 78.4, "address", "Residence", "issue", "Cooling failure", "slot", slot1
        )));

        // Tech 1 has the active offer
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(tech1Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));

        // Tech 1 declines -> automatic scheduled fallback to Tech 2 with provisional appointment hold
        assertEquals(200, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "decline")));

        // Tech 1's slot hold is released
        assertNull(db.queryForObject("SELECT booking FROM visit_slot WHERE id=?", UUID.class, slot1));

        // Booking remains OFFERED to Tech 2!
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(tech2Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));

        // Provisional hold exists on visit_slot for Tech 2
        UUID provSlot = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND booking=?", UUID.class, tech2Id, bookingId);
        assertNotNull(provSlot);
        assertTrue(db.queryForObject("SELECT provisional FROM visit_slot WHERE id=?", Boolean.class, provSlot));

        // Tech 2 accepts -> confirms appointment and clears provisional flag
        assertEquals(200, postAction(tech2, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals("SCHEDULED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertFalse(db.queryForObject("SELECT provisional FROM visit_slot WHERE id=?", Boolean.class, provSlot));
    }

    @Test void scheduledOfferTimeoutAdvancesToNextEligibleCandidate() throws Exception {
        String tech1 = "sched-acc-" + UUID.randomUUID();
        long tech1Id = createTechnician(tech1);
        approveSkill(tech1Id, "AC repair", 4, false);

        String tech2 = "sched-acc-" + UUID.randomUUID();
        long tech2Id = createTechnician(tech2);
        approveSkill(tech2Id, "AC repair", 4, false);
        db.update("DELETE FROM technician_skill WHERE service='AC repair' AND technician NOT IN (?, ?)", tech1Id, tech2Id);
        db.update("DELETE FROM visit_slot WHERE service='AC repair' AND technician NOT IN (?, ?)", tech1Id, tech2Id);

        OffsetDateTime starts = OffsetDateTime.now().plusDays(7).withNano(0);
        assertEquals(200, postAction(tech1, "/slots", Map.of(
            "service", "AC repair", "starts", starts.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));
        UUID slot1 = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, tech1Id);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("customer-sched-6", "/bookings", Map.of(
            "id", bookingId, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.4, "lon", 78.4, "address", "Residence", "issue", "No cooling", "slot", slot1
        )));

        // Force expiry on Tech 1's offer
        db.update("UPDATE booking SET expires = clock_timestamp() - interval '1 second' WHERE id=?", bookingId);

        // Expiration processor runs -> advances to Tech 2 with provisional hold
        dispatch.expire();

        // Tech 1's slot hold was released
        assertNull(db.queryForObject("SELECT booking FROM visit_slot WHERE id=?", UUID.class, slot1));

        // Tech 2 receives offer
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(tech2Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));

        // Tech 2 also declines -> all candidates exhausted -> transitions to UNAVAILABLE
        assertEquals(200, postAction(tech2, "/bookings/" + bookingId, Map.of("action", "decline")));
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertNull(db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));
        // Provisional hold is cleaned up
        assertEquals(0, db.queryForObject("SELECT count(*) FROM visit_slot WHERE booking=?", Integer.class, bookingId));
    }
}
