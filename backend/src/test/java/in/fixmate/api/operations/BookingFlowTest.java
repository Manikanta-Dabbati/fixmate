package in.fixmate.api.operations;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.*;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @ActiveProfiles("production") @AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named="FIXMATE_TEST_DATABASE",matches="true")
class BookingFlowTest {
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
    private org.springframework.test.web.servlet.request.RequestPostProcessor user(String subject){
        return oidcLogin().idToken(t->t.subject(subject).issuer("https://id.test").claim("name",subject));
    }
    private int action(String subject,String path,Object body) throws Exception{
        return mvc.perform(post(API+path).with(user(subject)).with(csrf()).contentType("application/json")
            .content(json.writeValueAsBytes(body))).andReturn().getResponse().getStatus();
    }
    @Test void scheduledVisitReservesOneSlot() throws Exception {
        String technician="slot-"+UUID.randomUUID();
        mvc.perform(get(API+"/dashboard").with(user(technician))).andExpect(status().isOk());
        long techId=db.queryForObject("SELECT id FROM member WHERE subject=?",Long.class,technician);
        assertEquals(200,action("owner","/technicians/"+techId,Map.of()));
        String starts=java.time.OffsetDateTime.now().plusDays(2).withNano(0).toString();
        var slot=Map.of("service","AC repair","starts",starts,"wheels",4,"lat",17.4,"lon",78.4);
        assertEquals(200,action(technician,"/slots",slot));
        assertEquals(409,action(technician,"/slots",slot));
        var slotId=db.queryForObject("SELECT id FROM visit_slot WHERE technician=?",UUID.class,techId);
        var request=new java.util.HashMap<String,Object>();
        request.putAll(Map.of("id",UUID.randomUUID(),"service","AC repair","slot",slotId,
            "wheels",2,"tyre","Unknown","lat",17.4,"lon",78.4,"address","Home","issue","No cooling"));
        assertEquals(200,action("customer-one","/bookings",request));
        UUID first=(UUID)request.get("id");
        request.put("id",UUID.randomUUID());
        assertEquals(409,action("customer-two","/bookings",request));
        assertEquals(200,action("customer-one","/bookings/"+first,Map.of("action","cancel")));
        assertEquals(200,action("customer-two","/bookings",request));
    }
    @Test void protectedDispatchAndQuote() throws Exception {
        mvc.perform(get(API+"/dashboard")).andExpect(status().isUnauthorized());
        mvc.perform(post(API+"/bookings").with(user("guest"))).andExpect(status().isForbidden());
        assertEquals(403,action("guest","/technicians/1",Map.of()));
        String tech="tech-"+UUID.randomUUID();
        mvc.perform(get(API+"/dashboard").with(user(tech))).andExpect(status().isOk());
        long techId=db.queryForObject("SELECT id FROM member WHERE subject=?",Long.class,tech);
        assertEquals(200,action("owner","/technicians/"+techId,Map.of()));
        mvc.perform(put(API+"/availability").with(user(tech)).with(csrf()).contentType("application/json")
            .content("{\"service\":\"Puncture assistance\",\"wheels\":4,\"tube\":true,\"lat\":17.4,\"lon\":78.4}"))
            .andExpect(status().isOk());
        var start=new CountDownLatch(1);
        try(var workers=Executors.newFixedThreadPool(2)){
            Callable<String> book=()->{
                String id=UUID.randomUUID().toString();
                start.await(5,TimeUnit.SECONDS);
                assertEquals(200,action(id,"/bookings",Map.of("id",id,"service","Puncture assistance","wheels",3,
                    "tyre","Unknown","lat",17.4,"lon",78.4,"address","Pickup point","issue","Flat tyre")));
                return id;
            };
            var a=workers.submit(book); var b=workers.submit(book);start.countDown();
            var ids=java.util.List.of(a.get(20,TimeUnit.SECONDS),b.get(20,TimeUnit.SECONDS));
            String offered=null;
            for(String id:ids){
                String state=db.queryForObject("SELECT state FROM booking WHERE id=?::uuid",String.class,id);
                if(state.equals("OFFERED")){assertNull(offered);offered=id;}else assertEquals("UNAVAILABLE",state);
            }
            assertNotNull(offered);
            String path="/bookings/"+offered;
            assertEquals(409,action("stranger",path,Map.of("action","accept")));
            assertEquals(200,action(tech,path,Map.of("action","accept")));
            assertEquals(200,action(tech,path,Map.of("action","arrive")));
            assertEquals(200,action(tech,path,Map.of("action","quote","amount",250,"note","Tube repair")));
            assertEquals(409,action("stranger",path,Map.of("action","approve","amount",250,"note","Tube repair")));
            assertEquals(409,action(offered,path,Map.of("action","approve","amount",200,"note","Tube repair")));
            assertEquals(200,action(offered,path,Map.of("action","approve","amount",250,"note","Tube repair")));
            assertEquals(200,action(tech,path,Map.of("action","complete")));
        }
    }
}
