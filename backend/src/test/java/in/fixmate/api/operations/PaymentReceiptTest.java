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
class PaymentReceiptTest {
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
        db.update("DELETE FROM booking_payment WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Pay-Test%')");
        db.update("DELETE FROM booking_quote_item WHERE quote_id IN (SELECT id FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Pay-Test%'))");
        db.update("DELETE FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Pay-Test%')");
        db.update("DELETE FROM booking_attachment WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Pay-Test%')");
        db.update("DELETE FROM booking_message WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Pay-Test%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Pay-Test%')");
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Pay-Test%')");
        db.update("DELETE FROM booking WHERE address LIKE '%Pay-Test%'");
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'pay-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'pay-%')");
    }

    @Test void cashPaymentCollectionByTechnicianAtLocation() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("pay-cust-1"))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, "pay-cust-1");
        long techId = createTechnician("pay-tech-1");
        approveSkill(techId, "Puncture assistance", 2, false);

        UUID bookingId = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, price, tube_price, technician)
            VALUES(?, ?, 'Puncture assistance', 2, 'Tubeless', 17.3850, 78.4867, 'Pay-Test Location 1', 'Flat tyre', 'WORKING', 150, 200, ?)
            """, bookingId, custId, techId);

        // Pre-payment receipt check should show UNPAID status
        String preReceiptJson = mvc.perform(get(API + "/bookings/" + bookingId + "/receipt").with(user("pay-cust-1")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> preReceipt = json.readValue(preReceiptJson, Map.class);
        assertEquals("UNPAID", preReceipt.get("paymentStatus"));
        assertEquals(150, preReceipt.get("balanceDue"));
        assertEquals(0, preReceipt.get("amountPaid"));

        // Technician collects cash payment
        var payPayload = Map.of(
            "action", "pay",
            "amount", 150,
            "method", "CASH",
            "note", "Cash received at roadside"
        );
        int res = postAction("pay-tech-1", "/bookings/" + bookingId, payPayload);
        assertEquals(200, res);

        // Booking status is COMPLETED
        String state = db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId);
        assertEquals("COMPLETED", state);

        // Technician cash collection sets status COLLECTED_BY_TECHNICIAN and booking.paid remains false pending handover
        Boolean paid = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertFalse(paid, "Technician cash collection must remain unverified pending operations handover");
        String method = db.queryForObject("SELECT payment_method FROM booking WHERE id=?", String.class, bookingId);
        assertEquals("CASH", method);

        String payStatus = db.queryForObject("SELECT status FROM booking_payment WHERE booking=?", String.class, bookingId);
        assertEquals("COLLECTED_BY_TECHNICIAN", payStatus);

        // Digital receipt reflects cash collected at location: customer balance due is 0, company handover pending
        String pendingReceiptJson = mvc.perform(get(API + "/bookings/" + bookingId + "/receipt").with(user("pay-cust-1")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> pendingReceipt = json.readValue(pendingReceiptJson, Map.class);
        assertEquals("COLLECTED_BY_TECHNICIAN", pendingReceipt.get("paymentStatus"));
        assertEquals(0, pendingReceipt.get("balanceDue"), "Customer balance due must be 0 after paying cash to authorized technician");
        assertEquals(150, pendingReceipt.get("amountPaid"), "Customer receipt must acknowledge 150 received");
        assertEquals(150, pendingReceipt.get("customerPaid"));
        assertEquals(0, pendingReceipt.get("verifiedPaid"));
        assertEquals(150, pendingReceipt.get("pendingHandover"));
        assertEquals("PENDING_ADMIN_VERIFICATION", pendingReceipt.get("companyHandoverStatus"));

        // Admin verifies the cash handover
        long payId = db.queryForObject("SELECT id FROM booking_payment WHERE booking=?", Long.class, bookingId);
        int verifyRes = postAction("owner", "/admin/payments/" + payId + "/verify", Map.of("notes", "Cash received at office"));
        assertEquals(200, verifyRes);

        // After admin verification, booking is marked paid
        Boolean paidAfter = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertTrue(paidAfter, "Booking must be marked paid after admin verification");

        String verifiedReceiptJson = mvc.perform(get(API + "/bookings/" + bookingId + "/receipt").with(user("pay-cust-1")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> verifiedReceipt = json.readValue(verifiedReceiptJson, Map.class);
        assertEquals("VERIFIED", verifiedReceipt.get("paymentStatus"));
        assertEquals(0, verifiedReceipt.get("balanceDue"));
        assertEquals(150, verifiedReceipt.get("amountPaid"));
        assertEquals(150, verifiedReceipt.get("verifiedPaid"));
        assertEquals(0, verifiedReceipt.get("pendingHandover"));
        assertEquals("VERIFIED", verifiedReceipt.get("companyHandoverStatus"));
    }

    @Test void companyUpiPaymentFlowAndIntentGeneration() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("pay-cust-2"))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, "pay-cust-2");
        long techId = createTechnician("pay-tech-2");
        approveSkill(techId, "Vehicle repair", 2, false);

        UUID bookingId = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, quote, quote_note, technician)
            VALUES(?, ?, 'Vehicle repair', 2, 'Tubeless', 17.3850, 78.4867, 'Pay-Test Location 2', 'Brake issue', 'WORKING', 1850, 'Brake shoe replacement', ?)
            """, bookingId, custId, techId);

        // 1. When unverified, UPI intent must return enabled=false and no payment can be initiated
        String unverifiedIntentJson = mvc.perform(get(API + "/bookings/" + bookingId + "/upi-intent").with(user("pay-cust-2")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> unverifiedData = json.readValue(unverifiedIntentJson, Map.class);
        assertEquals(Boolean.FALSE, unverifiedData.get("enabled"));
        assertEquals(Boolean.FALSE, unverifiedData.get("verified"));

        var payPayload = Map.of(
            "action", "pay",
            "amount", 1850,
            "method", "COMPANY_UPI",
            "paymentRef", "UPI20261120987654",
            "note", "Paid via Google Pay UPI"
        );
        // Attempting to pay via unverified UPI fails
        assertEquals(400, postAction("pay-cust-2", "/bookings/" + bookingId, payPayload));

        // 2. Admin configures and verifies official company VPA
        db.update("UPDATE fixmate_operation_config SET config_value='fixmate@verifiedbank' WHERE config_key='company_upi_vpa'");
        db.update("UPDATE fixmate_operation_config SET config_value='true' WHERE config_key='company_upi_verified'");

        String intentJson = mvc.perform(get(API + "/bookings/" + bookingId + "/upi-intent").with(user("pay-cust-2")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> upiData = json.readValue(intentJson, Map.class);
        assertEquals(Boolean.TRUE, upiData.get("enabled"));
        assertEquals("fixmate@verifiedbank", upiData.get("vpa"));
        assertEquals("Fixmate Services", upiData.get("payeeName"));
        assertEquals(1850, upiData.get("amount"));
        String upiUri = (String) upiData.get("upiUri");
        assertNotNull(upiUri);
        assertTrue(upiUri.startsWith("upi://pay?pa=fixmate%40verifiedbank"), "UPI intent URI must be properly RFC-3986 URL-encoded");
        assertTrue(upiUri.contains("am=1850"));

        // 3. Customer submits UTR evidence
        int payRes = postAction("pay-cust-2", "/bookings/" + bookingId, payPayload);
        assertEquals(200, payRes);

        // UTR is unverified evidence: status is PENDING_VERIFICATION, booking.paid remains false
        String payStatus = db.queryForObject("SELECT status FROM booking_payment WHERE booking=?", String.class, bookingId);
        assertEquals("PENDING_VERIFICATION", payStatus);
        Boolean paid = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertFalse(paid, "Customer UTR submission is unverified payment evidence, not confirmation of funds");

        // Receipt reflects PENDING_VERIFICATION status, avoiding misleading PAID receipt
        String receiptJson = mvc.perform(get(API + "/bookings/" + bookingId + "/receipt").with(user("pay-cust-2")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> receipt = json.readValue(receiptJson, Map.class);
        assertEquals("PENDING_VERIFICATION", receipt.get("paymentStatus"));
        assertEquals(0, receipt.get("amountPaid"));
        assertEquals(1850, receipt.get("balanceDue"));

        // 4. Admin confirms funds received
        long payId = db.queryForObject("SELECT id FROM booking_payment WHERE booking=?", Long.class, bookingId);
        assertEquals(200, postAction("owner", "/admin/payments/" + payId + "/verify", Map.of("notes", "Bank statement verified")));

        Boolean paidAfter = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertTrue(paidAfter, "Booking marked paid after bank statement verification");
    }

    @Test void digitalReceiptGenerationAfterPayment() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("pay-cust-3"))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, "pay-cust-3");
        long techId = createTechnician("pay-tech-3");
        approveSkill(techId, "AC repair", 2, false);

        UUID bookingId = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, quote, quote_note, technician)
            VALUES(?, ?, 'AC repair', 2, 'Tubeless', 17.3850, 78.4867, 'Pay-Test Location 3', 'AC Repair', 'WORKING', 1400, 'AC Fan Motor', ?)
            """, bookingId, custId, techId);

        // Record approved quote item
        long quoteId = db.queryForObject("""
            INSERT INTO booking_quote(booking, version, status, total_amount, notes, created_by)
            VALUES(?, 1, 'APPROVED', 1400, 'AC Fan Motor', ?) RETURNING id
            """, Long.class, bookingId, techId);

        db.update("""
            INSERT INTO booking_quote_item(quote_id, booking, item_type, description, quantity, unit_price, total_price)
            VALUES(?, ?, 'PART', 'AC Outdoor Fan Motor', 1, 1400, 1400)
            """, quoteId, bookingId);

        // Admin records verified payment
        postAction("owner", "/bookings/" + bookingId, Map.of(
            "action", "paid", "amount", 1400, "method", "CASH", "note", "Paid and verified at office"
        ));

        // Generate receipt
        String receiptJson = mvc.perform(get(API + "/bookings/" + bookingId + "/receipt").with(user("pay-cust-3")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

        Map<String, Object> receipt = json.readValue(receiptJson, Map.class);
        String receiptNo = (String) receipt.get("receiptNumber");
        assertTrue(receiptNo.startsWith("FXM-RCP-2026-"), "Receipt number should have standard Fixmate format");
        assertEquals("pay-cust-3", receipt.get("customerName"));
        assertEquals("pay-tech-3", receipt.get("technicianName"));
        assertEquals("AC repair", receipt.get("service"));
        assertEquals(1400, receipt.get("totalAmount"));
        assertEquals(1400, receipt.get("amountPaid"));
        assertEquals(0, receipt.get("balanceDue"));
        assertEquals("VERIFIED", receipt.get("paymentStatus"));
        assertEquals("CASH", receipt.get("paymentMethod"));
        assertEquals("Fixmate Services", receipt.get("companyName"));

        List<Map<String, Object>> items = (List<Map<String, Object>>) receipt.get("items");
        assertEquals(1, items.size());
        assertEquals("AC Outdoor Fan Motor", items.get(0).get("description"));
        assertEquals(1400, items.get(0).get("total_price"));
    }

    @Test void preventDoublePaymentAndRepeatedVerification() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("pay-cust-4"))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, "pay-cust-4");
        long techId = createTechnician("pay-tech-4");
        approveSkill(techId, "Puncture assistance", 2, false);

        UUID bookingId = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, price, tube_price, technician)
            VALUES(?, ?, 'Puncture assistance', 2, 'Tubeless', 17.3850, 78.4867, 'Pay-Test Location 4', 'Flat tyre', 'WORKING', 150, 200, ?)
            """, bookingId, custId, techId);

        // First payment collection
        assertEquals(200, postAction("pay-tech-4", "/bookings/" + bookingId, Map.of("action", "pay", "amount", 150, "method", "CASH")));

        long paymentId = db.queryForObject("SELECT id FROM booking_payment WHERE booking=?", Long.class, bookingId);

        // Admin verifies payment
        assertEquals(200, postAction("owner", "/admin/payments/" + paymentId + "/verify", Map.of()));

        // Repeated payment attempt rejected with 409 Conflict
        int secondPay = postAction("pay-tech-4", "/bookings/" + bookingId, Map.of("action", "pay", "amount", 150, "method", "CASH"));
        assertEquals(409, secondPay);

        // Repeated verification attempt on already verified payment rejected with 409 Conflict
        int repeatedVerify = postAction("owner", "/admin/payments/" + paymentId + "/verify", Map.of());
        assertEquals(409, repeatedVerify);
    }

    @Test void paymentRejectionFlowAndUnauthorizedAccessChecks() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("pay-cust-5"))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, "pay-cust-5");
        long techId = createTechnician("pay-tech-5");
        approveSkill(techId, "Vehicle repair", 2, false);

        // Verify company UPI
        db.update("UPDATE fixmate_operation_config SET config_value='fixmate@verifiedbank' WHERE config_key='company_upi_vpa'");
        db.update("UPDATE fixmate_operation_config SET config_value='true' WHERE config_key='company_upi_verified'");

        UUID bookingId = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, quote, quote_note, technician)
            VALUES(?, ?, 'Vehicle repair', 2, 'Tubeless', 17.3850, 78.4867, 'Pay-Test Location 5', 'Engine check', 'WORKING', 800, 'Tuning', ?)
            """, bookingId, custId, techId);

        // Customer submits fake UTR
        assertEquals(200, postAction("pay-cust-5", "/bookings/" + bookingId, Map.of(
            "action", "pay", "amount", 800, "method", "COMPANY_UPI", "paymentRef", "INVALIDUTR123"
        )));

        long paymentId = db.queryForObject("SELECT id FROM booking_payment WHERE booking=?", Long.class, bookingId);

        // Admin rejects unverified payment with reason
        int rejRes = postAction("owner", "/admin/payments/" + paymentId + "/reject", Map.of("reason", "UTR not reflected in bank statement"));
        assertEquals(200, rejRes);

        String status = db.queryForObject("SELECT status FROM booking_payment WHERE id=?", String.class, paymentId);
        assertEquals("REJECTED", status);
        String reason = db.queryForObject("SELECT rejection_reason FROM booking_payment WHERE id=?", String.class, paymentId);
        assertEquals("UTR not reflected in bank statement", reason);

        Boolean paid = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertFalse(paid, "Rejected payment must ensure booking remains unpaid");

        // Verifying a rejected payment fails
        assertEquals(409, postAction("owner", "/admin/payments/" + paymentId + "/verify", Map.of()));

        // Unauthorized user cannot access receipt
        mvc.perform(get(API+"/dashboard").with(user("pay-other-cust"))).andExpect(status().isOk());
        mvc.perform(get(API + "/bookings/" + bookingId + "/receipt").with(user("pay-other-cust")))
            .andExpect(status().isForbidden());
    }

    @Test void customerCashPaymentSeparatesCustomerSettlementFromCompanyHandover() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("pay-cust-1000"))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, "pay-cust-1000");
        long techId = createTechnician("pay-tech-1000");
        approveSkill(techId, "Vehicle repair", 2, false);

        UUID bookingId = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, quote, quote_note, technician)
            VALUES(?, ?, 'Vehicle repair', 2, 'Tubeless', 17.3850, 78.4867, 'Pay-Test 1000 Cash Separation', 'Brake overhaul', 'WORKING', 1000, 'Brake overhaul', ?)
            """, bookingId, custId, techId);

        // 1. Initial State: Unpaid invoice demanding ₹1,000 balance due
        String initialJson = mvc.perform(get(API + "/bookings/" + bookingId + "/receipt").with(user("pay-cust-1000")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> initialReceipt = json.readValue(initialJson, Map.class);
        assertEquals("UNPAID", initialReceipt.get("paymentStatus"));
        assertEquals(1000, initialReceipt.get("balanceDue"));
        assertEquals(0, initialReceipt.get("amountPaid"));

        // 2. Customer hands ₹1,000 cash to the authorized technician at location
        var payPayload = Map.of(
            "action", "pay",
            "amount", 1000,
            "method", "CASH",
            "note", "Customer paid ₹1,000 in cash to technician"
        );
        assertEquals(200, postAction("pay-tech-1000", "/bookings/" + bookingId, payPayload));

        // 3. State 1: Customer Receipt & Customer Account Balance
        // The customer receipt acknowledges ₹1,000 received and DOES NOT demand another ₹1,000 (balanceDue = 0)
        String receiptJson = mvc.perform(get(API + "/bookings/" + bookingId + "/receipt").with(user("pay-cust-1000")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> customerReceipt = json.readValue(receiptJson, Map.class);
        assertEquals("COLLECTED_BY_TECHNICIAN", customerReceipt.get("paymentStatus"));
        assertEquals(1000, customerReceipt.get("totalAmount"));
        assertEquals(1000, customerReceipt.get("amountPaid"), "Customer receipt must acknowledge ₹1,000 received");
        assertEquals(1000, customerReceipt.get("customerPaid"), "Customer paid total must reflect ₹1,000");
        assertEquals(0, customerReceipt.get("balanceDue"), "Customer balance due must be ₹0 (cannot demand another ₹1,000)");
        assertEquals(0, customerReceipt.get("verifiedPaid"), "Company verified amount is 0 prior to physical handover");
        assertEquals(1000, customerReceipt.get("pendingHandover"), "Company pending handover reflects ₹1,000 held by technician");
        assertEquals("PENDING_ADMIN_VERIFICATION", customerReceipt.get("companyHandoverStatus"));

        // Customer cannot be double-charged or prompted to pay again
        assertEquals(409, postAction("pay-cust-1000", "/bookings/" + bookingId, payPayload));

        // 4. State 2: Technician company handover remains pending until admin verification
        Boolean bookingPaid = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertFalse(bookingPaid, "Booking must remain unverified in company accounting until physical cash handover");

        String reconJsonBefore = mvc.perform(get(API + "/admin/reconciliation").with(user("owner")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> reconBefore = json.readValue(reconJsonBefore, Map.class);
        Map<String, Object> summaryBefore = (Map<String, Object>) reconBefore.get("summary");
        assertTrue(((Number) summaryBefore.get("pendingCashHandover")).intValue() >= 1000,
            "Technician ₹1,000 company handover must be pending in operations reconciliation");

        // 5. Final Admin Reconciliation: Admin verifies the physical cash handover at the office
        long payId = db.queryForObject("SELECT id FROM booking_payment WHERE booking=?", Long.class, bookingId);
        assertEquals(200, postAction("owner", "/admin/payments/" + payId + "/verify", Map.of("notes", "Cash received at office")));

        // After admin verification: booking is marked paid in company records
        Boolean bookingPaidAfter = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertTrue(bookingPaidAfter, "Booking must be marked paid after admin verification");

        String reconJsonAfter = mvc.perform(get(API + "/admin/reconciliation").with(user("owner")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> reconAfter = json.readValue(reconJsonAfter, Map.class);
        Map<String, Object> summaryAfter = (Map<String, Object>) reconAfter.get("summary");
        assertTrue(((Number) summaryAfter.get("cashCollected")).intValue() >= 1000,
            "Admin-verified cash must be credited to verified cash collections");

        // Customer receipt reflects full verified status
        String finalReceiptJson = mvc.perform(get(API + "/bookings/" + bookingId + "/receipt").with(user("pay-cust-1000")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> finalReceipt = json.readValue(finalReceiptJson, Map.class);
        assertEquals("VERIFIED", finalReceipt.get("paymentStatus"));
        assertEquals(1000, finalReceipt.get("amountPaid"));
        assertEquals(0, finalReceipt.get("balanceDue"));
        assertEquals(1000, finalReceipt.get("verifiedPaid"));
        assertEquals(0, finalReceipt.get("pendingHandover"));
        assertEquals("VERIFIED", finalReceipt.get("companyHandoverStatus"));
    }

    @Test void liveDashboardCashCollectionPendingHandoverAndVerifiedDepositWithRoleIsolation() throws Exception {
        mvc.perform(get(API+"/dashboard").with(user("pay-cust-dash"))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, "pay-cust-dash");
        long techId = createTechnician("pay-tech-dash");
        approveSkill(techId, "Puncture assistance", 2, false);

        long otherTechId = createTechnician("pay-tech-other");
        approveSkill(otherTechId, "Puncture assistance", 2, false);

        UUID bookingId = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, price, tube_price, technician)
            VALUES(?, ?, 'Puncture assistance', 2, 'Tubeless', 17.3850, 78.4867, 'Pay-Test Location Dashboard', 'Flat tyre', 'WORKING', 301, 350, ?)
            """, bookingId, custId, techId);

        // 1. Initial State: Before payment, dashboard query returns null payment status and null handover status
        String initialTechDashJson = mvc.perform(get(API+"/dashboard").with(user("pay-tech-dash")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> initialTechDash = json.readValue(initialTechDashJson, Map.class);
        List<Map<String, Object>> techJobs = (List<Map<String, Object>>) initialTechDash.get("jobs");
        Map<String, Object> techJob = techJobs.stream().filter(j -> bookingId.toString().equals(j.get("id"))).findFirst().orElseThrow();
        assertNull(techJob.get("payment_status"));
        assertNull(techJob.get("company_handover_status"));
        assertNull(techJob.get("amount_collected"));
        assertNull(techJob.get("collected_amount"));

        // 2. Unauthorized cash payment attempt by unrelated customer and unrelated technician
        var payPayload = Map.of(
            "action", "pay",
            "amount", 301,
            "method", "CASH",
            "note", "Cash payment attempt"
        );
        assertEquals(403, postAction("pay-cust-dash", "/bookings/" + bookingId, payPayload),
            "Customer cannot record cash collection (must be assigned technician or operations)");
        assertEquals(403, postAction("pay-tech-other", "/bookings/" + bookingId, payPayload),
            "Unassigned technician cannot record cash collection on another technician's booking");

        // 3. Assigned technician records on-site cash collection
        assertEquals(200, postAction("pay-tech-dash", "/bookings/" + bookingId, payPayload));

        // Preserves backend accounting semantics: booking.paid remains false until admin verification
        Boolean isPaidBeforeAdmin = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertFalse(isPaidBeforeAdmin, "Booking.paid must remain false until physical cash handover verification");

        // 4. Technician Dashboard: Verified that collected-but-unverified cash appears with actual collected amount
        String pendingTechDashJson = mvc.perform(get(API+"/dashboard").with(user("pay-tech-dash")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> pendingTechDash = json.readValue(pendingTechDashJson, Map.class);
        List<Map<String, Object>> pendingTechJobs = (List<Map<String, Object>>) pendingTechDash.get("jobs");
        Map<String, Object> pendingJob = pendingTechJobs.stream().filter(j -> bookingId.toString().equals(j.get("id"))).findFirst().orElseThrow();
        assertEquals("COLLECTED_BY_TECHNICIAN", pendingJob.get("payment_status"));
        assertEquals("PENDING_HANDOVER", pendingJob.get("company_handover_status"));
        assertEquals(301, ((Number) pendingJob.get("amount_collected")).intValue(), "amount_collected must match actual collected cash");
        assertEquals(301, ((Number) pendingJob.get("collected_amount")).intValue(), "collected_amount must match actual collected cash");

        // 5. Customer Dashboard: Customer sees payment collected and balance 0
        String pendingCustDashJson = mvc.perform(get(API+"/dashboard").with(user("pay-cust-dash")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> pendingCustDash = json.readValue(pendingCustDashJson, Map.class);
        List<Map<String, Object>> pendingCustJobs = (List<Map<String, Object>>) pendingCustDash.get("jobs");
        Map<String, Object> custJob = pendingCustJobs.stream().filter(j -> bookingId.toString().equals(j.get("id"))).findFirst().orElseThrow();
        assertEquals("COLLECTED_BY_TECHNICIAN", custJob.get("payment_status"));
        assertEquals("PENDING_HANDOVER", custJob.get("company_handover_status"));
        assertEquals(301, ((Number) custJob.get("amount_collected")).intValue());

        // 6. Role Isolation: Unrelated technician and unrelated customer cannot see this booking
        String otherTechDashJson = mvc.perform(get(API+"/dashboard").with(user("pay-tech-other")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> otherTechDash = json.readValue(otherTechDashJson, Map.class);
        List<Map<String, Object>> otherTechJobs = (List<Map<String, Object>>) otherTechDash.get("jobs");
        assertTrue(otherTechJobs.stream().noneMatch(j -> bookingId.toString().equals(j.get("id"))),
            "Unrelated technician must NOT see bookings assigned to another technician");

        mvc.perform(get(API+"/dashboard").with(user("pay-cust-other"))).andExpect(status().isOk());
        String otherCustDashJson = mvc.perform(get(API+"/dashboard").with(user("pay-cust-other")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> otherCustDash = json.readValue(otherCustDashJson, Map.class);
        List<Map<String, Object>> otherCustJobs = (List<Map<String, Object>>) otherCustDash.get("jobs");
        assertTrue(otherCustJobs.stream().noneMatch(j -> bookingId.toString().equals(j.get("id"))),
            "Unrelated customer must NOT see bookings belonging to another customer");

        // 7. Security: Non-admin users cannot verify company cash handover
        long payId = db.queryForObject("SELECT id FROM booking_payment WHERE booking=?", Long.class, bookingId);
        assertEquals(403, postAction("pay-cust-dash", "/admin/payments/" + payId + "/verify", Map.of()));
        assertEquals(403, postAction("pay-tech-dash", "/admin/payments/" + payId + "/verify", Map.of()));

        // 8. Admin verifies physical cash handover
        assertEquals(200, postAction("owner", "/admin/payments/" + payId + "/verify", Map.of("notes", "Handover verified at central desk")));

        // 9. After verification: Cash disappears from technician's pending handover ledger
        String verifiedTechDashJson = mvc.perform(get(API+"/dashboard").with(user("pay-tech-dash")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> verifiedTechDash = json.readValue(verifiedTechDashJson, Map.class);
        List<Map<String, Object>> verifiedTechJobs = (List<Map<String, Object>>) verifiedTechDash.get("jobs");
        Map<String, Object> verifiedJob = verifiedTechJobs.stream().filter(j -> bookingId.toString().equals(j.get("id"))).findFirst().orElseThrow();
        assertEquals("VERIFIED", verifiedJob.get("payment_status"));
        assertEquals("VERIFIED", verifiedJob.get("company_handover_status"));
        // Frontend logic check: isConfirmedCashCollection becomes false, removing job from pending handover card
        boolean isConfirmedPendingCashCollection = "COLLECTED_BY_TECHNICIAN".equals(verifiedJob.get("payment_status"))
            && !"VERIFIED".equals(verifiedJob.get("company_handover_status"));
        assertFalse(isConfirmedPendingCashCollection, "Job must disappear from pending cash handover card after verification");

        // Customer dashboard shows verified payment
        String verifiedCustDashJson = mvc.perform(get(API+"/dashboard").with(user("pay-cust-dash")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        Map<String, Object> verifiedCustDash = json.readValue(verifiedCustDashJson, Map.class);
        List<Map<String, Object>> verifiedCustJobs = (List<Map<String, Object>>) verifiedCustDash.get("jobs");
        Map<String, Object> verifiedCustJob = verifiedCustJobs.stream().filter(j -> bookingId.toString().equals(j.get("id"))).findFirst().orElseThrow();
        assertEquals(Boolean.TRUE, verifiedCustJob.get("paid"));
        assertEquals("VERIFIED", verifiedCustJob.get("payment_status"));
        assertEquals("VERIFIED", verifiedCustJob.get("company_handover_status"));
    }
}
