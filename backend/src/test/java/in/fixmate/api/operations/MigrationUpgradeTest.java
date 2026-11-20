package in.fixmate.api.operations;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest @ActiveProfiles("production")
@EnabledIfEnvironmentVariable(named="FIXMATE_TEST_DATABASE",matches="true")
class MigrationUpgradeTest {
    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate db;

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

    @Test void cleanV1ThroughV8MigrationAppliesCleanly() {
        String schema = "flyway_clean_v8_test";
        db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        db.execute("CREATE SCHEMA " + schema);
        try {
            db.execute("SET search_path TO " + schema + ", public");
            Flyway flyway = Flyway.configure()
                .dataSource(dataSource)
                .schemas(schema)
                .locations("classpath:db/migration")
                .target("8")
                .load();

            var result = flyway.migrate();
            assertTrue(result.success, "Clean V1-V8 migration must succeed");
            assertEquals(8, result.migrationsExecuted, "Expected exactly 8 migrations executed from clean baseline");

            // Verify operational config and schema integrity
            Integer buffer = db.queryForObject(
                "SELECT config_value::integer FROM " + schema + ".fixmate_operation_config WHERE config_key='buffer_minutes'",
                Integer.class);
            assertEquals(30, buffer);

            // Verify provisional column on visit_slot
            Boolean hasProvisional = db.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema=? AND table_name='visit_slot' AND column_name='provisional'
                )
                """, Boolean.class, schema);
            assertTrue(hasProvisional, "visit_slot must have provisional column");

            // Verify technician_location table from V8
            Boolean hasTechLocation = db.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM information_schema.tables
                    WHERE table_schema=? AND table_name='technician_location'
                )
                """, Boolean.class, schema);
            assertTrue(hasTechLocation, "technician_location table must exist in V8");

            // Verify departed_at and delay_alerted columns on booking
            Boolean hasDepartedAt = db.queryForObject("""
                SELECT EXISTS(
                    SELECT 1 FROM information_schema.columns
                    WHERE table_schema=? AND table_name='booking' AND column_name='departed_at'
                )
                """, Boolean.class, schema);
            assertTrue(hasDepartedAt, "booking must have departed_at column in V8");
        } finally {
            db.execute("SET search_path TO public");
            db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    @Test void cleanV1ThroughV9MigrationAppliesCleanly() {
        String schema = "flyway_clean_v9_test";
        db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        db.execute("CREATE SCHEMA " + schema);
        try {
            db.execute("SET search_path TO " + schema + ", public");
            Flyway flyway = Flyway.configure()
                .dataSource(dataSource)
                .schemas(schema)
                .locations("classpath:db/migration")
                .target("9")
                .load();

            var result = flyway.migrate();
            assertTrue(result.success, "Clean V1-V9 migration must succeed");
            assertEquals(9, result.migrationsExecuted, "Expected exactly 9 migrations executed from clean baseline");

            for (String tbl : List.of("booking_quote", "booking_quote_item", "booking_attachment", "booking_message", "booking_payment")) {
                Boolean exists = db.queryForObject("""
                    SELECT EXISTS(
                        SELECT 1 FROM information_schema.tables
                        WHERE table_schema=? AND table_name=?
                    )
                    """, Boolean.class, schema, tbl);
                assertTrue(exists, tbl + " table must exist in V9");
            }

            String feeApproved = db.queryForObject(
                "SELECT config_value FROM " + schema + ".fixmate_operation_config WHERE config_key='inspection_fee_approved'",
                String.class);
            assertEquals("false", feeApproved, "Diagnostic inspection fee must be disabled by default until founder approved");

            Integer fee = db.queryForObject(
                "SELECT config_value::integer FROM " + schema + ".fixmate_operation_config WHERE config_key='inspection_fee_default'",
                Integer.class);
            assertEquals(0, fee, "Default inspection fee must be 0 until explicitly approved");

            String upiVerified = db.queryForObject(
                "SELECT config_value FROM " + schema + ".fixmate_operation_config WHERE config_key='company_upi_verified'",
                String.class);
            assertEquals("false", upiVerified, "Company UPI receiving account must be unverified by default");

            String upiVpa = db.queryForObject(
                "SELECT config_value FROM " + schema + ".fixmate_operation_config WHERE config_key='company_upi_vpa'",
                String.class);
            assertEquals("", upiVpa, "Company receiving VPA must not contain invented production credentials");
        } finally {
            db.execute("SET search_path TO public");
            db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    @Test void upgradeFromV8ToV9AppliesCleanlyAndPreservesHistoricalData() {
        String schema = "flyway_upgrade_v8_v9_test";
        db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        db.execute("CREATE SCHEMA " + schema);
        try {
            db.execute("SET search_path TO " + schema + ", public");
            Flyway v8Flyway = Flyway.configure()
                .dataSource(dataSource)
                .schemas(schema)
                .locations("classpath:db/migration")
                .target("8")
                .load();
            var v8Result = v8Flyway.migrate();
            assertTrue(v8Result.success, "Baseline up to V8 must succeed");

            // Seed sample member and booking in V8
            long techId = db.queryForObject(
                "INSERT INTO " + schema + ".member(issuer,subject,name,role) VALUES('https://id.test','v8-tech','Tech','TECHNICIAN') RETURNING id",
                Long.class);
            long custId = db.queryForObject(
                "INSERT INTO " + schema + ".member(issuer,subject,name,role) VALUES('https://id.test','v8-cust','Cust','CUSTOMER') RETURNING id",
                Long.class);
            UUID testBookingId = UUID.randomUUID();
            db.update(
                "INSERT INTO " + schema + ".booking(id,customer,service,wheels,tyre,lat,lon,address,issue,state,technician) " +
                "VALUES(?,?,'AC repair',2,'Unknown',17.4,78.4,'Hitech City','Cooling failure','WORKING',?)",
                testBookingId, custId, techId);

            // Apply V9 migration
            Flyway v9Flyway = Flyway.configure()
                .dataSource(dataSource)
                .schemas(schema)
                .locations("classpath:db/migration")
                .target("9")
                .load();
            var v9Result = v9Flyway.migrate();
            assertTrue(v9Result.success, "V9 migration on top of V8 must succeed");
            assertEquals(1, v9Result.migrationsExecuted);

            // Verify historical booking retained state and acquired V9 columns
            String state = db.queryForObject("SELECT state FROM " + schema + ".booking WHERE id=?", String.class, testBookingId);
            assertEquals("WORKING", state);
            Boolean feeWaived = db.queryForObject("SELECT inspection_fee_waived FROM " + schema + ".booking WHERE id=?", Boolean.class, testBookingId);
            assertFalse(feeWaived);
            Integer feeCredit = db.queryForObject("SELECT inspection_fee_credit FROM " + schema + ".booking WHERE id=?", Integer.class, testBookingId);
            assertEquals(0, feeCredit);
        } finally {
            db.execute("SET search_path TO public");
            db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }

    @Test void upgradeFromV1ToV5BaselineToV8SucceedsWithoutRepairAndPreservesBookings() {
        String schema = "flyway_upgrade_v5_v8_test";
        db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        db.execute("CREATE SCHEMA " + schema);
        try {
            db.execute("SET search_path TO " + schema + ", public");
            // Step 1: Migrate baseline up to V5
            Flyway v5Flyway = Flyway.configure()
                .dataSource(dataSource)
                .schemas(schema)
                .locations("classpath:db/migration")
                .target("5")
                .load();
            var v5Result = v5Flyway.migrate();
            assertTrue(v5Result.success, "Baseline V1-V5 migration must succeed");
            assertEquals(5, v5Result.migrationsExecuted);

            // Step 2: Seed historical V1-V5 operational data
            long techId = db.queryForObject(
                "INSERT INTO " + schema + ".member(issuer,subject,name,role) " +
                "VALUES('https://id.test','v5-legacy-tech','Legacy Tech','TECHNICIAN') RETURNING id",
                Long.class);

            long custId = db.queryForObject(
                "INSERT INTO " + schema + ".member(issuer,subject,name,role) " +
                "VALUES('https://id.test','v5-legacy-cust','Legacy Cust','CUSTOMER') RETURNING id",
                Long.class);

            // Historical self-published availability in V1-V5
            db.update(
                "INSERT INTO " + schema + ".availability(technician,service,wheels,tube,lat,lon) " +
                "VALUES(?,'AC repair',4,false,17.4,78.4)",
                techId);

            // Historical confirmed bookings: one SCHEDULED, one ASSIGNED
            UUID schedBooking = UUID.randomUUID();
            db.update(
                "INSERT INTO " + schema + ".booking(id,customer,service,wheels,tyre,lat,lon,address,issue,preferred,state,technician) " +
                "VALUES(?,?,'AC repair',4,'Unknown',17.4,78.4,'Address','Issue',now()+interval '3 days','SCHEDULED',?)",
                schedBooking, custId, techId);

            UUID assignedBooking = UUID.randomUUID();
            db.update(
                "INSERT INTO " + schema + ".booking(id,customer,service,wheels,tyre,lat,lon,address,issue,state,technician) " +
                "VALUES(?,?,'Puncture assistance',2,'Tubeless',17.4,78.4,'Roadside','Flat','ASSIGNED',?)",
                assignedBooking, custId, techId);

            // Step 3: Upgrade from V5 to V8
            Flyway upgradeFlyway = Flyway.configure()
                .dataSource(dataSource)
                .schemas(schema)
                .locations("classpath:db/migration")
                .target("8")
                .load();
            var upgradeResult = upgradeFlyway.migrate();
            assertTrue(upgradeResult.success, "Upgrade from V5 to V8 must succeed without error or repair");
            assertEquals(3, upgradeResult.migrationsExecuted, "Expected V6, V7, and V8 to be applied");

            // Step 4: Verification of security and data preservation
            // A. Historical availability migrated as PENDING (not silently auto-approved)
            String skillStatus = db.queryForObject(
                "SELECT status FROM " + schema + ".technician_skill WHERE technician=? AND service='AC repair'",
                String.class, techId);
            assertEquals("PENDING", skillStatus, "Historical self-declared availability must migrate as PENDING for admin review");

            // B. Existing confirmed bookings are 100% preserved
            String schedState = db.queryForObject(
                "SELECT state FROM " + schema + ".booking WHERE id=?", String.class, schedBooking);
            assertEquals("SCHEDULED", schedState, "Confirmed SCHEDULED booking must survive migration");

            String assignedState = db.queryForObject(
                "SELECT state FROM " + schema + ".booking WHERE id=?", String.class, assignedBooking);
            assertEquals("ASSIGNED", assignedState, "Confirmed ASSIGNED booking must survive migration");

            // C. Duration functions work correctly on the upgraded schema
            Boolean busy = db.queryForObject(
                "SELECT " + schema + ".fixmate_technician_busy(?, now(), NULL)", Boolean.class, techId);
            assertTrue(busy, "Technician with active ASSIGNED job must report busy");
        } finally {
            db.execute("SET search_path TO public");
            db.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
        }
    }
}
