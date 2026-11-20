package in.fixmate.api.operations;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.*;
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
 * Capacity rules shared by immediate dispatch, manual assignment and scheduled slot reservation.
 * Runs against PostgreSQL because the guarantees live in the database transactions and constraints.
 */
@SpringBootTest @ActiveProfiles("production") @AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="FIXMATE_TEST_DATABASE",matches="true")
class TechnicianCapacityTest {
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
    private UUID publishSlot(String subject,String service,OffsetDateTime starts){
        approveSkill(subject, service, 4, true);
        assertEquals(200,actionOrFail(subject,"/slots",Map.of("service",service,"starts",starts.toString(),
            "wheels",4,"lat",17.4,"lon",78.4)));
        return db.queryForObject("""
            SELECT s.id FROM visit_slot s JOIN member m ON m.id=s.technician
            WHERE m.subject=? AND s.starts=?
            """,UUID.class,subject,starts);
    }
    private int actionOrFail(String subject,String path,Object body){
        try { return action(subject,path,body); } catch(Exception e){ throw new RuntimeException(e); }
    }
    private Map<String,Object> booking(UUID id,String service,int wheels,String tyre,UUID slot){
        var request=new HashMap<String,Object>();
        request.put("id",id); request.put("service",service); request.put("wheels",wheels);
        request.put("tyre",tyre); request.put("lat",17.4); request.put("lon",78.4);
        request.put("address","Capacity test address"); request.put("issue","Capacity test issue");
        request.put("slot",slot);
        return request;
    }
    private record Reservation(UUID booking,UUID slot) {}
    private Reservation scheduled(String customer,long technicianId,String service) throws Exception {
        OffsetDateTime starts=OffsetDateTime.now().plusMinutes(30).withNano(0);
        UUID slot=publishSlot(subjectOf(technicianId),service,starts);
        UUID booking=UUID.randomUUID();
        assertEquals(200,action(customer,"/bookings",booking(booking,service,2,"Unknown",slot)));
        assertEquals(200,action(subjectOf(technicianId),"/bookings/"+booking,Map.of("action","accept")));
        assertEquals("SCHEDULED",state(booking));
        return new Reservation(booking,slot);
    }
    private String subjectOf(long technicianId){
        return db.queryForObject("SELECT subject FROM member WHERE id=?",String.class,technicianId);
    }
    private Map<String,Object> assign(long technicianId){
        return Map.of("action","assign","technician",technicianId);
    }

    // Keep repeat runs meaningful: an online technician left behind would be a dispatch candidate
    // for unrelated regression tests that share this database.
    @AfterEach void releaseTestTechnicians(){
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'cap-tech-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'cap-tech-%')");
    }

    @Test void immediateDispatchSkipsTechnicianCommittedToNearbyScheduledVisit() throws Exception {
        String tech=unique("cap-tech");
        long techId=technician(tech);
        scheduled(unique("cap-scheduled-customer"),techId,"AC repair");
        online(tech,"Puncture assistance",4);
        UUID immediate=UUID.randomUUID();
        assertEquals(200,action(unique("cap-immediate-customer"),"/bookings",
            booking(immediate,"Puncture assistance",3,"Unknown",null)));
        assertEquals("UNAVAILABLE",state(immediate));
        assertNull(db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,immediate));
    }

    @Test void manualAssignmentRejectsTechnicianCommittedToNearbyScheduledVisit() throws Exception {
        String tech=unique("cap-tech");
        long techId=technician(tech);
        online(tech,"AC repair",4);
        Reservation scheduled=scheduled(unique("cap-scheduled-customer"),techId,"AC repair");
        UUID request=UUID.randomUUID();
        assertEquals(200,action(unique("cap-request-customer"),"/bookings",
            booking(request,"AC repair",2,"Unknown",null)));
        assertEquals("REQUESTED",state(request));
        assertEquals(409,action("owner","/bookings/"+request,assign(techId)));
        assertEquals("REQUESTED",state(request));
        assertNull(db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,request));
        assertEquals("SCHEDULED",state(scheduled.booking()));
    }

    @Test void manualAssignmentAllowsTechnicianWhoseScheduledVisitIsOutsideTheWindow() throws Exception {
        String tech=unique("cap-tech");
        long techId=technician(tech);
        online(tech,"AC repair",4);
        OffsetDateTime far=OffsetDateTime.now().plusDays(1).withNano(0);
        UUID slot=publishSlot(tech,"AC repair",far);
        UUID scheduled=UUID.randomUUID();
        assertEquals(200,action(unique("cap-scheduled-customer"),"/bookings",
            booking(scheduled,"AC repair",2,"Unknown",slot)));
        assertEquals("OFFERED",state(scheduled));
        assertEquals(200,action(tech,"/bookings/"+scheduled,Map.of("action","accept")));
        assertEquals("SCHEDULED",state(scheduled));
        UUID request=UUID.randomUUID();
        assertEquals(200,action(unique("cap-request-customer"),"/bookings",
            booking(request,"AC repair",2,"Unknown",null)));
        assertEquals(200,action("owner","/bookings/"+request,assign(techId)));
        assertEquals("ASSIGNED",state(request));
        assertEquals(techId,db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,request));
    }

    @Test void concurrentBookingsCannotShareOneScheduledSlot() throws Exception {
        String tech=unique("cap-tech");
        long techId=technician(tech);
        UUID slot=publishSlot(tech,"AC repair",OffsetDateTime.now().plusDays(2).withNano(0));
        var start=new CountDownLatch(1);
        try(var workers=Executors.newFixedThreadPool(2)){
            Callable<Integer> book=(()->{
                UUID id=UUID.randomUUID();
                start.await(5,TimeUnit.SECONDS);
                return action(unique("cap-customer"),"/bookings",booking(id,"AC repair",2,"Unknown",slot));
            });
            var a=workers.submit(book); var b=workers.submit(book);
            start.countDown();
            var results=new ArrayList<>(List.of(a.get(20,TimeUnit.SECONDS),b.get(20,TimeUnit.SECONDS)));
            Collections.sort(results);
            assertEquals(List.of(200,409),results);
        }
        UUID winningBooking = db.queryForObject("SELECT id FROM booking WHERE technician=? AND state='OFFERED'", UUID.class, techId);
        assertNotNull(winningBooking);
        assertEquals(200, action(tech, "/bookings/" + winningBooking, Map.of("action", "accept")));
        assertEquals(1,db.queryForObject("SELECT count(*) FROM booking WHERE state='SCHEDULED' AND technician=?",
            Integer.class,techId));
    }

    @Test void concurrentImmediateAndScheduledRequestsCannotShareOneTechnician() throws Exception {
        String tech=unique("cap-tech");
        long techId=technician(tech);
        online(tech,"Puncture assistance",4);
        UUID slot=publishSlot(tech,"AC repair",OffsetDateTime.now().plusMinutes(20).withNano(0));
        var start=new CountDownLatch(1);
        try(var workers=Executors.newFixedThreadPool(2)){
            Callable<Integer> immediate=()->{
                start.await(5,TimeUnit.SECONDS);
                return action(unique("cap-immediate-customer"),"/bookings",
                    booking(UUID.randomUUID(),"Puncture assistance",3,"Unknown",null));
            };
            Callable<Integer> scheduled=()->{
                start.await(5,TimeUnit.SECONDS);
                return action(unique("cap-scheduled-customer"),"/bookings",
                    booking(UUID.randomUUID(),"AC repair",2,"Unknown",slot));
            };
            var first=workers.submit(immediate); var second=workers.submit(scheduled);
            start.countDown();
            int immediateStatus=first.get(20,TimeUnit.SECONDS);
            int scheduledStatus=second.get(20,TimeUnit.SECONDS);
            assertTrue(immediateStatus==200||immediateStatus==409,"unexpected "+immediateStatus);
            assertTrue(scheduledStatus==200||scheduledStatus==409,"unexpected "+scheduledStatus);
        }
        assertEquals(1,db.queryForObject("""
            SELECT count(*) FROM booking WHERE technician=? AND state IN ('OFFERED','ASSIGNED','SCHEDULED')
            """,Integer.class,techId));
    }

    @Test void nonConflictingAppointmentsAndImmediateWorkArePreserved() throws Exception {
        String tech=unique("cap-tech");
        long techId=technician(tech);
        online(tech,"Puncture assistance",4);
        OffsetDateTime morning=OffsetDateTime.now().plusDays(1).withHour(10).withMinute(0).withSecond(0).withNano(0);
        UUID firstSlot=publishSlot(tech,"AC repair",morning);
        UUID secondSlot=publishSlot(tech,"AC repair",morning.plusHours(4));
        UUID first=UUID.randomUUID(), second=UUID.randomUUID();
        assertEquals(200,action(unique("cap-customer-a"),"/bookings",
            booking(first,"AC repair",2,"Unknown",firstSlot)));
        assertEquals(200,action(tech,"/bookings/"+first,Map.of("action","accept")));
        assertEquals(200,action(unique("cap-customer-b"),"/bookings",
            booking(second,"AC repair",2,"Unknown",secondSlot)));
        assertEquals(200,action(tech,"/bookings/"+second,Map.of("action","accept")));
        assertEquals("SCHEDULED",state(first));
        assertEquals("SCHEDULED",state(second));
        UUID immediate=UUID.randomUUID();
        assertEquals(200,action(unique("cap-customer-c"),"/bookings",
            booking(immediate,"Puncture assistance",3,"Unknown",null)));
        assertEquals("OFFERED",state(immediate));
        assertEquals(techId,db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,immediate));
    }

    @Test void cancellationReleasesTechnicianCapacity() throws Exception {
        String tech=unique("cap-tech");
        long techId=technician(tech);
        online(tech,"AC repair",4);
        String scheduledCustomer=unique("cap-scheduled-customer");
        Reservation scheduled=scheduled(scheduledCustomer,techId,"AC repair");
        UUID request=UUID.randomUUID();
        assertEquals(200,action(unique("cap-request-customer"),"/bookings",
            booking(request,"AC repair",2,"Unknown",null)));
        assertEquals(409,action("owner","/bookings/"+request,assign(techId)));
        assertEquals(200,action(scheduledCustomer,"/bookings/"+scheduled.booking(),Map.of("action","cancel")));
        assertNull(db.queryForObject("SELECT booking FROM visit_slot WHERE id=?",UUID.class,scheduled.slot()));
        assertEquals(200,action("owner","/bookings/"+request,assign(techId)));
        assertEquals("ASSIGNED",state(request));
    }
}
