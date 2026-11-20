package in.fixmate.api.operations;

import java.time.OffsetDateTime;
import java.util.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @Profile("production") @RequestMapping("/api/v1/work/slots")
class Slots {
    static final String ELIGIBLE_OPENING = """
        booking IS NULL AND service=? AND wheels>=? AND starts>now()
        AND EXISTS(SELECT 1 FROM technician_skill ts WHERE ts.technician=visit_slot.technician AND ts.service=visit_slot.service AND ts.status='APPROVED' AND ts.wheels>=visit_slot.wheels)
        AND 111*sqrt(power(lat-?,2)+power((lon-?)*cos(radians(lat)),2))<=15
        AND NOT fixmate_technician_busy(technician,starts,NULL::uuid)
        """;
    record Slot(@NotBlank String service,@Future @NotNull OffsetDateTime starts,@Min(2) @Max(4) int wheels,
        @NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,@NotNull @DecimalMin("-180") @DecimalMax("180") Double lon){}
    private final JdbcTemplate db; private final Dispatch dispatch; private final Members members;
    Slots(JdbcTemplate db, Dispatch dispatch,Members members){this.db=db;this.dispatch=dispatch;this.members=members;}
    @PostMapping @Transactional
    public void publish(@AuthenticationPrincipal OidcUser auth,@Valid @RequestBody Slot s){
        var u=members.current(auth);
        if(!u.role().equals("TECHNICIAN"))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if(!WorkApi.SERVICES.contains(s.service)||s.service.equals("Puncture assistance"))throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        boolean qualified = Boolean.TRUE.equals(db.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM technician_skill WHERE technician=? AND service=? AND status='APPROVED')
            """, Boolean.class, u.id(), s.service));
        if(!qualified) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        dispatch.lock();
        int added=db.update("""
            INSERT INTO visit_slot(id,technician,service,starts,wheels,lat,lon)
            SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM visit_slot WHERE technician=?
                AND starts>?::timestamptz-interval '1 hour' AND starts<?::timestamptz+interval '1 hour')
            """,UUID.randomUUID(),u.id(),s.service,s.starts,s.wheels,s.lat,s.lon,u.id(),s.starts,s.starts);
        if(added==0)throw new ResponseStatusException(HttpStatus.CONFLICT);
    }
    @GetMapping
    public List<Map<String,Object>> list(@RequestParam String service,@RequestParam int wheels,@RequestParam double lat,@RequestParam double lon){
        return db.queryForList("SELECT id,starts FROM visit_slot WHERE " + ELIGIBLE_OPENING + """
            ORDER BY starts,
            power(lat-?,2)+power((lon-?)*cos(radians(lat)),2) LIMIT 50
            """,service,wheels,lat,lon,lat,lon);
    }
    void reserve(UUID slot,UUID booking,String service,int wheels,double lat,double lon){
        var rows=db.queryForList("UPDATE visit_slot SET booking=? WHERE id=? AND " + ELIGIBLE_OPENING
            + " RETURNING technician,starts",booking,slot,service,wheels,lat,lon);
        if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.CONFLICT);
        var row=rows.get(0);
        db.update("UPDATE booking SET state='OFFERED',technician=?,attempted=array_append(attempted,?::bigint),preferred=?,expires=clock_timestamp()+make_interval(secs => ?) WHERE id=?",
            row.get("technician"),row.get("technician"),row.get("starts"),(int)dispatch.getScheduledOfferTimeout().toSeconds(),booking);
        dispatch.event(booking,"OFFERED",null);
    }
}
