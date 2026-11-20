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
class TechnicianSkillTest {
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
    private void setLocation(String subject, double lat, double lon) throws Exception {
        long techId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, subject);
        approveSkill(techId, "Puncture assistance", 4, true);
        mvc.perform(put(API+"/availability").with(user(subject)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service","Puncture assistance","wheels",4,"tube",true,"lat",lat,"lon",lon))))
            .andExpect(status().isOk());
    }

    @AfterEach void cleanup() {
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'tech-skill-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'tech-skill-%')");
    }

    @Test void technicianCanRequestMultipleSkills() throws Exception {
        String tech = "tech-skill-" + UUID.randomUUID();
        createTechnician(tech);

        // Request Puncture assistance skill
        assertEquals(200, postAction(tech, "/skills", Map.of("service", "Puncture assistance", "wheels", 4, "tube", true)));
        // Request AC repair skill
        assertEquals(200, postAction(tech, "/skills", Map.of("service", "AC repair", "wheels", 2, "tube", false)));

        var res = mvc.perform(get(API + "/skills").with(user(tech))).andExpect(status().isOk()).andReturn();
        List<Map<String,Object>> skills = json.readValue(res.getResponse().getContentAsString(), List.class);
        assertEquals(2, skills.size());
        assertTrue(skills.stream().allMatch(s -> "PENDING".equals(s.get("status"))));
    }

    @Test void pendingSkillIsNotEligibleForDispatchOrSlotBooking() throws Exception {
        String tech = "tech-skill-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        setLocation(tech, 17.4, 78.4);

        // Explicitly set the puncture skill to PENDING
        db.update("UPDATE technician_skill SET status='PENDING' WHERE technician=?", techId);

        // Immediate dispatch must skip technician with PENDING skill
        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("skill-customer", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 4,
            "tyre", "Unknown", "lat", 17.4, "lon", 78.4, "address", "Road", "issue", "Flat"
        )));
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // Slot publishing must be forbidden for unapproved skill (403)
        OffsetDateTime future = OffsetDateTime.now().plusDays(2).withNano(0);
        assertEquals(403, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", future.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));

        // Request AC repair skill -> PENDING
        assertEquals(200, postAction(tech, "/skills", Map.of("service", "AC repair", "wheels", 4, "tube", false)));
        long acSkillId = db.queryForObject("SELECT id FROM technician_skill WHERE technician=? AND service='AC repair'", Long.class, techId);

        // Still forbidden while PENDING (403)
        assertEquals(403, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", future.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));

        // Admin approves AC repair skill
        assertEquals(200, postAction("owner", "/admin/skills/" + acSkillId + "/review", Map.of("action", "approve", "note", "OK")));

        // Now slot publishing succeeds!
        assertEquals(200, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", future.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));
        UUID slotId = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, techId);

        // Customer listing slots sees the approved slot
        var slotListRes = mvc.perform(get(API + "/slots").with(user("skill-customer"))
            .param("service", "AC repair").param("wheels", "4").param("lat", "17.4").param("lon", "78.4"))
            .andExpect(status().isOk()).andReturn();
        List<Map<String,Object>> availableSlots = json.readValue(slotListRes.getResponse().getContentAsString(), List.class);
        assertTrue(availableSlots.stream().anyMatch(s -> slotId.toString().equals(s.get("id"))));

        // Reserving slot succeeds
        UUID acBooking = UUID.randomUUID();
        assertEquals(200, postAction("skill-customer", "/bookings", Map.of(
            "id", acBooking, "service", "AC repair", "wheels", 4, "tyre", "Unknown",
            "lat", 17.4, "lon", 78.4, "address", "Home", "issue", "AC issue", "slot", slotId
        )));
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, acBooking));
        assertEquals(200, postAction(tech, "/bookings/" + acBooking, Map.of("action", "accept")));
        assertEquals("SCHEDULED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, acBooking));
    }

    @Test void adminCanApproveSkillAndEnableDispatch() throws Exception {
        String tech = "tech-skill-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        setLocation(tech, 17.4, 78.4);

        // Set skill to PENDING
        db.update("UPDATE technician_skill SET status='PENDING' WHERE technician=?", techId);
        long skillId = db.queryForObject("SELECT id FROM technician_skill WHERE technician=?", Long.class, techId);

        // Admin checks pending skills
        var adminRes = mvc.perform(get(API + "/admin/skills?status=PENDING").with(user("owner"))).andExpect(status().isOk()).andReturn();
        List<Map<String,Object>> pending = json.readValue(adminRes.getResponse().getContentAsString(), List.class);
        assertTrue(pending.stream().anyMatch(s -> ((Number)s.get("id")).longValue() == skillId));

        // Admin approves skill
        assertEquals(200, postAction("owner", "/admin/skills/" + skillId + "/review", Map.of("action", "approve", "note", "Verified certification")));
        assertEquals("APPROVED", db.queryForObject("SELECT status FROM technician_skill WHERE id=?", String.class, skillId));

        // Now dispatch succeeds!
        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("skill-customer-2", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 4,
            "tyre", "Unknown", "lat", 17.4, "lon", 78.4, "address", "Road", "issue", "Flat"
        )));
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));
        assertEquals(techId, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId));
    }

    @Test void adminCanSuspendSkillWhileOtherApprovedSkillsRemainUsable() throws Exception {
        String tech = "tech-skill-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        setLocation(tech, 17.4, 78.4);

        // Set up approved AC repair skill
        db.update("INSERT INTO technician_skill(technician, service, wheels, tube, status) VALUES(?, 'AC repair', 4, false, 'APPROVED') ON CONFLICT DO NOTHING", techId);
        long punctureSkillId = db.queryForObject("SELECT id FROM technician_skill WHERE technician=? AND service='Puncture assistance'", Long.class, techId);

        // Admin suspends Puncture assistance
        assertEquals(200, postAction("owner", "/admin/skills/" + punctureSkillId + "/review", Map.of("action", "suspend", "note", "Equipment inspection pending")));
        assertEquals("SUSPENDED", db.queryForObject("SELECT status FROM technician_skill WHERE id=?", String.class, punctureSkillId));

        // Puncture dispatch skips technician
        UUID bookingId = UUID.randomUUID();
        assertEquals(200, postAction("skill-customer-3", "/bookings", Map.of(
            "id", bookingId, "service", "Puncture assistance", "wheels", 4,
            "tyre", "Unknown", "lat", 17.4, "lon", 78.4, "address", "Road", "issue", "Flat"
        )));
        assertEquals("UNAVAILABLE", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId));

        // But AC repair slot publishing still works!
        OffsetDateTime future = OffsetDateTime.now().plusDays(2).withNano(0);
        assertEquals(200, postAction(tech, "/slots", Map.of(
            "service", "AC repair", "starts", future.toString(), "wheels", 4, "lat", 17.4, "lon", 78.4
        )));

        // Admin reinstates Puncture assistance
        assertEquals(200, postAction("owner", "/admin/skills/" + punctureSkillId + "/review", Map.of("action", "reinstate", "note", "Passed inspection")));
        assertEquals("APPROVED", db.queryForObject("SELECT status FROM technician_skill WHERE id=?", String.class, punctureSkillId));

        // Puncture dispatch works again
        UUID bookingId2 = UUID.randomUUID();
        assertEquals(200, postAction("skill-customer-4", "/bookings", Map.of(
            "id", bookingId2, "service", "Puncture assistance", "wheels", 4,
            "tyre", "Unknown", "lat", 17.4, "lon", 78.4, "address", "Road", "issue", "Flat"
        )));
        assertEquals("OFFERED", db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId2));
        assertEquals(techId, db.queryForObject("SELECT technician FROM booking WHERE id=?", Long.class, bookingId2));
    }

    @Test void authorizationEnforcedOnSkillManagement() throws Exception {
        String tech = "tech-skill-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        assertEquals(200, postAction(tech, "/skills", Map.of("service", "AC repair", "wheels", 2, "tube", false)));
        long skillId = db.queryForObject("SELECT id FROM technician_skill WHERE technician=?", Long.class, techId);

        // Customer cannot review skills
        assertEquals(403, postAction("customer-actor", "/admin/skills/" + skillId + "/review", Map.of("action", "approve", "note", "")));
        // Technician cannot review skills
        assertEquals(403, postAction(tech, "/admin/skills/" + skillId + "/review", Map.of("action", "approve", "note", "")));
        // Customer cannot request skills
        assertEquals(403, postAction("customer-actor", "/skills", Map.of("service", "AC repair", "wheels", 2, "tube", false)));
    }
}
