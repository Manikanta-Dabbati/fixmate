package in.fixmate.api.operations;

import java.time.OffsetDateTime;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.*;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.client.registration.*;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * E4: an active immediate job must not make a technician unavailable for future dates, while
 * existing scheduled visits and near-term commitments must still be respected.
 * Runs against PostgreSQL because the guarantees live in the trigger and the transactions.
 */
@SpringBootTest @ActiveProfiles("production") @AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="FIXMATE_TEST_DATABASE",matches="true")
class FutureSchedulingTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    private static final String API="/api/v1/work";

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
    private int action(String subject,String path,Object body) throws Exception{
        return mvc.perform(post(API+path).with(user(subject)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(body))).andReturn().getResponse().getStatus();
    }
    private String state(UUID booking){
        return db.queryForObject("SELECT state FROM booking WHERE id=?",String.class,booking);
    }
    private String unique(String label){ return label+"-"+UUID.randomUUID(); }

    private long technician(String subject) throws Exception {
        mvc.perform(get(API+"/dashboard").with(user(subject))).andExpect(status().isOk());
        long id=db.queryForObject("SELECT id FROM member WHERE subject=?",Long.class,subject);
        assertEquals(200,action("owner","/technicians/"+id,Map.of()));
        return id;
    }
    private void approveSkill(String subject, String service, int wheels, boolean tube) {
        long id=db.queryForObject("SELECT id FROM member WHERE subject=?",Long.class,subject);
        db.update("""
            INSERT INTO technician_skill(technician,service,wheels,tube,status,approved_at)
            VALUES(?,?,?,?,'APPROVED',now())
            ON CONFLICT(technician,service) DO UPDATE SET wheels=excluded.wheels,tube=excluded.tube,status='APPROVED'
            """, id, service, wheels, tube);
    }
    private void online(String subject,String service,int wheels) throws Exception {
        approveSkill(subject, service, wheels, true);
        mvc.perform(put(API+"/availability").with(user(subject)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service",service,"wheels",wheels,"tube",true,
                "lat",17.4,"lon",78.4)))).andExpect(status().isOk());
    }
    private UUID publishSlot(String subject,String service,OffsetDateTime starts) throws Exception {
        approveSkill(subject, service, 4, true);
        assertEquals(200,action(subject,"/slots",Map.of("service",service,"starts",starts.toString(),
            "wheels",4,"lat",17.4,"lon",78.4)));
        return db.queryForObject("""
            SELECT s.id FROM visit_slot s JOIN member m ON m.id=s.technician
            WHERE m.subject=? AND s.starts=?
            """,UUID.class,subject,starts);
    }
    private Map<String,Object> booking(UUID id,String service,int wheels,UUID slot){
        var request=new HashMap<String,Object>();
        request.put("id",id); request.put("service",service); request.put("wheels",wheels);
        request.put("tyre","Unknown"); request.put("lat",17.4); request.put("lon",78.4);
        request.put("address","Future scheduling address"); request.put("issue","Future scheduling issue");
        request.put("slot",slot);
        return request;
    }
    /**
     * Leaves the technician on an accepted immediate job. Written directly because another test
     * class may leave its own online technician behind, so dispatch could offer the request there.
     */
    private UUID activeImmediateJob(long techId){
        long customer=db.queryForObject("""
            INSERT INTO member(issuer,subject,name,role) VALUES('https://id.test',?,'Busy customer','CUSTOMER')
            RETURNING id
            """,Long.class,unique("fs-immediate-customer"));
        UUID immediate=UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id,customer,service,wheels,tyre,lat,lon,address,issue,state,technician)
            VALUES(?,?,'Puncture assistance',3,'Unknown',17.4,78.4,'Busy address','Busy issue','ASSIGNED',?)
            """,immediate,customer,techId);
        assertEquals("ASSIGNED",state(immediate));
        return immediate;
    }

    @AfterEach void releaseTestTechnicians(){
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'fs-tech-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'fs-tech-%')");
    }

    @Test void activeImmediateJobBlocksSecondImmediateDispatch() throws Exception {
        String tech=unique("fs-tech");
        long techId=technician(tech);
        online(tech,"Puncture assistance",4);
        activeImmediateJob(techId);
        UUID second=UUID.randomUUID();
        assertEquals(200,action(unique("fs-immediate-customer"),"/bookings",
            booking(second,"Puncture assistance",3,null)));
        assertNotEquals(Long.valueOf(techId),
            db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,second));
        assertEquals(1,db.queryForObject("""
            SELECT count(*) FROM booking WHERE technician=? AND state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING')
            """,Integer.class,techId));
    }

    @Test void busyTechnicianStillAcceptsAppointmentTenDaysAhead() throws Exception {
        String tech=unique("fs-tech");
        long techId=technician(tech);
        online(tech,"Puncture assistance",4);
        UUID immediate=activeImmediateJob(techId);
        OffsetDateTime starts=OffsetDateTime.now().plusDays(10).withNano(0);
        UUID slot=publishSlot(tech,"AC repair",starts);
        UUID future=UUID.randomUUID();
        assertEquals(200,action(unique("fs-future-customer"),"/bookings",booking(future,"AC repair",2,slot)));
        assertEquals(200,action(tech,"/bookings/"+future,Map.of("action","accept")));
        assertEquals("SCHEDULED",state(future));
        assertEquals(techId,db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,future));
        assertEquals(starts.toInstant(),db.queryForObject("SELECT preferred FROM booking WHERE id=?",
            OffsetDateTime.class,future).toInstant());
        assertEquals("ASSIGNED",state(immediate));
    }

    @Test void appointmentCloseToExistingScheduledVisitIsRejected() throws Exception {
        String tech=unique("fs-tech");
        long techId=technician(tech);
        OffsetDateTime starts=OffsetDateTime.now().plusDays(3).withNano(0);
        UUID slot=publishSlot(tech,"AC repair",starts);
        UUID first=UUID.randomUUID();
        assertEquals(200,action(unique("fs-customer-a"),"/bookings",booking(first,"AC repair",2,slot)));
        assertEquals(200,action(tech,"/bookings/"+first,Map.of("action","accept")));
        assertEquals("SCHEDULED",state(first));
        // Publishing a slot 30 minutes from another is already refused, so the row is created
        // directly to exercise the reservation and trigger capacity guard themselves.
        UUID adjacent=UUID.randomUUID();
        db.update("""
            INSERT INTO visit_slot(id,technician,service,starts,wheels,lat,lon)
            VALUES(?,?,'AC repair',?,4,17.4,78.4)
            """,adjacent,techId,starts.plusMinutes(30));
        assertEquals(409,action(unique("fs-customer-b"),"/bookings",booking(UUID.randomUUID(),"AC repair",2,adjacent)));
        assertEquals(1,db.queryForObject("SELECT count(*) FROM booking WHERE technician=? AND state='SCHEDULED'",
            Integer.class,techId));
    }

    @Test void slotNearBusyTechnicianIsNotAdvertised() throws Exception {
        String tech=unique("fs-tech");
        long techId=technician(tech);
        online(tech,"Puncture assistance",4);
        activeImmediateJob(techId);
        UUID slot=publishSlot(tech,"AC repair",OffsetDateTime.now().plusMinutes(30).withNano(0));
        String body=mvc.perform(get(API+"/slots").with(user(unique("fs-viewer")))
            .param("service","AC repair").param("wheels","2")
            .param("lat","17.4").param("lon","78.4")).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        assertFalse(body.contains(slot.toString()),"slot known to be unavailable was advertised: "+body);
        assertEquals(409,action(unique("fs-customer-c"),"/bookings",booking(UUID.randomUUID(),"AC repair",2,slot)));
    }
}
