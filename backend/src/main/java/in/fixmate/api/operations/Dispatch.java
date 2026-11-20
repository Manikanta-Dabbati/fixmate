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

    @Autowired
    Dispatch(JdbcTemplate db,
             @Value("${fixmate.dispatch.urgent-offer-timeout:120s}") Duration urgentOfferTimeout,
             @Value("${fixmate.dispatch.scheduled-offer-timeout:300s}") Duration scheduledOfferTimeout) {
        this.db = db;
        this.urgentOfferTimeout = urgentOfferTimeout != null ? urgentOfferTimeout : URGENT_OFFER_TIMEOUT;
        this.scheduledOfferTimeout = scheduledOfferTimeout != null ? scheduledOfferTimeout : SCHEDULED_OFFER_TIMEOUT;
    }

    Dispatch(JdbcTemplate db) {
        this(db, URGENT_OFFER_TIMEOUT, SCHEDULED_OFFER_TIMEOUT);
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

    void offer(UUID id) {
        var bookingRows = db.queryForList("SELECT service, preferred FROM booking WHERE id=?", id);
        if (bookingRows.isEmpty()) return;
        boolean isScheduled = bookingRows.get(0).get("preferred") != null;
        if (isScheduled) {
            db.update("UPDATE booking SET state='UNAVAILABLE',technician=NULL,expires=NULL WHERE id=?", id);
            event(id, "UNAVAILABLE", null);
            return;
        }

        int timeoutSecs = (int)getUrgentOfferTimeout().toSeconds();

        // Progressive search radius: initial 15 km, expanding up to 25 km
        var candidates = findCandidates(id, 15.0);
        if (candidates.isEmpty()) {
            candidates = findCandidates(id, 25.0);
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
            db.update("UPDATE visit_slot SET booking=NULL WHERE booking=?", id);
            offer(id);
        }
    }
}
