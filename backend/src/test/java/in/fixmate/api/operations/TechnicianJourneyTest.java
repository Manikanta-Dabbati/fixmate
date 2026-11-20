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
class TechnicianJourneyTest {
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
        db.update("DELETE FROM technician_location WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'journey-tech-%')");
        db.update("DELETE FROM visit_slot WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'journey-cust-%'))");
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'journey-cust-%'))");
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'journey-tech-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'journey-tech-%')");
        db.update("DELETE FROM visit_slot WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'journey-tech-%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'journey-cust-%'))");
        db.update("DELETE FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'journey-cust-%')");
    }

    @Test void onlyAssignedTechnicianCanMarkEnroute() throws Exception {
        String tech1 = "journey-tech-" + UUID.randomUUID();
        long tech1Id = createTechnician(tech1);
        approveSkill(tech1Id, "Puncture assistance", 2, true);

        String tech2 = "journey-tech-" + UUID.randomUUID();
        long tech2Id = createTechnician(tech2);
        approveSkill(tech2Id, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech1)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("journey-cust-1", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.4, "lon", 78.4, "address", "Roadside Point", "issue", "Flat tyre"
        )));

        // Tech 1 accepts the offer -> becomes ASSIGNED
        assertEquals(200, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals("ASSIGNED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Tech 2 (unassigned) attempts enroute -> 409 Conflict
        assertEquals(409, postAction(tech2, "/bookings/" + bookingId, Map.of("action", "enroute")));

        // Customer attempts enroute -> 409 Conflict
        assertEquals(409, postAction("journey-cust-1", "/bookings/" + bookingId, Map.of("action", "enroute")));

        // Assigned Tech 1 marks enroute -> 200 OK
        assertEquals(200, postAction(tech1, "/bookings/" + bookingId, Map.of("action", "enroute")));
        assertEquals("ENROUTE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertNotNull(db.queryForObject("SELECT departed_at FROM booking WHERE id=?", OffsetDateTime.class, bookingId));
    }

    @Test void enrouteCannotOccurBeforeAcceptance() throws Exception {
        String tech = "journey-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("journey-cust-2", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.4, "lon", 78.4, "address", "Roadside Point", "issue", "Puncture"
        )));

        // Booking is OFFERED, not yet accepted
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Attempting enroute before acceptance fails
        assertEquals(409, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));
    }

    @Test void validEnrouteToArrivedTransitionSucceeds() throws Exception {
        String tech = "journey-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "AC repair", 4, false);

        OffsetDateTime starts = OffsetDateTime.now().plusMinutes(10).withNano(0);
        assertEquals(200, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", starts.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));
        UUID slotId = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, techId);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("journey-cust-3", "/bookings", Map.of(
            "id", bookingId, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.4, "lon", 78.4, "address", "Residence", "issue", "Cooling issue", "slot", slotId
        )));

        // Tech accepts -> SCHEDULED
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals("SCHEDULED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Tech starts travel -> ENROUTE
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));
        assertEquals("ENROUTE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertNotNull(db.queryForObject("SELECT departed_at FROM booking WHERE id=?", OffsetDateTime.class, bookingId));

        // Tech reaches location -> ARRIVED
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "arrive")));
        assertEquals("ARRIVED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertNotNull(db.queryForObject("SELECT arrived_at FROM booking WHERE id=?", OffsetDateTime.class, bookingId));
    }

    @Test void scheduledAppointmentRejectsPrematureEnroute() throws Exception {
        String tech = "journey-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "AC repair", 4, false);

        // Appointment 3 days in future
        OffsetDateTime starts = OffsetDateTime.now().plusDays(3).withNano(0);
        assertEquals(200, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", starts.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));
        UUID slotId = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, techId);

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("journey-cust-4", "/bookings", Map.of(
            "id", bookingId, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.4, "lon", 78.4, "address", "Residence", "issue", "Checkup", "slot", slotId
        )));

        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals("SCHEDULED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Attempting enroute 3 days ahead fails with 409 Conflict
        assertEquals(409, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));
        assertEquals("SCHEDULED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
    }

    @Test void invalidStateTransitionsFail() throws Exception {
        String tech = "journey-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("journey-cust-5", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.4, "lon", 78.4, "address", "Roadside", "issue", "Leak"
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));

        // Cannot quote while still enroute
        assertEquals(409, postAction(tech, "/bookings/" + bookingId, Map.of("action", "quote", "amount", 100, "note", "Repair")));

        // Cannot complete while enroute
        assertEquals(409, postAction(tech, "/bookings/" + bookingId, Map.of("action", "complete")));

        // State remains ENROUTE
        assertEquals("ENROUTE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
    }

    @Test void quoteApproveCompletePaymentFlowSucceeds() throws Exception {
        String tech = "journey-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Vehicle repair", 4, false);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Vehicle repair","wheels",4,"tube",false,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("journey-cust-6", "/bookings", Map.of(
            "id", bookingId, "service", "Vehicle repair", "wheels", 4, "tyre", "Tubeless",
            "lat", 17.4, "lon", 78.4, "address", "Roadside", "issue", "Brake noise", "dispatch", true
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "arrive")));

        // Quote
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "quote", "amount", 1500, "note", "Brake pads replacement")));
        assertEquals("QUOTED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Customer approves quote
        assertEquals(200, postAction("journey-cust-6", "/bookings/" + bookingId, Map.of("action", "approve", "amount", 1500, "note", "Brake pads replacement")));
        assertEquals("WORKING", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Complete
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "complete")));
        assertEquals("COMPLETED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Admin records payment
        assertEquals(200, postAction("owner", "/bookings/" + bookingId, Map.of("action", "paid")));
        assertTrue(db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId));

        // Customer rates
        assertEquals(200, postAction("journey-cust-6", "/bookings/" + bookingId, Map.of("action", "rate", "amount", 5)));
        assertEquals(5, db.queryForObject("SELECT rating FROM booking WHERE id=?", Integer.class, bookingId));
    }

    @Test void technicianDemotionRejectedWhileEnroute() throws Exception {
        String tech = "journey-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 2, true);

        assertEquals(200, mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",2,"tube",true,"lat",17.4,"lon",78.4))))
            .andReturn().getResponse().getStatus());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("journey-cust-7", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 2, "tyre", "Tubeless",
            "lat", 17.4, "lon", 78.4, "address", "Roadside", "issue", "Flat"
        )));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals(200, postAction(tech, "/bookings/" + bookingId, Map.of("action", "enroute")));

        // Admin tries to demote technician while enroute -> 409 Conflict
        int demoteStatus = mvc.perform(delete(API+"/technicians/" + techId).with(user("owner")).with(csrf()))
            .andReturn().getResponse().getStatus();
        assertEquals(409, demoteStatus);
    }
}
