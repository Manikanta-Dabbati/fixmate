package in.fixmate.api.operations;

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
class CustomerRecoveryTest {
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
        db.update("DELETE FROM technician_location WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'recov-tech-%')");
        db.update("DELETE FROM visit_slot WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'recov-cust-%'))");
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'recov-cust-%'))");
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'recov-tech-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'recov-tech-%')");
        db.update("DELETE FROM visit_slot WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'recov-tech-%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'recov-cust-%'))");
        db.update("DELETE FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'recov-cust-%')");
    }

    @Test void customerCanRequestReplacementWhenTechnicianIsDelayedOrUnavailable() throws Exception {
        String tech1 = "recov-tech-" + UUID.randomUUID();
        long tech1Id = createTechnician(tech1);
        approveSkill(tech1Id, "Puncture assistance", 2, true);

        String tech2 = "recov-tech-" + UUID.randomUUID();
        long tech2Id = createTechnician(tech2);
        approveSkill(tech2Id, "Puncture assistance", 2, true);

        // Tech 1 is closer (17.40), Tech 2 is slightly further (17.42)
        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech1)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.40,"lon",78.40))))
            .andReturn().getResponse().getStatus());
        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech2)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.42,"lon",78.42))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("recov-cust-1", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.40, "lon", 78.40, "address", "Roadside", "issue", "Flat"
        )));

        // Tech 1 accepts -> ASSIGNED
        assertEquals(200, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals(tech1Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));

        // Tech 1 is delayed; customer requests replacement
        assertEquals(200, postAction("recov-cust-1", "/bookings/" + bookingId, Map.of(
            "action", "replace", "reason", "Technician not moving"
        )));

        // Core business rule: booking is now OFFERED to Tech 2 (not confirmed until acceptance)
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(tech2Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));

        // Prior technician tech1 is recorded in attempted array
        Object rawAttempted = db.queryForObject("SELECT attempted FROM booking WHERE id=?", Object.class, bookingId);
        Long[] attempted = rawAttempted instanceof java.sql.Array a ? (Long[]) a.getArray() : (Long[]) rawAttempted;
        assertTrue(Arrays.asList(attempted).contains(tech1Id));

        // Tech 2 accepts -> confirmed
        assertEquals(200, postAction(tech2, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals("ASSIGNED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(tech2Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));
    }

    @Test void oldTechnicianCannotActAfterReplacement() throws Exception {
        String tech1 = "recov-tech-" + UUID.randomUUID();
        long tech1Id = createTechnician(tech1);
        approveSkill(tech1Id, "Puncture assistance", 2, true);

        String tech2 = "recov-tech-" + UUID.randomUUID();
        long tech2Id = createTechnician(tech2);
        approveSkill(tech2Id, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech1)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.40,"lon",78.40))))
            .andReturn().getResponse().getStatus());
        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech2)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.42,"lon",78.42))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("recov-cust-2", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.40, "lon", 78.40, "address", "Roadside", "issue", "Puncture"
        )));
        assertEquals(200, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "accept")));

        // Customer replaces tech1
        assertEquals(200, postAction("recov-cust-2", "/bookings/" + bookingId, Map.of("action", "replace")));

        // Tech 1 attempts enroute or arrive -> 409 Conflict
        assertEquals(409, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "enroute")));
        assertEquals(409, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "arrive")));
    }

    @Test void cancelWithReasonRecordsCancelReason() throws Exception {
        String tech = "recov-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.40,"lon",78.40))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("recov-cust-3", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.40, "lon", 78.40, "address", "Roadside", "issue", "Puncture"
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));

        // Customer cancels with free reason
        assertEquals(200, postAction("recov-cust-3", "/bookings/" + bookingId, Map.of(
            "action", "cancel", "reason", "Customer roadside assistance not needed"
        )));

        assertEquals("CANCELLED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals("Customer roadside assistance not needed",
            db.queryForObject("SELECT cancel_reason FROM booking WHERE id=?", String.class, bookingId));
    }

    @Test void customerCanAcknowledgeDelayWithWaitAction() throws Exception {
        String tech = "recov-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.40,"lon",78.40))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("recov-cust-4", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.40, "lon", 78.40, "address", "Roadside", "issue", "Puncture"
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));

        // Flag delay
        db.update("UPDATE booking SET delay_alerted=true WHERE id=?", bookingId);
        assertTrue(db.queryForObject("SELECT delay_alerted FROM booking WHERE id=?", Boolean.class, bookingId));

        // Customer chooses to wait
        assertEquals(200, postAction("recov-cust-4", "/bookings/" + bookingId, Map.of("action", "wait")));
        assertFalse(db.queryForObject("SELECT delay_alerted FROM booking WHERE id=?", Boolean.class, bookingId));
        assertEquals("ASSIGNED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
    }
}
