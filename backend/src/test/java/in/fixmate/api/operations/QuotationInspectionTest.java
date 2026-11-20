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
class QuotationInspectionTest {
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
        db.update("UPDATE fixmate_operation_config SET config_value='false' WHERE config_key='inspection_fee_approved'");
        db.update("UPDATE fixmate_operation_config SET config_value='0' WHERE config_key LIKE 'inspection_fee_%'");
        db.update("DELETE FROM booking_payment WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Quote-Test%')");
        db.update("DELETE FROM booking_quote_item WHERE quote_id IN (SELECT id FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Quote-Test%'))");
        db.update("DELETE FROM booking_quote WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Quote-Test%')");
        db.update("DELETE FROM booking_message WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Quote-Test%')");
        db.update("DELETE FROM booking_event WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Quote-Test%')");
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking IN (SELECT id FROM booking WHERE address LIKE '%Quote-Test%')");
        db.update("DELETE FROM booking WHERE address LIKE '%Quote-Test%'");
        db.update("DELETE FROM availability WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'quote-%')");
        db.update("DELETE FROM technician_skill WHERE technician IN (SELECT id FROM member WHERE subject LIKE 'quote-%')");
    }

    private UUID createArrivedBooking(String custSubject, String techSubject, String service) throws Exception {
        mvc.perform(get(API+"/dashboard").with(user(custSubject))).andExpect(status().isOk());
        long custId = db.queryForObject("SELECT id FROM member WHERE subject=?", Long.class, custSubject);
        long techId = createTechnician(techSubject);
        approveSkill(techId, service, 2, false);

        UUID bookingId = UUID.randomUUID();
        db.update("""
            INSERT INTO booking(id, customer, service, wheels, tyre, lat, lon, address, issue, state, technician)
            VALUES(?, ?, ?, 2, 'Tubeless', 17.3850, 78.4867, 'Quote-Test Location', 'Diagnostic check', 'ENROUTE', ?)
            """, bookingId, custId, service, techId);

        // Mark arrived
        int arriveStatus = postAction(techSubject, "/bookings/" + bookingId, Map.of("action", "arrive"));
        assertEquals(200, arriveStatus);
        return bookingId;
    }

    @Test void inspectionFeeRemainsZeroWhenUnapprovedAndPopulatesWhenFounderApproves() throws Exception {
        // Default: unapproved inspection fee schedule -> fee defaults to 0
        UUID acBooking1 = createArrivedBooking("quote-cust-1a", "quote-tech-1a", "AC repair");
        Integer fee1 = db.queryForObject("SELECT inspection_fee FROM booking WHERE id=?", Integer.class, acBooking1);
        assertNotNull(fee1);
        assertEquals(0, fee1, "Diagnostic inspection fee must remain 0 while inspection_fee_approved is false");

        // When founder approves inspection fee schedule
        db.update("UPDATE fixmate_operation_config SET config_value='true' WHERE config_key='inspection_fee_approved'");
        db.update("UPDATE fixmate_operation_config SET config_value='199' WHERE config_key='inspection_fee_ac'");

        UUID acBooking2 = createArrivedBooking("quote-cust-1b", "quote-tech-1b", "AC repair");
        Integer fee2 = db.queryForObject("SELECT inspection_fee FROM booking WHERE id=?", Integer.class, acBooking2);
        assertNotNull(fee2);
        assertEquals(199, fee2, "AC repair standard inspection fee should match founder-approved configured amount (199)");

        Boolean feeWaived = db.queryForObject("SELECT inspection_fee_waived FROM booking WHERE id=?", Boolean.class, acBooking2);
        assertFalse(feeWaived, "Inspection fee is not waived prior to quotation approval");
    }

    @Test void itemizedQuotationSubmissionAndVersioning() throws Exception {
        UUID bookingId = createArrivedBooking("quote-cust-2", "quote-tech-2", "AC repair");

        // Technician submits itemized quote
        var items = List.of(
            Map.of("description", "Capacitor 45uF", "type", "PART", "quantity", 1, "unitPrice", 450),
            Map.of("description", "Gas top-up R32", "type", "PART", "quantity", 1, "unitPrice", 800),
            Map.of("description", "Coil chemical wash & service labor", "type", "LABOR", "quantity", 1, "unitPrice", 350)
        );
        int totalExpected = 450 + 800 + 350; // 1600

        var quotePayload = Map.of(
            "action", "quote",
            "amount", totalExpected,
            "note", "Capacitor replacement and gas top-up",
            "items", items
        );

        int quoteRes = postAction("quote-tech-2", "/bookings/" + bookingId, quotePayload);
        assertEquals(200, quoteRes);

        // Verify booking state
        String state = db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId);
        assertEquals("QUOTED", state);
        Integer bookingQuote = db.queryForObject("SELECT quote FROM booking WHERE id=?", Integer.class, bookingId);
        assertEquals(1600, bookingQuote);

        // Fetch quotes API
        String quotesJson = mvc.perform(get(API + "/bookings/" + bookingId + "/quotes").with(user("quote-cust-2")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

        List<Map<String, Object>> quoteList = json.readValue(quotesJson, List.class);
        assertEquals(1, quoteList.size());
        var q1 = quoteList.get(0);
        assertEquals(1, q1.get("version"));
        assertEquals("PENDING_APPROVAL", q1.get("status"));
        assertEquals(1600, q1.get("total_amount"));

        List<Map<String, Object>> lineItems = (List<Map<String, Object>>) q1.get("items");
        assertEquals(3, lineItems.size());
        assertEquals("Capacitor 45uF", lineItems.get(0).get("description"));
        assertEquals(450, lineItems.get(0).get("total_price"));
    }

    @Test void quotationValidationRejectsInvalidQuantitiesAndNegativePrices() throws Exception {
        UUID bookingId = createArrivedBooking("quote-cust-val", "quote-tech-val", "Vehicle repair");

        // Invalid quantity (0)
        var badQty = Map.of(
            "action", "quote",
            "amount", 500,
            "note", "Invalid qty",
            "items", List.of(Map.of("description", "Brake pad", "type", "PART", "quantity", 0, "unitPrice", 500))
        );
        assertEquals(400, postAction("quote-tech-val", "/bookings/" + bookingId, badQty));

        // Negative unit price (-100)
        var badPrice = Map.of(
            "action", "quote",
            "amount", 100,
            "note", "Negative price",
            "items", List.of(Map.of("description", "Clutch wire", "type", "PART", "quantity", 1, "unitPrice", -100))
        );
        assertEquals(400, postAction("quote-tech-val", "/bookings/" + bookingId, badPrice));

        // Mismatched amount
        var mismatched = Map.of(
            "action", "quote",
            "amount", 999,
            "note", "Sum is 500, not 999",
            "items", List.of(Map.of("description", "Brake cable", "type", "PART", "quantity", 1, "unitPrice", 500))
        );
        assertEquals(400, postAction("quote-tech-val", "/bookings/" + bookingId, mismatched));
    }

    @Test void quotationRevisionAndApprovalFlow() throws Exception {
        UUID bookingId = createArrivedBooking("quote-cust-3", "quote-tech-3", "TV repair");

        // Quote 1: 1500
        var q1Payload = Map.of("action", "quote", "amount", 1500, "note", "Full backlight replacement");
        assertEquals(200, postAction("quote-tech-3", "/bookings/" + bookingId, q1Payload));

        // Customer declines Quote 1
        int declineRes = postAction("quote-cust-3", "/bookings/" + bookingId, Map.of("action", "decline_quote"));
        assertEquals(200, declineRes);

        String q1Status = db.queryForObject(
            "SELECT status FROM booking_quote WHERE booking=? AND version=1", String.class, bookingId);
        assertEquals("REJECTED", q1Status);

        // Technician submits revised Quote 2: 900
        var q2Payload = Map.of("action", "quote", "amount", 900, "note", "Component level power supply repair");
        assertEquals(200, postAction("quote-tech-3", "/bookings/" + bookingId, q2Payload));

        String q2Status = db.queryForObject(
            "SELECT status FROM booking_quote WHERE booking=? AND version=2", String.class, bookingId);
        assertEquals("PENDING_APPROVAL", q2Status);

        // Customer approves Quote 2
        var approvePayload = Map.of("action", "approve", "amount", 900, "note", "Component level power supply repair");
        assertEquals(200, postAction("quote-cust-3", "/bookings/" + bookingId, approvePayload));

        // Booking enters WORKING
        String state = db.queryForObject("SELECT state FROM booking WHERE id=?", String.class, bookingId);
        assertEquals("WORKING", state);

        Boolean waived = db.queryForObject("SELECT inspection_fee_waived FROM booking WHERE id=?", Boolean.class, bookingId);
        assertTrue(waived, "Inspection fee must be waived upon quotation approval");

        String q2Approved = db.queryForObject(
            "SELECT status FROM booking_quote WHERE booking=? AND version=2", String.class, bookingId);
        assertEquals("APPROVED", q2Approved);
    }

    @Test void customerDeclinesQuoteAndSettlesOnInspectionFee() throws Exception {
        // Approve inspection fee for washing machine
        db.update("UPDATE fixmate_operation_config SET config_value='true' WHERE config_key='inspection_fee_approved'");
        db.update("UPDATE fixmate_operation_config SET config_value='199' WHERE config_key='inspection_fee_washing_machine'");

        UUID bookingId = createArrivedBooking("quote-cust-4", "quote-tech-4", "Washing machine repair");

        // Technician quotes 3500 for drum bearing overhaul
        assertEquals(200, postAction("quote-tech-4", "/bookings/" + bookingId,
            Map.of("action", "quote", "amount", 3500, "note", "Drum bearing replacement")));

        // Customer declines
        assertEquals(200, postAction("quote-cust-4", "/bookings/" + bookingId, Map.of("action", "decline_quote")));

        // Customer or technician settles on inspection fee only (₹199 in cash)
        var payPayload = Map.of(
            "action", "pay",
            "amount", 199,
            "method", "CASH",
            "note", "Customer declined repair; settled diagnostic inspection fee"
        );
        assertEquals(200, postAction("quote-tech-4", "/bookings/" + bookingId, payPayload));

        // Technician cash collection records status COLLECTED_BY_TECHNICIAN
        String paymentStatus = db.queryForObject("SELECT status FROM booking_payment WHERE booking=?", String.class, bookingId);
        assertEquals("COLLECTED_BY_TECHNICIAN", paymentStatus);
        String paymentType = db.queryForObject("SELECT payment_type FROM booking_payment WHERE booking=?", String.class, bookingId);
        assertEquals("INSPECTION_FEE", paymentType);

        // Booking remains unverified (paid = false) until operations verifies handover
        Boolean paidBefore = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertFalse(paidBefore, "Cash collection by technician is unverified until admin confirms handover");

        // Admin verifies the collection
        long paymentId = db.queryForObject("SELECT id FROM booking_payment WHERE booking=?", Long.class, bookingId);
        assertEquals(200, postAction("owner", "/admin/payments/" + paymentId + "/verify", Map.of("notes", "Cash received at office")));

        Boolean paidAfter = db.queryForObject("SELECT paid FROM booking WHERE id=?", Boolean.class, bookingId);
        assertTrue(paidAfter, "Booking marked paid after admin verification");
    }
}
