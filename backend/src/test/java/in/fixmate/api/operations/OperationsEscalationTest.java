package in.fixmate.api.operations;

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
class OperationsEscalationTest {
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
    private void approveSkill(long techId, String service, int wheels) {
        db.update("""
            INSERT INTO technician_skill(technician,service,wheels,tube,status,approved_at)
            VALUES(?,?,?,false,'APPROVED',now())
            ON CONFLICT(technician,service) DO UPDATE SET wheels=excluded.wheels,status='APPROVED'
            """, techId, service, wheels);
    }
    private void setOnline(String subject, long techId, String service, int wheels, double lat, double lon) throws Exception {
        approveSkill(techId, service, wheels);
        assertEquals(200, mvc.perform(put(API + "/availability").with(user(subject)).with(csrf())
            .contentType("application/json").content(json.writeValueAsBytes(Map.of(
                "service", service, "wheels", wheels, "lat", lat, "lon", lon
            )))).andReturn().getResponse().getStatus());
    }

    @AfterEach void cleanup() {
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'ops-tech-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'ops-tech-%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'ops-cust-%'))");
        db.update("DELETE FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'ops-cust-%')");
    }

    @Test void adminCanViewEscalatedBookingsQueue() throws Exception {
        UUID bookingId = UUID.randomUUID();
        // Create an unallocated booking that ends in UNAVAILABLE
        assertEquals(200, postAction("ops-cust-1", "/bookings", Map.of(
            "id", bookingId, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.40, "lon", 78.40, "address", "Hyd West", "issue", "Gas recharge needed",
            "dispatch", true
        )));
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Admin views escalation queue
        var res = mvc.perform(get(API + "/admin/escalations").with(user("owner")))
            .andExpect(status().isOk()).andReturn();
        List<Map<String,Object>> escalations = json.readValue(res.getResponse().getContentAsString(), List.class);
        assertTrue(escalations.stream().anyMatch(e -> bookingId.toString().equals(e.get("id"))),
            "Escalation queue must contain unallocated booking: " + bookingId);
    }

    @Test void adminCanRedispatchUnavailableBooking() throws Exception {
        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("ops-cust-2", "/bookings", Map.of(
            "id", bookingId, "service", "Vehicle repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.40, "lon", 78.40, "address", "Hyd North", "issue", "Engine warning light",
            "dispatch", true
        )));
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // A qualified technician now comes online
        String techSubject = "ops-tech-" + UUID.randomUUID();
        long techId = createTechnician(techSubject);
        setOnline(techSubject, techId, "Vehicle repair", 4, 17.41, 78.41);

        // Admin redispatches the booking
        assertEquals(200, postAction("owner", "/admin/bookings/" + bookingId + "/redispatch", Map.of()));

        // Booking is now OFFERED to the newly available technician
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(techId, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));
        assertTrue(db.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM booking_event WHERE booking=? AND state='REDISPATCHED')
            """, Boolean.class, bookingId));

        // Technician accepts redispatched offer
        assertEquals(200, postAction(techSubject, "/bookings/" + bookingId, Map.of("action", "accept")));
        assertEquals("ASSIGNED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
    }

    @Test void authorizationEnforcedOnEscalationEndpoints() throws Exception {
        String techSubject = "ops-tech-" + UUID.randomUUID();
        createTechnician(techSubject);

        // Technicians and customers cannot view admin escalations queue
        mvc.perform(get(API + "/admin/escalations").with(user(techSubject))).andExpect(status().isForbidden());
        mvc.perform(get(API + "/admin/escalations").with(user("ops-cust-anon"))).andExpect(status().isForbidden());

        // Technicians and customers cannot redispatch bookings
        UUID fakeBooking = UUID.randomUUID();
        mvc.perform(post(API + "/admin/bookings/" + fakeBooking + "/redispatch").with(user(techSubject)).with(csrf()))
            .andExpect(status().isForbidden());
        mvc.perform(post(API + "/admin/bookings/" + fakeBooking + "/redispatch").with(user("ops-cust-anon")).with(csrf()))
            .andExpect(status().isForbidden());
    }

    @Test void dashboardIncludesEscalationsCountForAdmin() throws Exception {
        UUID bookingId = UUID.randomUUID();
        postAction("ops-cust-dash", "/bookings", Map.of(
            "id", bookingId, "service", "TV repair", "wheels", 2, "tyre", "Unknown",
            "lat", 17.40, "lon", 78.40, "address", "Hyd South", "issue", "Sound not working",
            "dispatch", true
        ));
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Admin dashboard reflects escalation count
        var adminDash = mvc.perform(get(API + "/dashboard").with(user("owner")))
            .andExpect(status().isOk()).andReturn();
        Map<String,Object> adminBoard = json.readValue(adminDash.getResponse().getContentAsString(), Map.class);
        assertTrue(((Number)adminBoard.get("escalationsCount")).intValue() >= 1,
            "Admin dashboard must include positive escalationsCount");

        // Customer dashboard has 0 escalationsCount
        var custDash = mvc.perform(get(API + "/dashboard").with(user("ops-cust-dash")))
            .andExpect(status().isOk()).andReturn();
        Map<String,Object> custBoard = json.readValue(custDash.getResponse().getContentAsString(), Map.class);
        assertEquals(0, ((Number)custBoard.get("escalationsCount")).intValue());
    }
}
