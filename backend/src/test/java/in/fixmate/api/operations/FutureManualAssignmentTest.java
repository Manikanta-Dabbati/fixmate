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
 * A manual assignment whose preferred visit is more than a few minutes away is a calendar
 * commitment, so it is stored as SCHEDULED against a reserved slot instead of ASSIGNED.
 * Runs against PostgreSQL because the guarantees live in the trigger and the transactions.
 */
@SpringBootTest @ActiveProfiles("production") @AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="FIXMATE_TEST_DATABASE",matches="true")
class FutureManualAssignmentTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    private static final String API="/api/v1/work";
    private static final String ACTIVE="'OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING'";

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
    private int moveVisit(String subject,UUID booking,OffsetDateTime preferred) throws Exception{
        return mvc.perform(put(API+"/bookings/"+booking+"/visit").with(user(subject)).with(csrf())
            .contentType("application/json").content(json.writeValueAsBytes(Map.of("preferred",preferred.toString()))))
            .andReturn().getResponse().getStatus();
    }
    private String state(UUID booking){
        return db.queryForObject("SELECT state FROM booking WHERE id=?",String.class,booking);
    }
    private String unique(String label){ return label+"-"+UUID.randomUUID(); }
    private OffsetDateTime future(int extraMinutes){
        return OffsetDateTime.now().plusDays(10).plusMinutes(extraMinutes).withNano(0);
    }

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
    private void online(String subject,String service) throws Exception {
        online(subject,service,4);
    }
    private void online(String subject,String service,int wheels) throws Exception {
        approveSkill(subject,service,wheels,true);
        mvc.perform(put(API+"/availability").with(user(subject)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(Map.of("service",service,"wheels",wheels,"tube",true,
                "lat",17.4,"lon",78.4)))).andExpect(status().isOk());
    }
    private UUID publishSlot(String subject,String service,OffsetDateTime starts) throws Exception {
        approveSkill(subject,service,4,true);
        assertEquals(200,action(subject,"/slots",Map.of("service",service,"starts",starts.toString(),
            "wheels",4,"lat",17.4,"lon",78.4)));
        return db.queryForObject("""
            SELECT s.id FROM visit_slot s JOIN member m ON m.id=s.technician WHERE m.subject=? AND s.starts=?
            """,UUID.class,subject,starts);
    }
    private Map<String,Object> request(UUID id,String service,OffsetDateTime preferred){
        var r=new HashMap<String,Object>();
        r.put("id",id); r.put("service",service); r.put("wheels",2); r.put("tyre","Unknown");
        r.put("lat",17.4); r.put("lon",78.4); r.put("address","Future assignment address");
        r.put("issue","Future assignment issue");
        if(preferred!=null) r.put("preferred",preferred.toString());
        return r;
    }
    private int reserve(String customer,UUID slot,String service) throws Exception {
        var r=request(UUID.randomUUID(),service,null); r.put("slot",slot);
        return action(customer,"/bookings",r);
    }
    private int assign(UUID booking,long tech) throws Exception {
        return action("owner","/bookings/"+booking,Map.of("action","assign","technician",tech));
    }
    /** A request that only exists to be manually assigned at a chosen time. */
    private UUID pending(String customer,String service,OffsetDateTime preferred) throws Exception {
        UUID id=UUID.randomUUID();
        assertEquals(200,action(customer,"/bookings",request(id,service,preferred)));
        assertEquals("REQUESTED",state(id));
        return id;
    }
    private UUID reservedSlot(UUID booking){
        return db.queryForObject("SELECT id FROM visit_slot WHERE booking=?",UUID.class,booking);
    }
    private void slotRow(String label,UUID booking){
        var rows=db.queryForList("SELECT id,technician,starts,booking FROM visit_slot WHERE booking=?",booking);
        assertFalse(rows.isEmpty(),label+": future assignment must own a reserved slot");
        assertEquals(1,rows.size(),label+": exactly one slot per booking");
    }
    /** Legacy rows written before this change: a future time stored in ASSIGNED. */
    private UUID legacyFutureAssigned(long techId,OffsetDateTime preferred){
        long customer=db.queryForObject("""
            INSERT INTO member(issuer,subject,name,role) VALUES('https://id.test',?,'Legacy customer','CUSTOMER')
            RETURNING id
            """,Long.class,unique("fma-legacy-customer"));
        UUID id=UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id,customer,service,wheels,tyre,lat,lon,address,issue,preferred,state,technician)
            VALUES(?,?,'AC repair',2,'Unknown',17.4,78.4,'Legacy address','Legacy issue',?,'ASSIGNED',?)
            """,id,customer,preferred,techId);
        assertEquals("ASSIGNED",state(id));
        return id;
    }

    @AfterEach void releaseTestTechnicians(){
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'fma-tech-%')");
    }

    @Test void futureAssignmentCreatesScheduledCommitment() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        online(tech,"AC repair");
        OffsetDateTime starts=future(0);
        UUID booking=pending(unique("fma-customer"),"AC repair",starts);
        assertEquals(200,assign(booking,techId));
        assertEquals("SCHEDULED",state(booking));
        assertEquals(techId,db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,booking));
        assertEquals(starts.toInstant(),db.queryForObject("SELECT preferred FROM booking WHERE id=?",
            OffsetDateTime.class,booking).toInstant());
        slotRow("future assignment",booking);
        assertEquals(techId,db.queryForObject("SELECT technician FROM visit_slot WHERE booking=?",Long.class,booking));
        assertEquals(starts.toInstant(),db.queryForObject("SELECT starts FROM visit_slot WHERE booking=?",
            OffsetDateTime.class,booking).toInstant());
        assertEquals("SCHEDULED",db.queryForObject("""
            SELECT state FROM booking_event WHERE booking=? ORDER BY id DESC LIMIT 1
            """,String.class,booking));
        assertEquals(0,db.queryForObject("SELECT count(*) FROM booking WHERE technician=? AND state IN ("+ACTIVE+")",
            Integer.class,techId));
    }

    @Test void customerCannotReserveSlotOverlappingFutureAssignment() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        online(tech,"AC repair");
        OffsetDateTime starts=future(0);
        UUID booking=pending(unique("fma-customer"),"AC repair",starts);
        assertEquals(200,assign(booking,techId));
        // Publishing another slot that close is refused because the assignment already owns the hour.
        assertEquals(409,action(tech,"/slots",Map.of("service","AC repair",
            "starts",starts.plusMinutes(30).toString(),"wheels",4,"lat",17.4,"lon",78.4)));
        // A slot that already exists (created out of band) cannot be reserved either.
        UUID overlapping=UUID.randomUUID();
        db.update("""
            INSERT INTO visit_slot(id,technician,service,starts,wheels,lat,lon)
            VALUES(?,?,'AC repair',?,4,17.4,78.4)
            """,overlapping,techId,starts.plusMinutes(30));
        assertEquals(409,reserve(unique("fma-customer-b"),overlapping,"AC repair"));
        assertNull(db.queryForObject("SELECT booking FROM visit_slot WHERE id=?",UUID.class,overlapping));
        assertEquals(1,db.queryForObject("SELECT count(*) FROM booking WHERE technician=? AND state='SCHEDULED'",
            Integer.class,techId));
    }

    @Test void futureAssignmentRejectedWhenScheduledVisitIsAlreadyNearby() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        OffsetDateTime nearby=future(30);
        UUID slot=publishSlot(tech,"AC repair",nearby);
        assertEquals(200,reserve(unique("fma-customer-a"),slot,"AC repair"));
        UUID booking=pending(unique("fma-customer-b"),"AC repair",future(0));
        assertEquals(409,assign(booking,techId));
        assertEquals("REQUESTED",state(booking));
        assertNull(db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,booking));
        assertEquals(1,db.queryForObject("SELECT count(*) FROM visit_slot WHERE technician=?",Integer.class,techId));
    }

    @Test void distantAppointmentDoesNotBlockImmediateAssignmentToday() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        online(tech,"AC repair");
        UUID futureJob=pending(unique("fma-customer-a"),"AC repair",future(0));
        assertEquals(200,assign(futureJob,techId));
        assertEquals("SCHEDULED",state(futureJob));
        assertFalse(db.queryForObject("SELECT fixmate_technician_busy(?,now(),NULL)",Boolean.class,techId),
            "a commitment ten days out must not register as work happening now");
        assertEquals(0,db.queryForObject("SELECT count(*) FROM booking WHERE technician=? AND state IN ("+ACTIVE+")",
            Integer.class,techId));
        UUID immediate=pending(unique("fma-customer-b"),"AC repair",null);
        assertEquals(200,assign(immediate,techId));
        assertEquals("ASSIGNED",state(immediate));
        assertEquals(techId,db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,immediate));
        assertEquals("SCHEDULED",state(futureJob));
    }

    @Test void distantAppointmentDoesNotBlockImmediatePunctureDispatch() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        online(tech,"AC repair");
        UUID futureJob=pending(unique("fma-customer-a"),"AC repair",future(0));
        assertEquals(200,assign(futureJob,techId));
        online(tech,"Puncture assistance");
        // Leave the dispatched request with a single possible candidate so the assertion is stable.
        db.update("DELETE FROM availability WHERE service='Puncture assistance' AND technician<>?",techId);
        UUID puncture=UUID.randomUUID();
        var body=new HashMap<String,Object>();
        body.put("id",puncture); body.put("service","Puncture assistance"); body.put("wheels",3);
        body.put("tyre","Unknown"); body.put("lat",17.4); body.put("lon",78.4);
        body.put("address","Roadside address"); body.put("issue","Flat tyre");
        assertEquals(200,action(unique("fma-customer-b"),"/bookings",body));
        assertEquals("OFFERED",state(puncture));
        assertEquals(techId,db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,puncture));
        assertEquals("SCHEDULED",state(futureJob));
    }

    @Test void immediateAssignmentsStillCannotOverlap() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        online(tech,"AC repair");
        UUID first=pending(unique("fma-customer-a"),"AC repair",null);
        assertEquals(200,assign(first,techId));
        assertEquals("ASSIGNED",state(first));
        UUID second=pending(unique("fma-customer-b"),"AC repair",null);
        assertEquals(409,assign(second,techId));
        assertEquals("REQUESTED",state(second));
        assertEquals(1,db.queryForObject("SELECT count(*) FROM booking WHERE technician=? AND state IN ("+ACTIVE+")",
            Integer.class,techId));
    }

    @Test void earlyArrivalIsRejected() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        online(tech,"AC repair");
        UUID futureJob=pending(unique("fma-customer-a"),"AC repair",future(0));
        assertEquals(200,assign(futureJob,techId));
        assertEquals("SCHEDULED",state(futureJob));
        assertEquals(409,action(tech,"/bookings/"+futureJob,Map.of("action","arrive")));
        assertEquals("SCHEDULED",state(futureJob));

        // Rows written before this change keep the old state but must not start early either.
        String legacy=unique("fma-tech"); long legacyId=technician(legacy);
        UUID legacyJob=legacyFutureAssigned(legacyId,future(0));
        assertEquals(409,action(legacy,"/bookings/"+legacyJob,Map.of("action","arrive")));
        assertEquals("ASSIGNED",state(legacyJob));

        // An immediate assignment has no appointment time and still starts at once.
        String immediate=unique("fma-tech"); long immediateId=technician(immediate);
        online(immediate,"AC repair");
        UUID now=pending(unique("fma-customer-b"),"AC repair",null);
        assertEquals(200,assign(now,immediateId));
        assertEquals(200,action(immediate,"/bookings/"+now,Map.of("action","arrive")));
        assertEquals("ARRIVED",state(now));
    }

    @Test void cancellationAndReschedulingReleaseReservations() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        online(tech,"AC repair");
        OffsetDateTime starts=future(0);
        String customer=unique("fma-customer");
        UUID booking=pending(customer,"AC repair",starts);
        assertEquals(200,assign(booking,techId));
        UUID slot=reservedSlot(booking);
        assertEquals(200,action(customer,"/bookings/"+booking,Map.of("action","cancel")));
        assertEquals("CANCELLED",state(booking));
        assertNull(db.queryForObject("SELECT booking FROM visit_slot WHERE id=?",UUID.class,slot));
        assertEquals(200,reserve(unique("fma-customer-b"),slot,"AC repair"));

        // Rescheduling hands the calendar back and the next assignment takes a fresh slot.
        String again=unique("fma-tech"); long againId=technician(again);
        online(again,"AC repair");
        String owner=unique("fma-customer");
        UUID moved=pending(owner,"AC repair",starts);
        assertEquals(200,assign(moved,againId));
        UUID oldSlot=reservedSlot(moved);
        OffsetDateTime later=starts.plusDays(2);
        assertEquals(200,moveVisit(owner,moved,later));
        assertEquals("REQUESTED",state(moved));
        assertNull(db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,moved));
        assertNull(db.queryForObject("SELECT booking FROM visit_slot WHERE id=?",UUID.class,oldSlot));
        assertEquals(200,assign(moved,againId));
        assertEquals("SCHEDULED",state(moved));
        assertEquals(later.toInstant(),db.queryForObject("SELECT starts FROM visit_slot WHERE booking=?",
            OffsetDateTime.class,moved).toInstant());
    }

    @Test void futureAssignmentClaimsTechniciansOpenSlotAtThatTime() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        online(tech,"AC repair");
        OffsetDateTime starts=future(0);
        UUID opening=publishSlot(tech,"AC repair",starts);
        UUID booking=pending(unique("fma-customer"),"AC repair",starts);
        assertEquals(200,assign(booking,techId));
        assertEquals("SCHEDULED",state(booking));
        assertEquals(opening,db.queryForObject("SELECT id FROM visit_slot WHERE booking=?",UUID.class,booking),
            "the technician's own opening is claimed instead of a duplicate row");
        assertEquals(1,db.queryForObject("SELECT count(*) FROM visit_slot WHERE technician=?",Integer.class,techId));
    }

    @Test void manualAssignmentRejectsDifferentPublishedService() throws Exception {
        assertPublishedSlotRejected("AC repair", "TV repair", 4, 4, 17.4);
    }

    @Test void manualAssignmentReusesCompatibleFourWheelOpening() throws Exception {
        String tech = unique("fma-tech");
        long techId = technician(tech);
        online(tech,"Vehicle repair");
        OffsetDateTime starts = future(0);
        UUID slot = publishSlot(tech,"Vehicle repair",starts);
        UUID id = UUID.randomUUID();
        var body = request(id,"Vehicle repair",starts);
        body.put("wheels",4);
        assertEquals(200,action(unique("fma-customer"),"/bookings",body));
        assertEquals(200,assign(id,techId));
        assertEquals("SCHEDULED",state(id));
        assertEquals(slot,reservedSlot(id));
    }

    @Test void manualAssignmentRejectsInsufficientPublishedWheelCapacity() throws Exception {
        assertPublishedSlotRejected("Vehicle repair", "Vehicle repair", 2, 4, 17.4);
    }

    @Test void manualAssignmentRejectsInsufficientTechnicianWheelCapacity() throws Exception {
        assertPublishedSlotRejected("Vehicle repair", "Vehicle repair", 4, 2, 17.4);
    }

    @Test void manualAssignmentRejectsPublishedSlotOutsideServiceRadius() throws Exception {
        assertPublishedSlotRejected("AC repair", "AC repair", 4, 4, 18.4);
    }

    private void assertPublishedSlotRejected(String requestedService, String publishedService,
            int slotWheels, int shiftWheels, double slotLatitude) throws Exception {
        String tech = unique("fma-tech");
        long techId = technician(tech);
        online(tech,requestedService,shiftWheels);
        if (!requestedService.equals(publishedService)) {
            approveSkill(tech, publishedService, slotWheels, true);
        }
        OffsetDateTime starts = future(0);
        assertEquals(200,action(tech,"/slots",Map.of("service",publishedService,"starts",starts.toString(),
            "wheels",slotWheels,"lat",slotLatitude,"lon",78.4)));
        UUID id = UUID.randomUUID();
        var body = request(id,requestedService,starts);
        body.put("wheels",4);
        assertEquals(200,action(unique("fma-customer"),"/bookings",body));

        assertEquals(409,assign(id,techId));
        assertEquals("REQUESTED",state(id));
        assertNull(db.queryForObject("SELECT technician FROM booking WHERE id=?",Long.class,id));
        // Exactly the original opening remains and no fallback reservation was inserted.
        assertNull(db.queryForObject("SELECT booking FROM visit_slot WHERE technician=?",UUID.class,techId));
    }

    @Test void concurrentFutureAssignmentsCannotShareTechnicianCapacity() throws Exception {
        String tech=unique("fma-tech"); long techId=technician(tech);
        online(tech,"AC repair");
        UUID first=pending(unique("fma-customer-a"),"AC repair",future(0));
        UUID second=pending(unique("fma-customer-b"),"AC repair",future(30));
        var start=new CountDownLatch(1);
        try(var workers=Executors.newFixedThreadPool(2)){
            Callable<Integer> assignFirst=()->{start.await(5,TimeUnit.SECONDS);return assign(first,techId);};
            Callable<Integer> assignSecond=()->{start.await(5,TimeUnit.SECONDS);return assign(second,techId);};
            var a=workers.submit(assignFirst); var b=workers.submit(assignSecond);
            start.countDown();
            var results=new ArrayList<>(List.of(a.get(20,TimeUnit.SECONDS),b.get(20,TimeUnit.SECONDS)));
            Collections.sort(results);
            assertEquals(List.of(200,409),results);
        }
        assertEquals(1,db.queryForObject("SELECT count(*) FROM booking WHERE technician=? AND state='SCHEDULED'",
            Integer.class,techId));
        assertEquals(1,db.queryForObject("SELECT count(*) FROM visit_slot WHERE technician=? AND booking IS NOT NULL",
            Integer.class,techId));
    }
}
