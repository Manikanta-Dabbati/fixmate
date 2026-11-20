package in.fixmate.api.operations;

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
import org.springframework.mock.web.MockMultipartFile;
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
class BookingChatTest {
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
        db.update("DELETE FROM booking_payment WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Chat-Test%')");
        db.update("DELETE FROM booking_quote_item WHERE quote_id IN (SELECT id FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Chat-Test%'))");
        db.update("DELETE FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Chat-Test%')");
        db.update("DELETE FROM booking_attachment WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Chat-Test%')");
        db.update("DELETE FROM booking_message WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Chat-Test%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Chat-Test%')");
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Chat-Test%')");
        db.update("DELETE FROM booking WHERE address LIKE '%Chat-Test%'");
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'chat-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'chat-%')");
    }

    private UUID createAssignedBooking(String custSubject, String techSubject, String service) throws Exception {
        mvc.perform(get(API+"/dashboard").with(user(custSubject))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, custSubject);
        long techId = createTechnician(techSubject);
        approveSkill(techId, service, 2, false);

        UUID bookingId = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, technician)
            VALUES(?, ?, ?, 2, 'Tubeless', 17.3850, 78.4867, 'Chat-Test Location', 'Cooling issue', 'ASSIGNED', ?)
            """, bookingId, custId, service, techId);
        return bookingId;
    }

    @Test void customerAndTechnicianCanChatOnAssignedBooking() throws Exception {
        UUID bookingId = createAssignedBooking("chat-cust-1", "chat-tech-1", "AC repair");

        // Customer uploads photo attachment
        MockMultipartFile file = new MockMultipartFile("file", "ac_unit.jpg", "image/jpeg", "image bytes".getBytes());
        String uploadJson = mvc.perform(multipart(API + "/bookings/" + bookingId + "/messages/attachment")
                .file(file).with(user("chat-cust-1")).with(csrf()))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> uploadData = json.readValue(uploadJson, Map.class);
        long attachmentId = ((Number) uploadData.get("id")).longValue();
        String expectedUrl = (String) uploadData.get("url");

        // Customer sends first message with attachment
        var custMsg = Map.of(
            "message", "Please bring a tall ladder for outdoor AC unit",
            "attachmentId", attachmentId
        );
        int res1 = postAction("chat-cust-1", "/bookings/" + bookingId + "/messages", custMsg);
        assertEquals(200, res1);

        // Technician sends reply
        var techMsg = Map.of("message", "Ladder confirmed. Leaving in 10 minutes.");
        int res2 = postAction("chat-tech-1", "/bookings/" + bookingId + "/messages", techMsg);
        assertEquals(200, res2);

        // Customer views chat
        String custChatJson = mvc.perform(get(API + "/bookings/" + bookingId + "/messages").with(user("chat-cust-1")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

        List<Map<String, Object>> messages = json.readValue(custChatJson, List.class);
        assertEquals(2, messages.size());
        assertEquals("chat-cust-1", messages.get(0).get("sender_name"));
        assertEquals("CUSTOMER", messages.get(0).get("sender_role"));
        assertEquals("Please bring a tall ladder for outdoor AC unit", messages.get(0).get("message"));
        assertEquals(expectedUrl, messages.get(0).get("attachment_url"));

        assertEquals("chat-tech-1", messages.get(1).get("sender_name"));
        assertEquals("TECHNICIAN", messages.get(1).get("sender_role"));
        assertEquals("Ladder confirmed. Leaving in 10 minutes.", messages.get(1).get("message"));

        // Participant can download the attachment
        byte[] downloaded = mvc.perform(get(expectedUrl).with(user("chat-tech-1")))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Type", "image/jpeg"))
            .andReturn().getResponse().getContentAsByteArray();
        assertEquals("image bytes", new String(downloaded));
    }

    @Test void attachmentSecurityAndValidation() throws Exception {
        UUID bookingId = createAssignedBooking("chat-cust-sec", "chat-tech-sec", "TV repair");

        // 1. Rejects arbitrary external attachment URLs
        var evilMsg = Map.of("message", "Check this link", "attachmentUrl", "https://malicious.test/exploit.jpg");
        assertEquals(400, postAction("chat-cust-sec", "/bookings/" + bookingId + "/messages", evilMsg));

        // 2. Rejects unsupported MIME type (e.g. text/html)
        MockMultipartFile htmlFile = new MockMultipartFile("file", "index.html", "text/html", "<h1>test</h1>".getBytes());
        mvc.perform(multipart(API + "/bookings/" + bookingId + "/messages/attachment")
                .file(htmlFile).with(user("chat-cust-sec")).with(csrf()))
            .andExpect(status().isUnsupportedMediaType());

        // 3. Rejects file exceeding 2 MB
        byte[] oversized = new byte[2097152 + 1];
        MockMultipartFile largeFile = new MockMultipartFile("file", "huge.jpg", "image/jpeg", oversized);
        mvc.perform(multipart(API + "/bookings/" + bookingId + "/messages/attachment")
                .file(largeFile).with(user("chat-cust-sec")).with(csrf()))
            .andExpect(status().isPayloadTooLarge());

        // 4. Upload valid PDF
        MockMultipartFile pdf = new MockMultipartFile("file", "estimate.pdf", "application/pdf", "%PDF-1.4".getBytes());
        String pdfUploadJson = mvc.perform(multipart(API + "/bookings/" + bookingId + "/messages/attachment")
                .file(pdf).with(user("chat-cust-sec")).with(csrf()))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> pdfData = json.readValue(pdfUploadJson, Map.class);
        String pdfUrl = (String) pdfData.get("url");

        // 5. Unauthorized third-party cannot download the attachment
        mvc.perform(get(API+"/dashboard").with(user("chat-other-cust"))).andExpect(status().isOk());
        mvc.perform(get(pdfUrl).with(user("chat-other-cust")))
            .andExpect(status().isForbidden());
    }

    @Test void adminCanMonitorAndPostMessagesOnAnyBooking() throws Exception {
        UUID bookingId = createAssignedBooking("chat-cust-2", "chat-tech-2", "TV repair");

        int adminPost = postAction("owner", "/bookings/" + bookingId + "/messages", Map.of("message", "Fixmate Support: Technician is scheduled as requested."));
        assertEquals(200, adminPost);

        String adminChatJson = mvc.perform(get(API + "/bookings/" + bookingId + "/messages").with(user("owner")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

        List<Map<String, Object>> messages = json.readValue(adminChatJson, List.class);
        assertEquals(1, messages.size());
        assertEquals("ADMIN", messages.get(0).get("sender_role"));
        assertEquals("Fixmate Support: Technician is scheduled as requested.", messages.get(0).get("message"));
    }

    @Test void unauthorizedUsersCannotAccessBookingChat() throws Exception {
        UUID bookingId = createAssignedBooking("chat-cust-3", "chat-tech-3", "Washing machine repair");
        mvc.perform(get(API+"/dashboard").with(user("chat-other-cust"))).andExpect(status().isOk());
        createTechnician("chat-other-tech");

        // Other customer cannot view or post
        mvc.perform(get(API + "/bookings/" + bookingId + "/messages").with(user("chat-other-cust")))
            .andExpect(status().isForbidden());
        assertEquals(403, postAction("chat-other-cust", "/bookings/" + bookingId + "/messages", Map.of("message", "Hello?")));

        // Unassigned technician cannot view or post
        mvc.perform(get(API + "/bookings/" + bookingId + "/messages").with(user("chat-other-tech")))
            .andExpect(status().isForbidden());
        assertEquals(403, postAction("chat-other-tech", "/bookings/" + bookingId + "/messages", Map.of("message", "Intruder tech")));
    }

    @Test void chatValidationAndNotFoundHandling() throws Exception {
        UUID bookingId = createAssignedBooking("chat-cust-4", "chat-tech-4", "Vehicle repair");

        // Blank message rejected with 400
        assertEquals(400, postAction("chat-cust-4", "/bookings/" + bookingId + "/messages", Map.of("message", "   ")));

        // Non-existent booking returns 404
        UUID fakeId = UUID.randomUUID();
        mvc.perform(get(API + "/bookings/" + fakeId + "/messages").with(user("owner")))
            .andExpect(status().isNotFound());
        assertEquals(404, postAction("owner", "/bookings/" + fakeId + "/messages", Map.of("message", "Test")));
    }
}
