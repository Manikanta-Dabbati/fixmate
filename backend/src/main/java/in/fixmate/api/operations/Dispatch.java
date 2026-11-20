package in.fixmate.api.operations;

import java.time.Duration;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Profile("production") @EnableScheduling
class Dispatch {
    static final Duration URGENT_OFFER_TIMEOUT = Duration.ofSeconds(120);
    static final Duration SCHEDULED_OFFER_TIMEOUT = Duration.ofSeconds(300);

    final JdbcTemplate db;
    final Duration urgentOfferTimeout;
    final Duration scheduledOfferTimeout;
    final double initialRadiusKm;
    final double maxRadiusKm;

    @Autowired
    Dispatch(JdbcTemplate db,
             @Value("${fixmate.dispatch.urgent-offer-timeout:120s}") Duration urgentOfferTimeout,
             @Value("${fixmate.dispatch.scheduled-offer-timeout:300s}") Duration scheduledOfferTimeout,
             @Value("${fixmate.dispatch.radius.initial-km:15.0}") double initialRadiusKm,
             @Value("${fixmate.dispatch.radius.max-km:25.0}") double maxRadiusKm) {
        this.db = db;
        this.urgentOfferTimeout = urgentOfferTimeout != null ? urgentOfferTimeout : URGENT_OFFER_TIMEOUT;
        this.scheduledOfferTimeout = scheduledOfferTimeout != null ? scheduledOfferTimeout : SCHEDULED_OFFER_TIMEOUT;
        this.initialRadiusKm = initialRadiusKm > 0 ? initialRadiusKm : 15.0;
        this.maxRadiusKm = maxRadiusKm > 0 ? maxRadiusKm : 25.0;
    }

    Dispatch(JdbcTemplate db) {
        this(db, URGENT_OFFER_TIMEOUT, SCHEDULED_OFFER_TIMEOUT, 15.0, 25.0);
    }

    public Duration getUrgentOfferTimeout() {
        return urgentOfferTimeout;
    }

    public Duration getScheduledOfferTimeout() {
        return scheduledOfferTimeout;
    }

    void lock() { db.execute("SELECT pg_advisory_xact_lock(736220)"); }
    void event(UUID id,String state,Long actor) {
        db.update("INSERT INTO booking_event(booking,state,actor) VALUES(?,?,?)",id,state,actor);
    }

    private java.util.List<Long> findCandidates(UUID id, double maxRadiusKm) {
        return db.queryForList("""
            SELECT a.technician FROM availability a
            JOIN booking b ON b.id=?
            JOIN technician_skill s ON s.technician=a.technician AND s.service=b.service AND s.status='APPROVED'
            WHERE s.wheels>=b.wheels
            AND (b.service <> 'Puncture assistance' OR s.tube OR b.tyre='Tubeless')
            AND a.updated_at > now()-interval '30 minutes'
            AND NOT(a.technician=ANY(b.attempted))
            AND NOT fixmate_technician_busy(a.technician,now(),b.id)
            AND 111*sqrt(power(a.lat-b.lat,2)+power((a.lon-b.lon)*cos(radians(b.lat)),2))<=?
            ORDER BY power(a.lat-b.lat,2)+power((a.lon-b.lon)*cos(radians(b.lat)),2),
            (SELECT avg(rating) FROM booking WHERE technician=a.technician) DESC NULLS LAST,a.technician LIMIT 1
            """, Long.class, id, maxRadiusKm);
    }

    record ScheduledCandidate(long technician, UUID slotId) {}

    private ScheduledCandidate findScheduledCandidate(UUID bookingId, double maxRadius) {
        var rows = db.queryForList("""
            SELECT m.id AS technician, s.id AS slot_id
            FROM member m
            JOIN booking b ON b.id = ?
            JOIN technician_skill ts ON ts.technician = m.id AND ts.service = b.service AND ts.status = 'APPROVED'
            LEFT JOIN visit_slot s ON s.technician = m.id AND s.service = b.service AND s.starts = b.preferred AND s.booking IS NULL
            WHERE m.role = 'TECHNICIAN'
            AND ts.wheels >= b.wheels
            AND NOT (m.id = ANY(b.attempted))
            AND NOT fixmate_technician_busy(m.id, b.preferred, b.id)
            AND 111*sqrt(power(COALESCE(s.lat, b.lat)-b.lat, 2) + power((COALESCE(s.lon, b.lon)-b.lon)*cos(radians(b.lat)), 2)) <= ?
            ORDER BY (s.id IS NOT NULL) DESC,
                     power(COALESCE(s.lat, b.lat)-b.lat, 2) + power((COALESCE(s.lon, b.lon)-b.lon)*cos(radians(b.lat)), 2),
                     (SELECT avg(rating) FROM booking WHERE technician = m.id) DESC NULLS LAST,
                     m.id LIMIT 1
            """, bookingId, maxRadius);
        if (rows.isEmpty()) return null;
        var r = rows.get(0);
        long tech = ((Number)r.get("technician")).longValue();
        UUID slot = (UUID)r.get("slot_id");
        return new ScheduledCandidate(tech, slot);
    }

    void offer(UUID id) {
        var bookingRows = db.queryForList("SELECT service, preferred, wheels, lat, lon FROM booking WHERE id=?", id);
        if (bookingRows.isEmpty()) return;
        var bRow = bookingRows.get(0);
        boolean isScheduled = bRow.get("preferred") != null;

        if (isScheduled) {
            // Clean up any provisional hold for this booking from the previous candidate
            db.update("DELETE FROM visit_slot WHERE booking=? AND provisional=true", id);
            db.update("UPDATE visit_slot SET booking=NULL WHERE booking=?", id);

            int timeoutSecs = (int)getScheduledOfferTimeout().toSeconds();
            var candidate = findScheduledCandidate(id, initialRadiusKm);
            if (candidate == null) {
                candidate = findScheduledCandidate(id, maxRadiusKm);
            }

            if (candidate == null) {
                db.update("UPDATE booking SET state='UNAVAILABLE',technician=NULL,expires=NULL WHERE id=?", id);
                event(id, "UNAVAILABLE", null);
            } else {
                long tech = candidate.technician();
                UUID slotId = candidate.slotId();
                if (slotId != null) {
                    db.update("UPDATE visit_slot SET booking=? WHERE id=?", id, slotId);
                } else {
                    db.update("""
                        INSERT INTO visit_slot(id,technician,service,starts,wheels,lat,lon,booking,provisional)
                        VALUES(?,?,?,?,?,?,?,?,true)
                        """, UUID.randomUUID(), tech, bRow.get("service"), bRow.get("preferred"),
                        bRow.get("wheels"), bRow.get("lat"), bRow.get("lon"), id);
                }
                db.update("""
                    UPDATE booking SET state='OFFERED',technician=?,attempted=array_append(attempted,?::bigint),
                           expires=clock_timestamp()+make_interval(secs => ?) WHERE id=?
                    """, tech, tech, timeoutSecs, id);
                event(id, "OFFERED", null);
            }
            return;
        }

        int timeoutSecs = (int)getUrgentOfferTimeout().toSeconds();

        // Progressive search radius: initial configurable estimate, expanding up to max operational boundary
        var candidates = findCandidates(id, initialRadiusKm);
        if (candidates.isEmpty()) {
            candidates = findCandidates(id, maxRadiusKm);
        }

        if (candidates.isEmpty()) {
            db.update("UPDATE booking SET state='UNAVAILABLE',technician=NULL,expires=NULL WHERE id=?", id);
            event(id, "UNAVAILABLE", null);
        } else {
            long tech = candidates.get(0);
            db.update("UPDATE booking SET state='OFFERED',technician=?,attempted=array_append(attempted,?::bigint),expires=clock_timestamp()+make_interval(secs => ?) WHERE id=?", tech, tech, timeoutSecs, id);
            event(id, "OFFERED", null);
        }
    }
    @Scheduled(fixedDelay=5000) @Transactional
    public void expire() {
        lock();
        for(UUID id:db.queryForList("SELECT id FROM booking WHERE state='OFFERED' AND expires<=clock_timestamp() ORDER BY expires LIMIT 100",UUID.class)) {
            db.update("DELETE FROM visit_slot WHERE booking=? AND provisional=true", id);
            db.update("UPDATE visit_slot SET booking=NULL WHERE booking=?", id);
            offer(id);
        }
    }

    @Scheduled(fixedDelay=30000) @Transactional
    public void detectDelays() {
        lock();
        var delayedIds = db.queryForList("""
            SELECT id FROM booking
            WHERE delay_alerted = false
              AND (
                -- Scheduled appointment past appointment time without departure
                (state = 'SCHEDULED' AND preferred IS NOT NULL
                 AND preferred < clock_timestamp() - make_interval(mins => (
                     SELECT COALESCE((SELECT config_value::int FROM fixmate_operation_config WHERE config_key='delay_departure_minutes'), 30)
                 )))
                -- Immediate assignment without departure for > threshold
                OR (state = 'ASSIGNED' AND preferred IS NULL
                    AND created_at < clock_timestamp() - make_interval(mins => (
                     SELECT COALESCE((SELECT config_value::int FROM fixmate_operation_config WHERE config_key='delay_departure_minutes'), 30)
                 )))
                -- Enroute journey taking longer than arrival threshold
                OR (state = 'ENROUTE' AND departed_at IS NOT NULL
                    AND departed_at < clock_timestamp() - make_interval(mins => (
                     SELECT COALESCE((SELECT config_value::int FROM fixmate_operation_config WHERE config_key='delay_arrival_minutes'), 45)
                 )))
              )
            ORDER BY created_at LIMIT 100
            """, UUID.class);

        for (UUID id : delayedIds) {
            db.update("UPDATE booking SET delay_alerted = true WHERE id = ?", id);
            event(id, "DELAY_DETECTED", null);
        }
    }
}
