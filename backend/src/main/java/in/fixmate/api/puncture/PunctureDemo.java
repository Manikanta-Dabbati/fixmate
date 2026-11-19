package in.fixmate.api.puncture;

import java.util.*;
import in.fixmate.api.puncture.PunctureMatching.Tech;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("demo")
@RequestMapping("/api/v1/demo/punctures")
@Transactional
public class PunctureDemo {
    record Request(UUID id, int wheels, String tyre, Double lat, Double lon) {}
    record Reply(int tech, String action) {}
    record Status(UUID id, String state, Integer tech, String name, Integer minutes) {}
    private static final List<Tech> TEAM = List.of(
        new Tech(1, "Demo technician A", 17.4375, 78.4483, 3, false, 4.7),
        new Tech(2, "Demo technician B", 17.4140, 78.4480, 4, true, 4.8),
        new Tech(3, "Demo technician C", 17.4435, 78.3772, 4, true, 4.6));
    private final JdbcTemplate db;
    public PunctureDemo(JdbcTemplate db) { this.db = db; }

    // Serialize changes to this small, shared demo fleet across API instances.
    private void lockFleet() {
        db.execute("SELECT pg_advisory_xact_lock(736219)");
        db.update("UPDATE puncture_demo_job SET state='SEARCHING', tech=NULL WHERE state='OFFERED' AND expires <= now()");
    }

    @PostMapping
    public Status request(@RequestBody Request r) {
        if (r.id == null || r.wheels < 2 || r.wheels > 4 || r.tyre == null ||
            !Set.of("TUBE","TUBELESS","UNKNOWN").contains(r.tyre) || r.lat == null || r.lon == null ||
            !Double.isFinite(r.lat) || !Double.isFinite(r.lon) || Math.abs(r.lat)>90 || Math.abs(r.lon)>180)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        lockFleet();
        db.update("INSERT INTO puncture_demo_job(id,wheels,tyre,lat,lon,state) VALUES(?,?,?,?,?,'SEARCHING') ON CONFLICT(id) DO NOTHING",
            r.id,r.wheels,r.tyre,r.lat,r.lon);
        return dispatch(r.id);
    }

    @GetMapping("/{id}")
    public Status status(@PathVariable UUID id) { lockFleet(); return dispatch(id); }

    @PostMapping("/{id}/reply")
    public Status reply(@PathVariable UUID id, @RequestBody Reply r) {
        lockFleet();
        String next = switch (Objects.toString(r.action,"")) {
            case "accept" -> "ACCEPTED";
            case "decline" -> "SEARCHING";
            case "complete" -> "COMPLETED";
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        };
        String expected = next.equals("COMPLETED") ? "ACCEPTED" : "OFFERED";
        int changed = db.update("UPDATE puncture_demo_job SET state=?, expires=NULL WHERE id=? AND state=? AND tech=?",
            next,id,expected,r.tech);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.CONFLICT);
        return dispatch(id);
    }


    private Status dispatch(UUID id) {
        var rows = db.queryForList("SELECT * FROM puncture_demo_job WHERE id=?",id);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var row = rows.get(0);
        String state = (String) row.get("state");
        Integer techId = (Integer) row.get("tech");
        double lat = (double) row.get("lat"), lon = (double) row.get("lon");
        if (state.equals("SEARCHING")) {
            var busy = db.queryForList("SELECT tech FROM puncture_demo_job WHERE state IN ('OFFERED','ACCEPTED') UNION SELECT unnest(attempted) FROM puncture_demo_job WHERE id=?",Integer.class,id);
            Tech best = PunctureMatching.nearest(TEAM, busy, (int) row.get("wheels"), (String) row.get("tyre"), lat, lon);
            techId = best == null ? null : best.id();
            state = best == null ? "UNAVAILABLE" : "OFFERED";
            db.update("UPDATE puncture_demo_job SET state=?, tech=?, attempted=CASE WHEN ?::int IS NULL THEN attempted ELSE array_append(attempted,?::int) END, expires=now()+interval '60 seconds' WHERE id=?",
                state,techId,techId,techId,id);
        }
        for (Tech t : TEAM) if (Objects.equals(t.id(),techId))
            return new Status(id,state,techId,t.name(),Math.max(1,(int)Math.ceil(PunctureMatching.km(t,lat,lon)*3)));
        return new Status(id,state,null,null,null);
    }
}
