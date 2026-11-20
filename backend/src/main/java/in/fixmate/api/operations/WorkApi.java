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
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @Profile("production") @RequestMapping("/api/v1/work")
public class WorkApi {
    static final List<String> SERVICES=List.of("Puncture assistance","Vehicle repair","AC repair","TV repair","Washing machine repair");
    record Request(@NotNull UUID id,@NotBlank String service,@Min(2) @Max(4) int wheels,@NotBlank String tyre,
        @NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,@NotNull @DecimalMin("-180") @DecimalMax("180") Double lon,
        @NotBlank @Size(max=200) String address,@NotBlank @Size(max=1200) String issue,@Future OffsetDateTime preferred, UUID slot,
        Boolean dispatch, String mode) {}
    record Shift(@NotBlank String service,@Min(2) @Max(4) int wheels,boolean tube,
        @NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,@NotNull @DecimalMin("-180") @DecimalMax("180") Double lon) {}
    record Action(@NotBlank String action,Long technician,@Min(1) @Max(1000000) Integer amount,@Size(max=500) String note) {}
    record SkillRequest(@NotBlank String service,@Min(2) @Max(4) int wheels,boolean tube) {}
    record SkillReview(@NotBlank String action,@Size(max=500) String note) {}
    record LocationUpdate(@NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,@NotNull @DecimalMin("-180") @DecimalMax("180") Double lon) {}
    private final Slots slots; private final Members members;
    private final Dispatch dispatch;
    private final JdbcTemplate db;
    WorkApi(Members members, Dispatch dispatch,JdbcTemplate db,Slots slots){this.slots=slots;this.members=members;this.dispatch=dispatch;this.db=db;}
    private static void require(boolean ok,HttpStatus status){if(!ok) throw new ResponseStatusException(status);}
    private static void role(Members.User user,String role){require(user.role().equals(role),HttpStatus.FORBIDDEN);}
    private static final String COLUMNS="b.id,b.service,b.wheels,b.tyre,b.address,b.lat,b.lon,b.issue,b.preferred,b.state,b.technician,b.price,b.tube_price,b.quote,b.quote_note,b.rating,b.paid,EXISTS(SELECT 1 FROM booking_photo p WHERE p.booking=b.id) AS has_photo,b.created_at,t.name AS technician_name";

    @GetMapping("/dashboard")
    public Map<String,Object> dashboard(@AuthenticationPrincipal OidcUser auth,CsrfToken csrf){
        var u=members.current(auth);
        String filter=switch(u.role()){case "ADMIN" -> "true"; case "TECHNICIAN" -> "b.technician=?"; default -> "b.customer=?";};
        var jobs=db.queryForList("SELECT "+COLUMNS+" FROM booking b LEFT JOIN member t ON t.id=b.technician WHERE "+filter+" ORDER BY b.created_at DESC LIMIT 100",
            u.role().equals("ADMIN")?new Object[0]:new Object[]{u.id()});
        var staff=u.role().equals("ADMIN")?db.queryForList("SELECT id,name,role,subject FROM member ORDER BY id DESC LIMIT 500"):List.of();
        var skills=u.role().equals("TECHNICIAN")
            ?db.queryForList("SELECT id,service,wheels,tube,status FROM technician_skill WHERE technician=? ORDER BY id", u.id())
            :List.of();
        int escalationsCount = u.role().equals("ADMIN")
            ? db.queryForObject("SELECT count(*) FROM booking WHERE state='UNAVAILABLE' OR array_length(attempted, 1) >= 2", Integer.class)
            : 0;
        var pendingSkills = u.role().equals("ADMIN")
            ? db.queryForList("""
                SELECT s.id, s.service, s.wheels, s.tube, s.status, m.name AS technician_name, m.id AS technician_id
                FROM technician_skill s
                JOIN member m ON m.id = s.technician
                WHERE s.status = 'PENDING'
                ORDER BY s.created_at
                """)
            : List.of();
        return Map.of("user",u,"jobs",jobs,"members",staff,"csrf",csrf.getToken(),"services",SERVICES,"skills",skills,
            "online",!db.queryForList("SELECT 1 FROM availability WHERE technician=? AND updated_at>now()-interval '30 minutes'",u.id()).isEmpty(),
            "escalationsCount", escalationsCount,
            "pendingSkills", pendingSkills);
    }

    @GetMapping("/skills")
    public List<Map<String,Object>> mySkills(@AuthenticationPrincipal OidcUser auth){
        var u=members.current(auth);
        return db.queryForList("""
            SELECT s.id, s.service, s.wheels, s.tube, s.status, s.approved_at, s.created_at, s.updated_at,
                   a.name AS approved_by_name
            FROM technician_skill s
            LEFT JOIN member a ON a.id = s.approved_by
            WHERE s.technician = ?
            ORDER BY s.created_at
            """, u.id());
    }

    @PostMapping("/skills") @Transactional
    public Map<String,Object> requestSkill(@AuthenticationPrincipal OidcUser auth, @Valid @RequestBody SkillRequest req){
        var u=members.current(auth); role(u,"TECHNICIAN"); require(SERVICES.contains(req.service()),HttpStatus.BAD_REQUEST);
        dispatch.lock();
        var existing=db.queryForList("SELECT id, status FROM technician_skill WHERE technician=? AND service=?", u.id(), req.service());
        long skillId;
        if(existing.isEmpty()){
            skillId=db.queryForObject("""
                INSERT INTO technician_skill(technician,service,wheels,tube,status)
                VALUES(?,?,?,?,'PENDING')
                RETURNING id
                """, Long.class, u.id(), req.service(), req.wheels(), req.tube());
        } else {
            String currentStatus=(String)existing.get(0).get("status");
            skillId=((Number)existing.get(0).get("id")).longValue();
            if("APPROVED".equals(currentStatus)||"PENDING".equals(currentStatus)){
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Skill already " + currentStatus.toLowerCase());
            }
            db.update("""
                UPDATE technician_skill SET status='PENDING', wheels=?, tube=?, updated_at=now()
                WHERE id=?
                """, req.wheels(), req.tube(), skillId);
        }
        db.update("INSERT INTO technician_skill_event(skill,technician,action,actor) VALUES(?,?,?,?)",
            skillId, u.id(), "REQUESTED", u.id());
        return Map.of("id", skillId, "status", "PENDING");
    }

    @GetMapping("/admin/skills")
    public List<Map<String,Object>> listSkills(@AuthenticationPrincipal OidcUser auth, @RequestParam(required=false) String status){
        role(members.current(auth),"ADMIN");
        boolean hasStatus = status != null && !status.isBlank();
        String filter = hasStatus ? " WHERE s.status = ?" : "";
        Object[] params = hasStatus ? new Object[]{status.toUpperCase()} : new Object[0];
        return db.queryForList("""
            SELECT s.id, s.technician, t.name AS technician_name, t.subject AS technician_subject,
                   s.service, s.wheels, s.tube, s.status, s.approved_by, a.name AS approved_by_name,
                   s.approved_at, s.created_at, s.updated_at
            FROM technician_skill s
            JOIN member t ON t.id = s.technician
            LEFT JOIN member a ON a.id = s.approved_by
            """ + filter + " ORDER BY s.updated_at DESC", params);
    }

    @PostMapping("/admin/skills/{id}/review") @Transactional
    public void reviewSkill(@AuthenticationPrincipal OidcUser auth, @PathVariable long id, @Valid @RequestBody SkillReview review){
        var admin=members.current(auth); role(admin,"ADMIN"); dispatch.lock();
        var rows=db.queryForList("SELECT * FROM technician_skill WHERE id=? FOR UPDATE", id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        var skill=rows.get(0);
        long techId=((Number)skill.get("technician")).longValue();
        String currentStatus=(String)skill.get("status");
        String action=review.action().toLowerCase();
        switch(action){
            case "approve" -> {
                require("PENDING".equals(currentStatus)||"REJECTED".equals(currentStatus), HttpStatus.CONFLICT);
                db.update("UPDATE technician_skill SET status='APPROVED', approved_by=?, approved_at=now(), updated_at=now() WHERE id=?",
                    admin.id(), id);
            }
            case "reject" -> {
                require("PENDING".equals(currentStatus), HttpStatus.CONFLICT);
                db.update("UPDATE technician_skill SET status='REJECTED', approved_by=?, approved_at=now(), updated_at=now() WHERE id=?",
                    admin.id(), id);
            }
            case "suspend" -> {
                require("APPROVED".equals(currentStatus), HttpStatus.CONFLICT);
                db.update("UPDATE technician_skill SET status='SUSPENDED', updated_at=now() WHERE id=?", id);
            }
            case "reinstate" -> {
                require("SUSPENDED".equals(currentStatus), HttpStatus.CONFLICT);
                db.update("UPDATE technician_skill SET status='APPROVED', approved_by=?, approved_at=now(), updated_at=now() WHERE id=?",
                    admin.id(), id);
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid review action: " + review.action());
        }
        db.update("INSERT INTO technician_skill_event(skill,technician,action,actor) VALUES(?,?,?,?)",
            id, techId, action.toUpperCase(), admin.id());
    }

    @PostMapping("/technicians/{id}")
    public void promote(@AuthenticationPrincipal OidcUser auth,@PathVariable long id){
        role(members.current(auth),"ADMIN");
        require(db.update("UPDATE member SET role='TECHNICIAN' WHERE id=? AND role='CUSTOMER'",id)==1,HttpStatus.CONFLICT);
    }
    @DeleteMapping("/technicians/{id}") @Transactional
    public void removeTechnician(@AuthenticationPrincipal OidcUser auth,@PathVariable long id){
        role(members.current(auth),"ADMIN");
        dispatch.lock();
        int removed=db.update("""
            UPDATE member SET role='CUSTOMER' WHERE id=? AND role='TECHNICIAN'
            AND NOT EXISTS(SELECT 1 FROM booking WHERE technician=? AND
              state IN ('SCHEDULED','OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING'))
            """,id,id);
        require(removed==1,HttpStatus.CONFLICT);
        db.update("DELETE FROM availability WHERE technician=?",id);
        db.update("DELETE FROM visit_slot WHERE technician=? AND booking IS NULL",id);
        db.update("UPDATE technician_skill SET status='SUSPENDED', updated_at=now() WHERE technician=?",id);
    }

    @GetMapping("/admin/escalations")
    public List<Map<String,Object>> escalations(@AuthenticationPrincipal OidcUser auth){
        var u=members.current(auth); role(u,"ADMIN");
        return db.queryForList("""
            SELECT b.id, b.service, b.wheels, b.tyre, b.address, b.lat, b.lon, b.issue,
                   b.preferred, b.state, b.technician,
                   coalesce(array_length(b.attempted, 1), 0) AS attempted_count,
                   b.created_at, m.name AS customer_name
            FROM booking b
            JOIN member m ON m.id = b.customer
            WHERE b.state = 'UNAVAILABLE' OR array_length(b.attempted, 1) >= 2
            ORDER BY b.created_at DESC LIMIT 100
            """);
    }

    @PostMapping("/admin/bookings/{id}/redispatch") @Transactional
    public void redispatch(@AuthenticationPrincipal OidcUser auth, @PathVariable UUID id){
        var u=members.current(auth); role(u,"ADMIN");
        dispatch.lock();
        var rows = db.queryForList("SELECT state FROM booking WHERE id=? FOR UPDATE", id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        String state = (String)rows.get(0).get("state");
        require(List.of("UNAVAILABLE", "REQUESTED").contains(state), HttpStatus.CONFLICT);
        db.update("UPDATE booking SET state='REQUESTED', attempted='{}', technician=NULL, expires=NULL WHERE id=?", id);
        dispatch.event(id, "REDISPATCHED", u.id());
        dispatch.offer(id);
    }

    @PutMapping("/availability") @Transactional
    public void available(@AuthenticationPrincipal OidcUser auth,@Valid @RequestBody Shift s){
        var u=members.current(auth);role(u,"TECHNICIAN");require(SERVICES.contains(s.service),HttpStatus.BAD_REQUEST);
        boolean qualified = Boolean.TRUE.equals(db.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM technician_skill WHERE technician=? AND service=? AND status='APPROVED' AND wheels>=? AND (tube OR NOT ?))
            """, Boolean.class, u.id(), s.service, s.wheels, s.tube));
        require(qualified, HttpStatus.FORBIDDEN);
        db.update("""
            INSERT INTO availability(technician,service,wheels,tube,lat,lon) VALUES(?,?,?,?,?,?)
            ON CONFLICT(technician) DO UPDATE SET service=excluded.service,wheels=excluded.wheels,tube=excluded.tube,
            lat=excluded.lat,lon=excluded.lon,updated_at=now()
            """,u.id(),s.service,s.wheels,s.tube,s.lat,s.lon);
    }
    @GetMapping("/presence")
    public Map<String, Object> presence(@AuthenticationPrincipal OidcUser auth) {
        var u = members.current(auth); role(u, "TECHNICIAN");
        var rows = db.queryForList("""
            SELECT service, wheels, tube, lat, lon, updated_at,
                   (updated_at > now() - interval '30 minutes') AS fresh
            FROM availability WHERE technician=?
            """, u.id());
        if (rows.isEmpty()) return Map.of("online", false, "fresh", false);
        var row = rows.get(0);
        return Map.of(
            "online", true,
            "fresh", Boolean.TRUE.equals(row.get("fresh")),
            "service", row.get("service"),
            "wheels", row.get("wheels"),
            "tube", row.get("tube"),
            "lat", row.get("lat"),
            "lon", row.get("lon"),
            "updated_at", row.get("updated_at")
        );
    }

    @PostMapping("/presence/location") @Transactional
    public void updateLocation(@AuthenticationPrincipal OidcUser auth, @Valid @RequestBody LocationUpdate loc) {
        var u = members.current(auth); role(u, "TECHNICIAN");
        int updated = db.update("""
            UPDATE availability SET lat=?, lon=?, updated_at=now()
            WHERE technician=?
            """, loc.lat(), loc.lon(), u.id());
        require(updated == 1, HttpStatus.CONFLICT);
    }

    @DeleteMapping("/availability") @Transactional
    public void offline(@AuthenticationPrincipal OidcUser auth){
        var u = members.current(auth); role(u, "TECHNICIAN");
        dispatch.lock();
        db.update("DELETE FROM availability WHERE technician=?", u.id());
        var pendingOffers = db.queryForList("SELECT id FROM booking WHERE technician=? AND state='OFFERED'", UUID.class, u.id());
        for (UUID bookingId : pendingOffers) {
            dispatch.event(bookingId, "DECLINED", u.id());
            db.update("UPDATE visit_slot SET booking=NULL WHERE booking=?", bookingId);
            dispatch.offer(bookingId);
        }
    }

    @PostMapping("/bookings") @Transactional
    public UUID book(@AuthenticationPrincipal OidcUser auth,@RequestBody @Valid Request r){
        var u=members.current(auth);role(u,"CUSTOMER");dispatch.lock();
        require(SERVICES.contains(r.service)&&List.of("Tube-type","Tubeless","Unknown").contains(r.tyre),HttpStatus.BAD_REQUEST);
        boolean roadside=r.service.equals(SERVICES.get(0));
        require(!roadside||(r.preferred==null&&r.slot==null),HttpStatus.BAD_REQUEST);
        int price=50+r.wheels*50;
        int inserted=db.update("""
            INSERT INTO booking(id,customer,service,wheels,tyre,lat,lon,address,issue,preferred,state,price,tube_price)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING
            """,r.id,u.id(),r.service,r.wheels,r.tyre,r.lat,r.lon,r.address.strip(),r.issue.strip(),r.preferred,"REQUESTED",roadside?price:null,roadside?price+50:null);
        if(inserted==1){
            dispatch.event(r.id,"REQUESTED",u.id());
            if(r.slot!=null){
                slots.reserve(r.slot,r.id,r.service,r.wheels,r.lat,r.lon);
            } else if(roadside || Boolean.TRUE.equals(r.dispatch()) || "immediate".equalsIgnoreCase(r.mode()) || "book_now".equalsIgnoreCase(r.mode())) {
                dispatch.offer(r.id);
            }
        }
        else require(Boolean.TRUE.equals(db.queryForObject("SELECT customer=? FROM booking WHERE id=?",Boolean.class,u.id(),r.id)),HttpStatus.CONFLICT);
        return r.id;
    }

    record Visit(@Future @NotNull OffsetDateTime preferred) {}
    @PutMapping("/bookings/{id}/visit") @Transactional
    public void reschedule(@AuthenticationPrincipal OidcUser auth,@PathVariable UUID id,@RequestBody @Valid Visit visit){
        var u=members.current(auth);dispatch.lock();
        int changed=db.update("""
            UPDATE booking SET preferred=?,state='REQUESTED',technician=NULL
            WHERE id=? AND customer=? AND service<>'Puncture assistance' AND state IN ('REQUESTED','ASSIGNED','SCHEDULED')
            """,visit.preferred,id,u.id());
        require(changed==1,HttpStatus.CONFLICT);
        db.update("UPDATE visit_slot SET booking=NULL WHERE booking=?",id);dispatch.event(id,"RESCHEDULE_REQUESTED",u.id());
    }
    @PostMapping("/bookings/{id}") @Transactional
    public void action(@AuthenticationPrincipal OidcUser auth,@PathVariable UUID id,@RequestBody @Valid Action a){
        var u=members.current(auth);dispatch.lock();
        var rows=db.queryForList("SELECT * FROM booking WHERE id=? FOR UPDATE",id);
        require(!rows.isEmpty(),HttpStatus.NOT_FOUND);var b=rows.get(0);
        boolean owner=Objects.equals(b.get("customer"),u.id()), tech=Objects.equals(b.get("technician"),u.id())&&u.role().equals("TECHNICIAN");
        String state=(String)b.get("state");String next;
        switch(a.action){
            case "cancel" -> {
                require(owner&&List.of("REQUESTED","OFFERED","ASSIGNED","ARRIVED","QUOTED","SCHEDULED").contains(state),HttpStatus.CONFLICT);
                db.update("DELETE FROM visit_slot WHERE booking=? AND provisional=true", id);
                db.update("UPDATE visit_slot SET booking=NULL WHERE booking=?",id);
                next="CANCELLED";
            }
            case "assign" -> {role(u,"ADMIN");require(state.equals("REQUESTED")&&a.technician!=null,HttpStatus.CONFLICT);
                var preferred=db.queryForObject("SELECT preferred FROM booking WHERE id=?",OffsetDateTime.class,id);
                var at=preferred==null?OffsetDateTime.now():preferred;
                require(Boolean.TRUE.equals(db.queryForObject("""
                    SELECT EXISTS(SELECT 1 FROM availability WHERE technician=? AND service=? AND updated_at>now()-interval '30 minutes')
                    AND EXISTS(SELECT 1 FROM technician_skill WHERE technician=? AND service=? AND status='APPROVED' AND wheels>=?)
                    AND NOT fixmate_technician_busy(?,?,?)
                    """,Boolean.class,a.technician,b.get("service"),a.technician,b.get("service"),b.get("wheels"),a.technician,at,id)),HttpStatus.CONFLICT);
                if(preferred!=null&&preferred.isAfter(OffsetDateTime.now().plusMinutes(15))){
                    // A commitment more than a quarter of an hour away belongs on the technician's
                    // calendar, not in the immediate queue. Reserving a slot of its own keeps the
                    // scheduled conflict rules, cancellation and rescheduling working, and stops
                    // `one_active_job` holding the technician until the appointment arrives.
                    int reserved=db.update("UPDATE visit_slot SET booking=? WHERE technician=? AND starts=? AND "
                        + Slots.ELIGIBLE_OPENING + """
                        AND (service <> 'Vehicle repair' OR EXISTS (
                            SELECT 1 FROM availability a WHERE a.technician=visit_slot.technician
                            AND a.service=visit_slot.service AND a.updated_at>now()-interval '30 minutes'
                            AND a.wheels>=?))
                        """,id,a.technician,preferred,b.get("service"),b.get("wheels"),b.get("lat"),b.get("lon"),b.get("wheels"));
                    if(reserved==0)reserved=db.update("""
                        INSERT INTO visit_slot(id,technician,service,starts,wheels,lat,lon,booking)
                        SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM visit_slot s WHERE s.technician=?
                          AND s.starts>?::timestamptz-interval '1 hour' AND s.starts<?::timestamptz+interval '1 hour')
                        """,UUID.randomUUID(),a.technician,b.get("service"),preferred,b.get("wheels"),b.get("lat"),b.get("lon"),id,a.technician,preferred,preferred);
                    require(reserved==1,HttpStatus.CONFLICT);
                    db.update("UPDATE booking SET technician=?,preferred=?,state='SCHEDULED' WHERE id=?",a.technician,preferred,id);
                    dispatch.event(id,"SCHEDULED",u.id());return;
                }
                db.update("UPDATE booking SET technician=? WHERE id=?",a.technician,id);next="ASSIGNED";}
            case "accept","decline" -> {require(tech&&state.equals("OFFERED")&&Boolean.TRUE.equals(db.queryForObject("SELECT expires>clock_timestamp() FROM booking WHERE id=?",Boolean.class,id)),HttpStatus.CONFLICT);
                if(a.action.equals("decline")){
                    dispatch.event(id,"DECLINED",u.id());
                    db.update("DELETE FROM visit_slot WHERE booking=? AND provisional=true", id);
                    db.update("UPDATE visit_slot SET booking=NULL WHERE booking=?",id);
                    dispatch.offer(id);
                    return;
                }
                var preferred=db.queryForObject("SELECT preferred FROM booking WHERE id=?",OffsetDateTime.class,id);
                if(preferred!=null) {
                    db.update("UPDATE visit_slot SET provisional=false WHERE booking=?", id);
                    next="SCHEDULED";
                } else {
                    next="ASSIGNED";
                }
            }
            case "arrive" -> {
                require(tech && (state.equals("ASSIGNED") || state.equals("SCHEDULED")),HttpStatus.CONFLICT);
                // One timing rule for both states: a booking that carries a future appointment time
                // cannot be started early, whatever state it was stored in. Immediate assignments
                // have no preferred time and are unaffected.
                require(Boolean.TRUE.equals(db.queryForObject("""
                    SELECT COALESCE(preferred<=now()+interval '15 minutes',true) AND NOT EXISTS(SELECT 1 FROM booking other
                    WHERE other.technician=? AND other.id<>? AND other.state IN ('OFFERED','ASSIGNED','ARRIVED','QUOTED','WORKING'))
                    FROM booking WHERE id=?
                    """,Boolean.class,u.id(),id,id)),HttpStatus.CONFLICT);
                next="ARRIVED";}
            case "quote" -> {require(tech&&List.of("ARRIVED","QUOTED","WORKING").contains(state)&&a.amount!=null&&a.note!=null&&!a.note.isBlank(),HttpStatus.CONFLICT);
                db.update("UPDATE booking SET quote=?,quote_note=? WHERE id=?",a.amount,a.note,id);next="QUOTED";}
            case "approve" -> {require(owner&&state.equals("QUOTED")&&Objects.equals(a.amount,b.get("quote"))&&Objects.equals(a.note,b.get("quote_note")),HttpStatus.CONFLICT);next="WORKING";}
            case "complete" -> {require(tech&&state.equals("WORKING"),HttpStatus.CONFLICT);next="COMPLETED";}
            case "paid" -> {role(u,"ADMIN");require(state.equals("COMPLETED")&&b.get("quote")!=null,HttpStatus.CONFLICT);
                db.update("UPDATE booking SET paid=true WHERE id=?",id);dispatch.event(id,"PAYMENT_RECORDED",u.id());return;}
            case "rate" -> {require(owner&&state.equals("COMPLETED")&&b.get("rating")==null&&a.amount!=null&&a.amount<=5,HttpStatus.CONFLICT);
                db.update("UPDATE booking SET rating=? WHERE id=?",a.amount,id);return;}
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        db.update("UPDATE booking SET state=?,expires=NULL WHERE id=?",next,id);dispatch.event(id,next,u.id());
    }
}
