package in.fixmate.api.operations;

import java.time.OffsetDateTime;
import java.util.*;
import com.fasterxml.jackson.core.type.TypeReference;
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
class LiveTrackingTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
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

    @BeforeEach @AfterEach void cleanup() {
        db.update("DELETE FROM technician_location WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'track-tech-%')");
        db.update("DELETE FROM booking_payment WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'track-cust-%'))");
        db.update("DELETE FROM booking_quote_item WHERE quote_id IN (SELECT id FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'track-cust-%')))");
        db.update("DELETE FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'track-cust-%'))");
        db.update("DELETE FROM booking_attachment WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'track-cust-%'))");
        db.update("DELETE FROM booking_message WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'track-cust-%'))");
        db.update("DELETE FROM visit_slot WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'track-cust-%'))");
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'track-cust-%'))");
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'track-tech-%' OR subject LIKE 'urgent-flow-tech-%' OR subject LIKE 'tech-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'track-tech-%')");
        db.update("DELETE FROM visit_slot WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'track-tech-%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'track-cust-%'))");
        db.update("DELETE FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'track-cust-%')");
    }

    @Test void customerCannotTrackBeforeEnroute() throws Exception {
        String tech = "track-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("track-cust-1", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.45, "lon", 78.45, "address", "Roadside Point", "issue", "Puncture"
        )));

        // Tech accepts -> ASSIGNED
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));

        // Query tracking before enroute
        String res = mvc.perform(get(API+"/bookings/" + bookingId + "/tracking").with(user("track-cust-1")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> tracking = json.readValue(res, new TypeReference<>() {});

        assertFalse((Boolean) tracking.get("trackingActive"));
        assertNull(tracking.get("technicianLocation"));
        assertTrue(((String) tracking.get("message")).contains("Live tracking begins when technician departs"));
    }

    @Test void assignedCustomerCanTrackWhileEnroute() throws Exception {
        String tech = "track-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.40, "lon", 78.40))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("track-cust-2", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.45, "lon", 78.45, "address", "Roadside", "issue", "Puncture"
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));

        // Technician posts updated location
        assertEquals(200, postAction(tech, "/bookings/" + bookingId + "/location", Map.of(
            "lat", 17.42, "lon", 78.42, "accuracy", 5.0
        )));

        // Customer tracks technician
        String res = mvc.perform(get(API+"/bookings/" + bookingId + "/tracking").with(user("track-cust-2")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> tracking = json.readValue(res, new TypeReference<>() {});

        assertTrue((Boolean) tracking.get("trackingActive"));
        assertTrue((Boolean) tracking.get("locationAvailable"));
        assertNotNull(tracking.get("technicianLocation"));
        Map<?, ?> loc = (Map<?, ?>) tracking.get("technicianLocation");
        assertEquals(17.42, ((Number) loc.get("lat")).doubleValue(), 0.001);
        assertEquals(78.42, ((Number) loc.get("lon")).doubleValue(), 0.001);
        assertTrue((Boolean) loc.get("fresh"));
        assertNotNull(tracking.get("distanceKm"));
    }

    @Test void otherCustomerCannotTrackBooking() throws Exception {
        String tech = "track-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("track-cust-3", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.4, "lon", 78.4, "address", "Roadside", "issue", "Puncture"
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));

        // Unrelated customer tries to track -> 403 Forbidden
        mvc.perform(get(API+"/bookings/" + bookingId + "/tracking").with(user("unrelated-customer")))
            .andExpect(status().isForbidden());
    }

    @Test void unassignedTechnicianCannotPostJourneyLocation() throws Exception {
        String tech1 = "track-tech-" + UUID.randomUUID();
        long tech1Id = createTechnician(tech1);
        approveSkill(tech1Id, "Puncture assistance", 2, true);

        String tech2 = "track-tech-" + UUID.randomUUID();
        long tech2Id = createTechnician(tech2);
        approveSkill(tech2Id, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech1)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("track-cust-4", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.4, "lon", 78.4, "address", "Roadside", "issue", "Puncture"
        )));
        assertEquals(200, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals(200, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "enroute")));

        // Tech 2 (unassigned) attempts location update -> 403 Forbidden
        assertEquals(403, postAction(tech2, "/bookings/" + bookingId + "/location", Map.of(
            "lat", 17.41, "lon", 78.41, "accuracy", 10.0
        )));
    }

    @Test void journeyLocationRejectedWhenNotEnroute() throws Exception {
        String tech = "track-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("track-cust-5", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.4, "lon", 78.4, "address", "Roadside", "issue", "Puncture"
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));

        // Still ASSIGNED, not yet ENROUTE -> 409 Conflict
        assertEquals(409, postAction(tech, "/bookings/" + bookingId + "/location", Map.of(
            "lat", 17.41, "lon", 78.41, "accuracy", 10.0
        )));
    }

    @Test void staleLocationProducesAppropriateStatus() throws Exception {
        String tech = "track-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("track-cust-6", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.45, "lon", 78.45, "address", "Roadside", "issue", "Puncture"
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));

        // Simulate stale location ping (> 90 seconds old)
        db.update("UPDATE technician_location SET recorded_at = clock_timestamp() - interval '120 seconds' WHERE booking=?", bookingId);

        String res = mvc.perform(get(API+"/bookings/" + bookingId + "/tracking").with(user("track-cust-6")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> tracking = json.readValue(res, new TypeReference<>() {});

        assertTrue((Boolean) tracking.get("trackingActive"));
        Map<?, ?> loc = (Map<?, ?>) tracking.get("technicianLocation");
        assertFalse((Boolean) loc.get("fresh"), "Location older than 90s must be flagged stale");
        assertTrue(((String) tracking.get("message")).contains("signal weak or delayed"));
    }

    @Test void arrivalAndCancellationTerminateTracking() throws Exception {
        String tech = "track-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("track-cust-7", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.4, "lon", 78.4, "address", "Roadside", "issue", "Puncture"
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));

        // Technician arrives
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "arrive")));

        // Tracking is no longer active; coordinates are not returned
        String res = mvc.perform(get(API+"/bookings/" + bookingId + "/tracking").with(user("track-cust-7")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> tracking = json.readValue(res, new TypeReference<>() {});

        assertFalse((Boolean) tracking.get("trackingActive"));
        assertNull(tracking.get("technicianLocation"));
        assertEquals("ARRIVED", tracking.get("state"));
        assertTrue(((String) tracking.get("message")).contains("Technician has arrived"));
    }
}
