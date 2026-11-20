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
class ReconciliationTest {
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
        db.update("UPDATE fixmate_operation_config SET config_value='false' WHERE config_key='company_upi_verified'");
        db.update("UPDATE fixmate_operation_config SET config_value='' WHERE config_key='company_upi_vpa'");
        db.update("DELETE FROM booking_payment WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Recon-Test%')");
        db.update("DELETE FROM booking_quote_item WHERE quote_id IN (SELECT id FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Recon-Test%'))");
        db.update("DELETE FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Recon-Test%')");
        db.update("DELETE FROM booking_attachment WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Recon-Test%')");
        db.update("DELETE FROM booking_message WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Recon-Test%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Recon-Test%')");
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Recon-Test%')");
        db.update("DELETE FROM booking WHERE address LIKE '%Recon-Test%'");
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'recon-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'recon-%')");
    }

    @Test void adminCanViewReconciliationSummaryAndPaymentsList() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("recon-cust-1"))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, "recon-cust-1");
        long techId = createTechnician("recon-tech-1");
        approveSkill(techId, "Puncture assistance", 2, false);

        // Booking 1: Cash 250 collected by technician (pending handover)
        UUID b1 = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, price, tube_price, technician)
            VALUES(?, ?, 'Puncture assistance', 4, 'Tubeless', 17.3850, 78.4867, 'Recon-Test 1', 'Tyre puncture', 'WORKING', 250, 300, ?)
            """, b1, custId, techId);
        postAction("recon-tech-1", "/bookings/" + b1, Map.of("action", "pay", "amount", 250, "method", "CASH"));

        // Enable verified company UPI for Booking 2
        db.update("UPDATE fixmate_operation_config SET config_value='fixmate@verifiedbank' WHERE config_key='company_upi_vpa'");
        db.update("UPDATE fixmate_operation_config SET config_value='true' WHERE config_key='company_upi_verified'");

        // Booking 2: UPI 500 submitted by customer (pending verification)
        UUID b2 = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, quote, quote_note, technician)
            VALUES(?, ?, 'Vehicle repair', 2, 'Tubeless', 17.3850, 78.4867, 'Recon-Test 2', 'Clutch wire', 'WORKING', 500, 'Clutch wire', ?)
            """, b2, custId, techId);
        postAction("recon-cust-1", "/bookings/" + b2, Map.of("action", "pay", "amount", 500, "method", "COMPANY_UPI", "paymentRef", "UTR999123"));

        // Booking 3: Admin records verified payment of 300
        UUID b3 = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, price, tube_price, technician)
            VALUES(?, ?, 'Puncture assistance', 2, 'Tubeless', 17.3850, 78.4867, 'Recon-Test 3', 'Flat', 'WORKING', 150, 200, ?)
            """, b3, custId, techId);
        postAction("owner", "/bookings/" + b3, Map.of("action", "paid", "amount", 150, "method", "CASH"));

        // Admin queries reconciliation
        String reconJson = mvc.perform(get(API + "/admin/reconciliation").with(user("owner")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

        Map<String, Object> recon = json.readValue(reconJson, Map.class);
        Map<String, Object> summary = (Map<String, Object>) recon.get("summary");
        assertTrue(((Number) summary.get("totalCollected")).intValue() >= 150, "Verified total collected should include admin verified payments");
        assertTrue(((Number) summary.get("cashCollected")).intValue() >= 150, "Verified cash collected should reflect verified cash");
        assertTrue(((Number) summary.get("pendingCashHandover")).intValue() >= 250, "Pending cash handover should track technician cash");
        assertTrue(((Number) summary.get("pendingUpiVerification")).intValue() >= 500, "Pending UPI verification should track customer UTR submissions");

        List<Map<String, Object>> payments = (List<Map<String, Object>>) recon.get("payments");
        assertFalse(payments.isEmpty());
    }

    @Test void adminCanVerifyAndRejectPayments() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("recon-cust-2"))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, "recon-cust-2");
        long techId = createTechnician("recon-tech-2");
        approveSkill(techId, "Puncture assistance", 2, false);

        UUID b = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, price, tube_price, technician)
            VALUES(?, ?, 'Puncture assistance', 2, 'Tubeless', 17.3850, 78.4867, 'Recon-Test 4', 'Tyre puncture', 'WORKING', 150, 200, ?)
            """, b, custId, techId);
        postAction("recon-tech-2", "/bookings/" + b, Map.of("action", "pay", "amount", 150, "method", "CASH"));

        long paymentId = db.queryForObject("SELECT id FROM booking_payment WHERE booking=?", Long.class, b);
        String initialStatus = db.queryForObject("SELECT status FROM booking_payment WHERE id=?", String.class, paymentId);
        assertEquals("COLLECTED_BY_TECHNICIAN", initialStatus);

        // Admin verifies the cash handover
        int verifyRes = postAction("owner", "/admin/payments/" + paymentId + "/verify", Map.of("notes", "Cash received at office"));
        assertEquals(200, verifyRes);

        String verifiedStatus = db.queryForObject("SELECT status FROM booking_payment WHERE id=?", String.class, paymentId);
        assertEquals("VERIFIED", verifiedStatus);
        Long verifiedBy = db.queryForObject("SELECT verified_by FROM booking_payment WHERE id=?", Long.class, paymentId);
        assertNotNull(verifiedBy);

        // Verifying again returns 409
        assertEquals(409, postAction("owner", "/admin/payments/" + paymentId + "/verify", Map.of()));
        // Rejecting already verified payment returns 409
        assertEquals(409, postAction("owner", "/admin/payments/" + paymentId + "/reject", Map.of("reason", "Cannot reject verified")));
    }

    @Test void nonAdminUsersCannotAccessReconciliationOrVerifyPayments() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("recon-cust-3"))).andExpect(status().isOk());
        long techId = createTechnician("recon-tech-3");

        // Customer forbidden
        mvc.perform(get(API + "/admin/reconciliation").with(user("recon-cust-3")))
            .andExpect(status().isForbidden());
        assertEquals(403, postAction("recon-cust-3", "/admin/payments/1/verify", Map.of()));
        assertEquals(403, postAction("recon-cust-3", "/admin/payments/1/reject", Map.of()));

        // Technician forbidden
        mvc.perform(get(API + "/admin/reconciliation").with(user("recon-tech-3")))
            .andExpect(status().isForbidden());
        assertEquals(403, postAction("recon-tech-3", "/admin/payments/1/verify", Map.of()));
        assertEquals(403, postAction("recon-tech-3", "/admin/payments/1/reject", Map.of()));
    }
}
