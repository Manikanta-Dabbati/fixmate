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
class DelayDetectionTest {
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

    @BeforeEach @AfterEach void cleanup() {
        db.update("DELETE FROM technician_location WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'delay-tech-%')");
        db.update("DELETE FROM visit_slot WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'delay-cust-%'))");
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'delay-cust-%'))");
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'delay-tech-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'delay-tech-%')");
        db.update("DELETE FROM visit_slot WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'delay-tech-%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'delay-cust-%'))");
        db.update("DELETE FROM booking WHERE customer IN (SELECT id FROM member WHERE subject LIKE 'delay-cust-%')");
    }

    @Test void scheduledJobPastStartTimeWithoutDepartureIsFlagged() throws Exception {
        String tech = "delay-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "AC repair", 4, false);

        OffsetDateTime starts = OffsetDateTime.now().minusMinutes(35).withNano(0);
        db.update("""
            INSERT INTO visit_slot(id,technician,service,starts,wheels,lat,lon)
            VALUES(?,?,?,?,?,?,?)
            """, UUID.randomUUID(), techId, "AC repair", starts, 4, 17.4, 78.4);
        UUID slotId = db.queryForObject("SELECT id FROM visit_slot WHERE technician=? AND service='AC repair'", UUID.class, techId);

        UUID bookingId = UUID.randomUUID();
        long custId = db.queryForObject("""
            INSERT INTO member(issuer,subject,name,role) VALUES('https://id.test','delay-cust-1','Cust 1','CUSTOMER') RETURNING id
            """, Long.class);
        db.update("""
            INSERT INTO booking(id,customer,service,wheels,tyre,lat,lon,address,issue,preferred,state,technician)
            VALUES(?,?,'AC repair',4,'Unknown',17.4,78.4,'Residence','Issue',?,'SCHEDULED',?)
            """, bookingId, custId, starts, techId);

        // Run automated delay detection
        dispatch.detectDelays();

        assertTrue(db.queryForObject("SELECT delay_alerted FROM booking WHERE id=?", Boolean.class, bookingId));
        int eventCount = db.queryForObject("SELECT count(*) FROM booking_event WHERE booking=? AND state='DELAY_DETECTED'", Integer.class, bookingId);
        assertEquals(1, eventCount);

        // Running again does not duplicate alert
        dispatch.detectDelays();
        int eventCountAfter = db.queryForObject("SELECT count(*) FROM booking_event WHERE booking=? AND state='DELAY_DETECTED'", Integer.class, bookingId);
        assertEquals(1, eventCountAfter);
    }

    @Test void enrouteJobExceedingArrivalThresholdIsFlagged() throws Exception {
        String tech = "delay-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Vehicle repair", 4, false);

        UUID bookingId = UUID.randomUUID();
        long custId = db.queryForObject("""
            INSERT INTO member(issuer,subject,name,role) VALUES('https://id.test','delay-cust-2','Cust 2','CUSTOMER') RETURNING id
            """, Long.class);
        db.update("""
            INSERT INTO booking(id,customer,service,wheels,tyre,lat,lon,address,issue,state,technician,departed_at)
            VALUES(?,?,'Vehicle repair',4,'Unknown',17.4,78.4,'Roadside','Brakes','ENROUTE',?,clock_timestamp() - interval '50 minutes')
            """, bookingId, custId, techId);

        dispatch.detectDelays();

        assertTrue(db.queryForObject("SELECT delay_alerted FROM booking WHERE id=?", Boolean.class, bookingId));
    }

    @Test void adminCanViewDelaysAndResolveDelay() throws Exception {
        String tech = "delay-tech-" + UUID.randomUUID();
        long techId = createTechnician(tech);
        approveSkill(techId, "Vehicle repair", 4, false);

        UUID bookingId = UUID.randomUUID();
        long custId = db.queryForObject("""
            INSERT INTO member(issuer,subject,name,role) VALUES('https://id.test','delay-cust-3','Cust 3','CUSTOMER') RETURNING id
            """, Long.class);
        db.update("""
            INSERT INTO booking(id,customer,service,wheels,tyre,lat,lon,address,issue,state,technician,delay_alerted)
            VALUES(?,?,'Vehicle repair',4,'Unknown',17.4,78.4,'Roadside','Issue','ASSIGNED',?,true)
            """, bookingId, custId, techId);

        // Admin queries delay queue
        String res = mvc.perform(get(API+"/admin/delays").with(user("owner")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        List<Map<String, Object>> delays = json.readValue(res, new TypeReference<>() {});
        assertTrue(delays.stream().anyMatch(d -> bookingId.toString().equals(d.get("id").toString())));

        // Admin resolves delay
        assertEquals(200, postAction("owner", "/admin/bookings/" + bookingId + "/resolve-delay", Map.of()));
        assertFalse(db.queryForObject("SELECT delay_alerted FROM booking WHERE id=?", Boolean.class, bookingId));
        int eventCount = db.queryForObject("SELECT count(*) FROM booking_event WHERE booking=? AND state='DELAY_RESOLVED'", Integer.class, bookingId);
        assertEquals(1, eventCount);
    }
}
