package in.fixmate.api.operations;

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
class TechnicianPresenceTest {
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

    @AfterEach void cleanup() {
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'pres-tech-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'pres-tech-%')");
    }

    @Test void technicianCanGoOnlineAndReportLocationHeartbeat() throws Exception {
        String tech = "pres-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 4, true);

        // Go online
        mvc.perform(put(API + "/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service", "Puncture assistance", "wheels", 4, "tube", true, "lat", 17.4, "lon", 78.4))))
            .andExpect(status().isOk());

        // Initial presence check
        var presRes = mvc.perform(get(API + "/presence").with(user(tech))).andExpect(status().isOk()).andReturn();
        Map<String, Object> pres = json.readValue(presRes.getResponse().getContentAsString(), Map.class);
        assertTrue((Boolean) pres.get("online"));
        assertTrue((Boolean) pres.get("fresh"));
        assertEquals(17.4, ((Number) pres.get("lat")).doubleValue(), 0.001);

        // Heartbeat location update
        assertEquals(200, postAction(tech, "/presence/location", Map.of("lat", 17.415, "lon", 78.425)));

        // Presence reflects new location
        var updatedRes = mvc.perform(get(API + "/presence").with(user(tech))).andExpect(status().isOk()).andReturn();
        Map<String, Object> updated = json.readValue(updatedRes.getResponse().getContentAsString(), Map.class);
        assertEquals(17.415, ((Number) updated.get("lat")).doubleValue(), 0.001);
        assertEquals(78.425, ((Number) updated.get("lon")).doubleValue(), 0.001);
    }

    @Test void heartbeatRejectedWhenTechnicianIsOffline() throws Exception {
        String tech = "pres-tech-" + UUID.randomUUID();
        createTechnician(tech);
        // Offline heartbeat returns conflict
        assertEquals(409, postAction(tech, "/presence/location", Map.of("lat", 17.4, "lon", 78.4)));
    }

    @Test void staleLocationHeartbeatExcludesTechnicianFromImmediateDispatch() throws Exception {
        String tech = "pres-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Puncture assistance", 4, true);

        mvc.perform(put(API + "/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service", "Puncture assistance", "wheels", 4, "tube", true, "lat", 17.4, "lon", 78.4))))
            .andExpect(status().isOk());

        // Age heartbeat beyond 30 minutes
        db.update("UPDATE availability SET updated_at = now() - interval '31 minutes' WHERE technician=?", techId);

        // Presence endpoint reports stale
        var presRes = mvc.perform(get(API + "/presence").with(user(tech))).andExpect(status().isOk()).andReturn();
        Map<String, Object> pres = json.readValue(presRes.getResponse().getContentAsString(), Map.class);
        assertTrue((Boolean) pres.get("online"));
        assertFalse((Boolean) pres.get("fresh"));

        // Immediate dispatch skips stale technician
        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("pres-customer", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 4,
            "tyre", "Unknown", "lat", 17.4, "lon", 78.4, "address", "Highway", "issue", "Flat"
        )));
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Fresh heartbeat restores dispatch eligibility
        assertEquals(200, postAction(tech, "/presence/location", Map.of("lat", 17.4, "lon", 78.4)));
        UUID bookingId2 = UUID.randomUUID();
        assertEquals(200, postAction("pres-customer-2", "/bookings", Map.of(
            "id", bookingId2, "service", "Puncture assistance", "wheels", 4,
            "tyre", "Unknown", "lat", 17.4, "lon", 78.4, "address", "Highway", "issue", "Flat"
        )));
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId2));
        assertEquals(techId, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId2));
    }

    @Test void goingOfflineAdvancesPendingOfferToNextCandidate() throws Exception {
        String tech1 = "pres-tech-" + UUID.randomUUID();
        String tech2 = "pres-tech-" + UUID.randomUUID();
        long tech1Id = createTechnician(tech1);
        long tech2Id = createTechnician(tech2);
        approveSkill(tech1Id, "Puncture assistance", 4, true);
        approveSkill(tech2Id, "Puncture assistance", 4, true);

        mvc.perform(put(API + "/availability").with(user(tech1)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service", "Puncture assistance", "wheels", 4, "tube", true, "lat", 17.401, "lon", 78.401))))
            .andExpect(status().isOk());
        mvc.perform(put(API + "/availability").with(user(tech2)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service", "Puncture assistance", "wheels", 4, "tube", true, "lat", 17.410, "lon", 78.410))))
            .andExpect(status().isOk());

        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("pres-customer-off", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 4,
            "tyre", "Unknown", "lat", 17.4, "lon", 78.4, "address", "Road", "issue", "Flat"
        )));

        // Tech 1 receives offer
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(tech1Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));

        // Tech 1 goes offline -> offer automatically advances to tech 2!
        mvc.perform(delete(API + "/availability").with(user(tech1)).with(csrf())).andExpect(status().isOk());

        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(tech2Id, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));
    }

    @Test void authorizationEnforcedOnPresenceEndpoints() throws Exception {
        // Customer cannot send location heartbeat
        assertEquals(403, postAction("customer-user", "/presence/location", Map.of("lat", 17.4, "lon", 78.4)));
        // Customer cannot query presence
        mvc.perform(get(API + "/presence").with(user("customer-user"))).andExpect(status().isForbidden());
    }
}
