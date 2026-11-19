package in.fixmate.api.operations;

import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Profile("production") @EnableScheduling
class Dispatch {
    final JdbcTemplate db;
    Dispatch(JdbcTemplate db) { this.db=db; }
    void lock() { db.execute("SELECT pg_advisory_xact_lock(736220)"); }
    void event(UUID id,String state,Long actor) {
        db.update("INSERT INTO booking_event(booking,state,actor) VALUES(?,?,?)",id,state,actor);
    }
    void offer(UUID id) {
        var candidates=db.queryForList("""
            SELECT a.technician FROM availability a JOIN booking b ON b.id=?
            WHERE a.service=b.service AND a.wheels>=b.wheels AND (a.tube OR b.tyre='Tubeless')
            AND a.updated_at > now()-interval '30 minutes'
            AND NOT(a.technician=ANY(b.attempted))
            AND NOT EXISTS(SELECT 1 FROM booking v WHERE v.technician=a.technician AND v.state='SCHEDULED'
              AND v.preferred BETWEEN now()-interval '1 hour' AND now()+interval '1 hour')
            AND NOT EXISTS(SELECT 1 FROM booking j WHERE j.technician=a.technician
              AND j.state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING'))
            AND 111*sqrt(power(a.lat-b.lat,2)+power((a.lon-b.lon)*cos(radians(b.lat)),2))<=15
            ORDER BY power(a.lat-b.lat,2)+power((a.lon-b.lon)*cos(radians(b.lat)),2),
            (SELECT avg(rating) FROM booking WHERE technician=a.technician) DESC NULLS LAST,a.technician LIMIT 1
            """,Long.class,id);
        if(candidates.isEmpty()) {
            db.update("UPDATE booking SET state='UNAVAILABLE',technician=NULL,expires=NULL WHERE id=?",id);
            event(id,"UNAVAILABLE",null);
        } else {
            long tech=candidates.get(0);
            db.update("UPDATE booking SET state='OFFERED',technician=?,attempted=array_append(attempted,?::bigint),expires=clock_timestamp()+interval '60 seconds' WHERE id=?",tech,tech,id);
            event(id,"OFFERED",null);
        }
    }
    @Scheduled(fixedDelay=5000) @Transactional
    public void expire() {
        lock();
        for(UUID id:db.queryForList("SELECT id FROM booking WHERE state='OFFERED' AND expires<=clock_timestamp() ORDER BY expires LIMIT 100",UUID.class)) offer(id);
    }
}
