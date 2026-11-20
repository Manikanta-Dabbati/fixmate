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
    record QuoteItemLine(@NotBlank String description, String type, @Min(1) int quantity, @Min(0) int unitPrice) {}
    record Action(
        @NotBlank String action,
        Long technician,
        @Min(1) @Max(1000000) Integer amount,
        @Size(max=500) String note,
        @Size(max=500) String reason,
        List<@Valid QuoteItemLine> items,
        String method,
        String paymentRef
    ) {
        public Action(String action, Long technician, Integer amount, String note, String reason) {
            this(action, technician, amount, note, reason, null, null, null);
        }
    }
    record ChatMessage(@NotBlank @Size(max=1000) String message, @Size(max=500) String attachmentUrl) {}
    record PaymentVerification(@Size(max=500) String notes) {}
    record SkillRequest(@NotBlank String service,@Min(2) @Max(4) int wheels,boolean tube) {}
    record SkillReview(@NotBlank String action,@Size(max=500) String note) {}
    record LocationUpdate(@NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,@NotNull @DecimalMin("-180") @DecimalMax("180") Double lon) {}
    record JourneyLocationUpdate(@NotNull @DecimalMin("-90") @DecimalMax("90") Double lat,@NotNull @DecimalMin("-180") @DecimalMax("180") Double lon,Double accuracy) {}
    private final Slots slots; private final Members members;
    private final Dispatch dispatch;
    private final JdbcTemplate db;
    WorkApi(Members members, Dispatch dispatch,JdbcTemplate db,Slots slots){this.slots=slots;this.members=members;this.dispatch=dispatch;this.db=db;}
    private static void require(boolean ok,HttpStatus status){if(!ok) throw new ResponseStatusException(status);}
    static OffsetDateTime toOffsetDateTime(Object obj) {
        if (obj == null) return null;
        if (obj instanceof OffsetDateTime odt) return odt;
        if (obj instanceof java.sql.Timestamp ts) return ts.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (obj instanceof java.time.Instant ins) return ins.atOffset(java.time.ZoneOffset.UTC);
        return OffsetDateTime.parse(obj.toString());
    }
    private static void role(Members.User user,String role){require(user.role().equals(role),HttpStatus.FORBIDDEN);}
    private static final String COLUMNS="b.id,b.service,b.wheels,b.tyre,b.address,b.lat,b.lon,b.issue,b.preferred,b.state,b.technician,b.price,b.tube_price,b.quote,b.quote_note,b.rating,b.paid,b.departed_at,b.arrived_at,b.delay_alerted,b.cancel_reason,b.inspection_fee,b.inspection_fee_waived,b.payment_method,b.payment_ref,b.paid_at,EXISTS(SELECT 1 FROM booking_photo p WHERE p.booking=b.id) AS has_photo,b.created_at,t.name AS technician_name";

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
        int delaysCount = u.role().equals("ADMIN")
            ? db.queryForObject("SELECT count(*) FROM booking WHERE delay_alerted = true", Integer.class)
            : 0;
        int unverifiedPaymentsCount = u.role().equals("ADMIN")
            ? db.queryForObject("SELECT count(*) FROM booking_payment WHERE status='COLLECTED' AND method='CASH'", Integer.class)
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
        Map<String, Object> resp = new HashMap<>();
        resp.put("user", u);
        resp.put("jobs", jobs);
        resp.put("members", staff);
        resp.put("csrf", csrf.getToken());
        resp.put("services", SERVICES);
        resp.put("skills", skills);
        resp.put("online", !db.queryForList("SELECT 1 FROM availability WHERE technician=? AND updated_at>now()-interval '30 minutes'", u.id()).isEmpty());
        resp.put("escalationsCount", escalationsCount);
        resp.put("delaysCount", delaysCount);
        resp.put("unverifiedPaymentsCount", unverifiedPaymentsCount);
        resp.put("pendingSkills", pendingSkills);
        return resp;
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
              state IN ('SCHEDULED','OFFERED','ASSIGNED','ENROUTE','ARRIVED','QUOTED','WORKING'))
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
        switch(a.action()){
            case "cancel" -> {
                require(owner&&List.of("REQUESTED","OFFERED","ASSIGNED","ENROUTE","ARRIVED","QUOTED","SCHEDULED").contains(state),HttpStatus.CONFLICT);
                db.update("DELETE FROM visit_slot WHERE booking=? AND provisional=true", id);
                db.update("UPDATE visit_slot SET booking=NULL WHERE booking=?",id);
                String reason = a.reason() != null && !a.reason().isBlank() ? a.reason() : a.note();
                if (reason != null && !reason.isBlank()) {
                    db.update("UPDATE booking SET cancel_reason=? WHERE id=?", reason.strip(), id);
                }
                next="CANCELLED";
            }
            case "assign" -> {role(u,"ADMIN");require(state.equals("REQUESTED")&&a.technician()!=null,HttpStatus.CONFLICT);
                var preferred=db.queryForObject("SELECT preferred FROM booking WHERE id=?",OffsetDateTime.class,id);
                var at=preferred==null?OffsetDateTime.now():preferred;
                require(Boolean.TRUE.equals(db.queryForObject("""
                    SELECT EXISTS(SELECT 1 FROM availability WHERE technician=? AND service=? AND updated_at>now()-interval '30 minutes')
                    AND EXISTS(SELECT 1 FROM technician_skill WHERE technician=? AND service=? AND status='APPROVED' AND wheels>=?)
                    AND NOT fixmate_technician_busy(?,?,?)
                    """,Boolean.class,a.technician(),b.get("service"),a.technician(),b.get("service"),b.get("wheels"),a.technician(),at,id)),HttpStatus.CONFLICT);
                if(preferred!=null&&preferred.isAfter(OffsetDateTime.now().plusMinutes(15))){
                    int reserved=db.update("UPDATE visit_slot SET booking=? WHERE technician=? AND starts=? AND "
                        + Slots.ELIGIBLE_OPENING + """
                        AND (service <> 'Vehicle repair' OR EXISTS (
                            SELECT 1 FROM availability a WHERE a.technician=visit_slot.technician
                            AND a.service=visit_slot.service AND a.updated_at>now()-interval '30 minutes'
                            AND a.wheels>=?))
                        """,id,a.technician(),preferred,b.get("service"),b.get("wheels"),b.get("lat"),b.get("lon"),b.get("wheels"));
                    if(reserved==0)reserved=db.update("""
                        INSERT INTO visit_slot(id,technician,service,starts,wheels,lat,lon,booking)
                        SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM visit_slot s WHERE s.technician=?
                          AND s.starts>?::timestamptz-interval '1 hour' AND s.starts<?::timestamptz+interval '1 hour')
                        """,UUID.randomUUID(),a.technician(),b.get("service"),preferred,b.get("wheels"),b.get("lat"),b.get("lon"),id,a.technician(),preferred,preferred);
                    require(reserved==1,HttpStatus.CONFLICT);
                    db.update("UPDATE booking SET technician=?,preferred=?,state='SCHEDULED' WHERE id=?",a.technician(),preferred,id);
                    dispatch.event(id,"SCHEDULED",u.id());return;
                }
                db.update("UPDATE booking SET technician=? WHERE id=?",a.technician(),id);next="ASSIGNED";}
            case "accept","decline" -> {require(tech&&state.equals("OFFERED")&&Boolean.TRUE.equals(db.queryForObject("SELECT expires>clock_timestamp() FROM booking WHERE id=?",Boolean.class,id)),HttpStatus.CONFLICT);
                if(a.action().equals("decline")){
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
            case "enroute" -> {
                require(tech && (state.equals("ASSIGNED") || state.equals("SCHEDULED")), HttpStatus.CONFLICT);
                var preferred = toOffsetDateTime(b.get("preferred"));
                if (preferred != null) {
                    Integer bufferMins = db.queryForObject(
                        "SELECT COALESCE((SELECT config_value::int FROM fixmate_operation_config WHERE config_key='buffer_minutes'), 30)",
                        Integer.class);
                    int maxEarlyMins = (bufferMins != null ? bufferMins : 30) + 15;
                    require(preferred.isBefore(OffsetDateTime.now().plusMinutes(maxEarlyMins)), HttpStatus.CONFLICT);
                }
                require(Boolean.TRUE.equals(db.queryForObject("""
                    SELECT NOT EXISTS(SELECT 1 FROM booking other
                    WHERE other.technician=? AND other.id<>? AND other.state IN ('ARRIVED','QUOTED','WORKING'))
                    """, Boolean.class, u.id(), id)), HttpStatus.CONFLICT);
                db.update("UPDATE booking SET departed_at=now() WHERE id=?", id);
                var techLoc = db.queryForList("SELECT lat, lon FROM availability WHERE technician=?", u.id());
                if (!techLoc.isEmpty()) {
                    db.update("INSERT INTO technician_location(booking, technician, lat, lon) VALUES(?,?,?,?)",
                        id, u.id(), techLoc.get(0).get("lat"), techLoc.get(0).get("lon"));
                }
                next="ENROUTE";
            }
            case "arrive" -> {
                require(tech && (state.equals("ENROUTE") || state.equals("ASSIGNED") || state.equals("SCHEDULED")),HttpStatus.CONFLICT);
                require(Boolean.TRUE.equals(db.queryForObject("""
                    SELECT COALESCE(preferred<=now()+interval '15 minutes',true) AND NOT EXISTS(SELECT 1 FROM booking other
                    WHERE other.technician=? AND other.id<>? AND other.state IN ('OFFERED','ASSIGNED','ENROUTE','ARRIVED','QUOTED','WORKING'))
                    FROM booking WHERE id=?
                    """,Boolean.class,u.id(),id,id)),HttpStatus.CONFLICT);
                db.update("UPDATE booking SET arrived_at=now() WHERE id=?", id);
                String srv = (String) b.get("service");
                if (!"Puncture assistance".equals(srv) && b.get("inspection_fee") == null) {
                    String feeKey = switch (srv) {
                        case "AC repair" -> "inspection_fee_ac";
                        case "TV repair" -> "inspection_fee_tv";
                        case "Washing machine repair" -> "inspection_fee_washing_machine";
                        case "Vehicle repair" -> "inspection_fee_vehicle";
                        default -> "inspection_fee_default";
                    };
                    Integer stdFee = db.queryForObject(
                        "SELECT COALESCE((SELECT config_value::int FROM fixmate_operation_config WHERE config_key=?), 199)",
                        Integer.class, feeKey);
                    db.update("UPDATE booking SET inspection_fee=? WHERE id=?", stdFee, id);
                }
                next="ARRIVED";
            }
            case "replace" -> {
                require((owner || u.role().equals("ADMIN")) && List.of("ASSIGNED","SCHEDULED","ENROUTE").contains(state), HttpStatus.CONFLICT);
                Long prevTech = (Long) b.get("technician");
                db.update("DELETE FROM visit_slot WHERE booking=? AND provisional=true", id);
                db.update("UPDATE visit_slot SET booking=NULL WHERE booking=?", id);
                if (prevTech != null) {
                    db.update("UPDATE booking SET attempted = array_append(attempted, ?::bigint) WHERE id=? AND NOT (? = ANY(attempted))",
                        prevTech, id, prevTech);
                }
                String reason = a.reason() != null && !a.reason().isBlank() ? a.reason() : a.note();
                db.update("""
                    UPDATE booking SET state='REQUESTED', technician=NULL, expires=NULL,
                                       departed_at=NULL, arrived_at=NULL, delay_alerted=false,
                                       cancel_reason=COALESCE(?, cancel_reason)
                    WHERE id=?
                    """, reason, id);
                dispatch.event(id, "REPLACEMENT_REQUESTED", u.id());
                dispatch.offer(id);
                return;
            }
            case "wait" -> {
                require(owner && List.of("ASSIGNED","SCHEDULED","ENROUTE").contains(state), HttpStatus.CONFLICT);
                db.update("UPDATE booking SET delay_alerted=false WHERE id=?", id);
                dispatch.event(id, "CUSTOMER_WAITS", u.id());
                return;
            }
            case "quote" -> {
                require(tech && List.of("ARRIVED","QUOTED","WORKING").contains(state), HttpStatus.CONFLICT);
                int total;
                String quoteNote = a.note() != null && !a.note().isBlank() ? a.note().strip() : "Quotation for service";
                if (a.items() != null && !a.items().isEmpty()) {
                    int calculated = 0;
                    for (var it : a.items()) {
                        require(it.quantity() >= 1 && it.unitPrice() >= 0, HttpStatus.BAD_REQUEST);
                        calculated += it.quantity() * it.unitPrice();
                    }
                    if (a.amount() != null) {
                        require(a.amount() == calculated, HttpStatus.BAD_REQUEST);
                        total = a.amount();
                    } else {
                        total = calculated;
                    }
                } else {
                    require(a.amount() != null && a.amount() >= 1 && a.note() != null && !a.note().isBlank(), HttpStatus.CONFLICT);
                    total = a.amount();
                }

                int version = db.queryForObject(
                    "SELECT COALESCE(MAX(version), 0) + 1 FROM booking_quote WHERE booking=?",
                    Integer.class, id);

                db.update("UPDATE booking_quote SET status='SUPERSEDED' WHERE booking=? AND status='PENDING_APPROVAL'", id);

                long quoteId = db.queryForObject("""
                    INSERT INTO booking_quote(booking, version, status, total_amount, notes, created_by)
                    VALUES(?,?, 'PENDING_APPROVAL', ?, ?, ?) RETURNING id
                    """, Long.class, id, version, total, quoteNote, u.id());

                if (a.items() != null && !a.items().isEmpty()) {
                    for (var it : a.items()) {
                        db.update("""
                            INSERT INTO booking_quote_item(quote_id, booking, item_type, description, quantity, unit_price, total_price)
                            VALUES(?,?,?,?,?,?,?)
                            """, quoteId, id, it.type() != null ? it.type() : "PART", it.description().strip(),
                            it.quantity(), it.unitPrice(), it.quantity() * it.unitPrice());
                    }
                } else {
                    db.update("""
                        INSERT INTO booking_quote_item(quote_id, booking, item_type, description, quantity, unit_price, total_price)
                        VALUES(?,?, 'DIAGNOSTIC', ?, 1, ?, ?)
                        """, quoteId, id, quoteNote, total, total);
                }

                db.update("UPDATE booking SET quote=?, quote_note=? WHERE id=?", total, quoteNote, id);
                next="QUOTED";
            }
            case "approve" -> {
                require(owner && state.equals("QUOTED") && Objects.equals(a.amount(), b.get("quote"))
                    && (a.note() == null || Objects.equals(a.note(), b.get("quote_note"))), HttpStatus.CONFLICT);
                db.update("""
                    UPDATE booking_quote SET status='APPROVED', resolved_at=now(), resolved_by=?
                    WHERE booking=? AND status='PENDING_APPROVAL'
                    """, u.id(), id);
                db.update("UPDATE booking SET inspection_fee_waived=true WHERE id=?", id);
                next="WORKING";
            }
            case "decline_quote" -> {
                require(owner && state.equals("QUOTED"), HttpStatus.CONFLICT);
                db.update("""
                    UPDATE booking_quote SET status='REJECTED', resolved_at=now(), resolved_by=?
                    WHERE booking=? AND status='PENDING_APPROVAL'
                    """, u.id(), id);
                dispatch.event(id, "QUOTE_DECLINED", u.id());
                return;
            }
            case "complete" -> {require(tech&&state.equals("WORKING"),HttpStatus.CONFLICT);next="COMPLETED";}
            case "pay", "paid" -> {
                boolean isAdmin = u.role().equals("ADMIN");
                boolean isTech = Objects.equals(b.get("technician"), u.id()) && u.role().equals("TECHNICIAN");
                boolean isCust = Objects.equals(b.get("customer"), u.id());
                require(isAdmin || isTech || isCust, HttpStatus.FORBIDDEN);

                require(!Boolean.TRUE.equals(b.get("paid")), HttpStatus.CONFLICT);

                Integer expected;
                String paymentType;
                if (state.equals("COMPLETED") || state.equals("WORKING")) {
                    if (b.get("quote") != null) {
                        expected = (Integer) b.get("quote");
                        paymentType = "FULL_QUOTE";
                    } else {
                        String tyre = (String) b.get("tyre");
                        expected = "Tube-type".equals(tyre) ? (Integer) b.get("tube_price") : (Integer) b.get("price");
                        paymentType = "STANDARD_REPAIR";
                    }
                } else if (List.of("ARRIVED", "QUOTED").contains(state)) {
                    require(b.get("inspection_fee") != null, HttpStatus.CONFLICT);
                    expected = (Integer) b.get("inspection_fee");
                    paymentType = "INSPECTION_FEE";
                } else {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment cannot be recorded in state: " + state);
                }

                int payAmount = a.amount() != null ? a.amount() : (expected != null ? expected : 0);
                require(expected == null || payAmount == expected, HttpStatus.BAD_REQUEST);

                String method = a.method() != null ? a.method().toUpperCase() : "CASH";
                require(List.of("CASH", "COMPANY_UPI").contains(method), HttpStatus.BAD_REQUEST);

                String ref = a.paymentRef() != null && !a.paymentRef().isBlank() ? a.paymentRef().strip() : null;
                String status = isAdmin ? "VERIFIED" : "COLLECTED";

                db.update("""
                    INSERT INTO booking_payment(booking, amount, method, payment_type, status, collected_by, transaction_ref, notes, verified_by, verified_at)
                    VALUES(?,?,?,?,?,?,?,?,?,?)
                    """, id, payAmount, method, paymentType, status, u.id(), ref, a.note(),
                    isAdmin ? u.id() : null, isAdmin ? OffsetDateTime.now() : null);

                db.update("""
                    UPDATE booking SET paid=true, payment_method=?, payment_ref=?, paid_at=now() WHERE id=?
                    """, method, ref, id);

                if (!state.equals("COMPLETED")) {
                    db.update("UPDATE booking SET state='COMPLETED' WHERE id=?", id);
                    dispatch.event(id, "COMPLETED", u.id());
                }
                dispatch.event(id, "PAYMENT_RECORDED", u.id());
                return;
            }
            case "rate" -> {require(owner&&state.equals("COMPLETED")&&b.get("rating")==null&&a.amount()!=null&&a.amount()<=5,HttpStatus.CONFLICT);
                db.update("UPDATE booking SET rating=? WHERE id=?",a.amount(),id);return;}
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        db.update("UPDATE booking SET state=?,expires=NULL WHERE id=?",next,id);dispatch.event(id,next,u.id());
    }

    @PostMapping("/bookings/{id}/location") @Transactional
    public void updateJourneyLocation(@AuthenticationPrincipal OidcUser auth, @PathVariable UUID id, @Valid @RequestBody JourneyLocationUpdate loc) {
        var u = members.current(auth); role(u, "TECHNICIAN"); dispatch.lock();
        var rows = db.queryForList("SELECT technician, state FROM booking WHERE id=? FOR UPDATE", id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        var b = rows.get(0);
        require(Objects.equals(b.get("technician"), u.id()), HttpStatus.FORBIDDEN);
        String state = (String) b.get("state");
        require("ENROUTE".equals(state), HttpStatus.CONFLICT);

        db.update("""
            INSERT INTO technician_location(booking, technician, lat, lon, accuracy, recorded_at)
            VALUES(?,?,?,?,?,clock_timestamp())
            """, id, u.id(), loc.lat(), loc.lon(), loc.accuracy());

        db.update("UPDATE availability SET lat=?, lon=?, updated_at=now() WHERE technician=?",
            loc.lat(), loc.lon(), u.id());
    }

    @GetMapping("/bookings/{id}/tracking")
    public Map<String, Object> getTracking(@AuthenticationPrincipal OidcUser auth, @PathVariable UUID id) {
        var u = members.current(auth);
        var rows = db.queryForList("""
            SELECT b.id, b.customer, b.technician, b.state, b.lat AS dest_lat, b.lon AS dest_lon,
                   b.address, b.service, b.preferred, b.departed_at, b.arrived_at, b.delay_alerted,
                   t.name AS technician_name
            FROM booking b
            LEFT JOIN member t ON t.id = b.technician
            WHERE b.id = ?
            """, id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        var b = rows.get(0);

        boolean owner = Objects.equals(b.get("customer"), u.id());
        boolean tech = Objects.equals(b.get("technician"), u.id());
        boolean admin = "ADMIN".equals(u.role());
        require(owner || tech || admin, HttpStatus.FORBIDDEN);

        String state = (String) b.get("state");
        Map<String, Object> resp = new HashMap<>();
        resp.put("bookingId", id);
        resp.put("state", state);
        resp.put("service", b.get("service"));
        resp.put("technicianName", b.get("technician_name"));
        resp.put("destination", Map.of(
            "lat", b.get("dest_lat"),
            "lon", b.get("dest_lon"),
            "address", b.get("address")
        ));
        resp.put("preferred", b.get("preferred"));
        resp.put("departedAt", b.get("departed_at"));
        resp.put("arrivedAt", b.get("arrived_at"));
        resp.put("delayAlerted", Boolean.TRUE.equals(b.get("delay_alerted")));

        if (!"ENROUTE".equals(state)) {
            resp.put("trackingActive", false);
            resp.put("message", switch (state) {
                case "OFFERED", "REQUESTED" -> "Technician matching in progress";
                case "ASSIGNED", "SCHEDULED" -> "Booking confirmed. Live tracking begins when technician departs.";
                case "ARRIVED" -> "Technician has arrived at the location.";
                case "QUOTED", "WORKING" -> "Service in progress at the location.";
                case "COMPLETED" -> "Service completed. Live tracking has ended.";
                case "CANCELLED" -> "Booking cancelled. Live tracking unavailable.";
                default -> "Tracking unavailable.";
            });
            return resp;
        }

        var locRows = db.queryForList("""
            SELECT lat, lon, accuracy, recorded_at,
                   (recorded_at > clock_timestamp() - make_interval(secs => (
                       SELECT COALESCE((SELECT config_value::int FROM fixmate_operation_config WHERE config_key='tracking_stale_seconds'), 90)
                   ))) AS fresh
            FROM technician_location
            WHERE booking = ?
            ORDER BY recorded_at DESC LIMIT 1
            """, id);

        if (locRows.isEmpty() && b.get("technician") != null) {
            locRows = db.queryForList("""
                SELECT lat, lon, NULL as accuracy, updated_at as recorded_at,
                       (updated_at > clock_timestamp() - interval '90 seconds') AS fresh
                FROM availability WHERE technician = ?
                """, b.get("technician"));
        }

        resp.put("trackingActive", true);
        if (locRows.isEmpty()) {
            resp.put("locationAvailable", false);
            resp.put("message", "Awaiting initial GPS location from technician.");
            resp.put("eta", "ETA unavailable");
        } else {
            var loc = locRows.get(0);
            double techLat = ((Number) loc.get("lat")).doubleValue();
            double techLon = ((Number) loc.get("lon")).doubleValue();
            double destLat = ((Number) b.get("dest_lat")).doubleValue();
            double destLon = ((Number) b.get("dest_lon")).doubleValue();

            double dLat = destLat - techLat;
            double dLon = (destLon - techLon) * Math.cos(Math.toRadians(destLat));
            double distanceKm = Math.round(111.0 * Math.sqrt(dLat * dLat + dLon * dLon) * 10.0) / 10.0;

            boolean fresh = Boolean.TRUE.equals(loc.get("fresh"));
            resp.put("locationAvailable", true);
            resp.put("technicianLocation", Map.of(
                "lat", techLat,
                "lon", techLon,
                "accuracy", loc.get("accuracy") != null ? loc.get("accuracy") : 0,
                "recordedAt", loc.get("recorded_at"),
                "fresh", fresh
            ));
            resp.put("distanceKm", distanceKm);
            resp.put("eta", "ETA unavailable (live road routing not configured)");
            resp.put("message", fresh
                ? "Technician is on the way (approx. " + distanceKm + " km away)."
                : "Technician is on the way (GPS signal weak or delayed).");
        }
        return resp;
    }

    @GetMapping("/admin/delays")
    public List<Map<String, Object>> getDelays(@AuthenticationPrincipal OidcUser auth) {
        var u = members.current(auth); role(u, "ADMIN");
        return db.queryForList("""
            SELECT b.id, b.service, b.wheels, b.tyre, b.address, b.lat, b.lon, b.issue,
                   b.preferred, b.state, b.technician, b.departed_at, b.arrived_at,
                   b.delay_alerted, b.cancel_reason, b.created_at,
                   m.name AS customer_name, t.name AS technician_name,
                   coalesce(array_length(b.attempted, 1), 0) AS attempted_count
            FROM booking b
            JOIN member m ON m.id = b.customer
            LEFT JOIN member t ON t.id = b.technician
            WHERE b.delay_alerted = true
               OR (b.state = 'SCHEDULED' AND b.preferred < now() - interval '15 minutes')
               OR (b.state = 'ASSIGNED' AND b.preferred IS NULL AND b.created_at < now() - interval '30 minutes')
               OR (b.state = 'ENROUTE' AND b.departed_at < now() - interval '45 minutes')
            ORDER BY b.created_at DESC LIMIT 100
            """);
    }

    @PostMapping("/admin/bookings/{id}/resolve-delay") @Transactional
    public void resolveDelay(@AuthenticationPrincipal OidcUser auth, @PathVariable UUID id) {
        var u = members.current(auth); role(u, "ADMIN"); dispatch.lock();
        int updated = db.update("UPDATE booking SET delay_alerted=false WHERE id=?", id);
        require(updated == 1, HttpStatus.NOT_FOUND);
        dispatch.event(id, "DELAY_RESOLVED", u.id());
    }

    @GetMapping("/bookings/{id}/messages")
    public List<Map<String, Object>> getMessages(@AuthenticationPrincipal OidcUser auth, @PathVariable UUID id) {
        var u = members.current(auth);
        var rows = db.queryForList("SELECT customer, technician FROM booking WHERE id=?", id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        var b = rows.get(0);
        boolean owner = Objects.equals(b.get("customer"), u.id());
        boolean tech = Objects.equals(b.get("technician"), u.id());
        boolean admin = "ADMIN".equals(u.role());
        require(owner || tech || admin, HttpStatus.FORBIDDEN);
        return db.queryForList("""
            SELECT m.id, m.booking, m.sender, m.sender_name, m.sender_role, m.message, m.attachment_url, m.created_at
            FROM booking_message m
            WHERE m.booking = ?
            ORDER BY m.created_at ASC
            """, id);
    }

    @PostMapping("/bookings/{id}/messages") @Transactional
    public Map<String, Object> postMessage(@AuthenticationPrincipal OidcUser auth, @PathVariable UUID id, @Valid @RequestBody ChatMessage msg) {
        var u = members.current(auth); dispatch.lock();
        var rows = db.queryForList("SELECT customer, technician FROM booking WHERE id=?", id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        var b = rows.get(0);
        boolean owner = Objects.equals(b.get("customer"), u.id());
        boolean tech = Objects.equals(b.get("technician"), u.id());
        boolean admin = "ADMIN".equals(u.role());
        require(owner || tech || admin, HttpStatus.FORBIDDEN);
        long msgId = db.queryForObject("""
            INSERT INTO booking_message(booking, sender, sender_name, sender_role, message, attachment_url)
            VALUES(?,?,?,?,?,?) RETURNING id
            """, Long.class, id, u.id(), u.name(), u.role(), msg.message().strip(), msg.attachmentUrl());
        dispatch.event(id, "CHAT_MESSAGE", u.id());
        return Map.of("id", msgId, "status", "SENT");
    }

    @GetMapping("/bookings/{id}/quotes")
    public List<Map<String, Object>> getQuotes(@AuthenticationPrincipal OidcUser auth, @PathVariable UUID id) {
        var u = members.current(auth);
        var rows = db.queryForList("SELECT customer, technician FROM booking WHERE id=?", id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        var b = rows.get(0);
        boolean owner = Objects.equals(b.get("customer"), u.id());
        boolean tech = Objects.equals(b.get("technician"), u.id());
        boolean admin = "ADMIN".equals(u.role());
        require(owner || tech || admin, HttpStatus.FORBIDDEN);
        var quotes = db.queryForList("""
            SELECT q.id, q.booking, q.version, q.status, q.total_amount, q.notes,
                   q.created_by, m.name AS creator_name, q.created_at, q.resolved_at
            FROM booking_quote q
            JOIN member m ON m.id = q.created_by
            WHERE q.booking = ?
            ORDER BY q.version DESC
            """, id);
        for (var q : quotes) {
            long qId = ((Number) q.get("id")).longValue();
            var items = db.queryForList("""
                SELECT id, item_type, description, quantity, unit_price, total_price
                FROM booking_quote_item WHERE quote_id = ? ORDER BY id ASC
                """, qId);
            q.put("items", items);
        }
        return quotes;
    }

    @GetMapping("/bookings/{id}/upi-intent")
    public Map<String, Object> getUpiIntent(@AuthenticationPrincipal OidcUser auth, @PathVariable UUID id) {
        var u = members.current(auth);
        var rows = db.queryForList("""
            SELECT b.id, b.customer, b.technician, b.service, b.state, b.quote, b.price, b.tube_price, b.tyre,
                   b.inspection_fee, b.paid
            FROM booking b WHERE b.id = ?
            """, id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        var b = rows.get(0);
        boolean owner = Objects.equals(b.get("customer"), u.id());
        boolean tech = Objects.equals(b.get("technician"), u.id());
        boolean admin = "ADMIN".equals(u.role());
        require(owner || tech || admin, HttpStatus.FORBIDDEN);

        int amount = 0;
        if (b.get("quote") != null) {
            amount = (Integer) b.get("quote");
        } else if ("Puncture assistance".equals(b.get("service"))) {
            amount = "Tube-type".equals(b.get("tyre")) ? (Integer) b.get("tube_price") : (Integer) b.get("price");
        } else if (b.get("inspection_fee") != null) {
            amount = (Integer) b.get("inspection_fee");
        }

        String vpa = db.queryForObject(
            "SELECT COALESCE((SELECT config_value FROM fixmate_operation_config WHERE config_key='company_upi_vpa'), 'fixmate@icici')",
            String.class);
        String name = db.queryForObject(
            "SELECT COALESCE((SELECT config_value FROM fixmate_operation_config WHERE config_key='company_upi_name'), 'Fixmate Services')",
            String.class);

        String shortId = id.toString().substring(0, 8);
        String intent = String.format("upi://pay?pa=%s&pn=%s&am=%d&tn=Fixmate+Booking+%s&cu=INR",
            vpa, name.replace(" ", "+"), amount, shortId);

        return Map.of(
            "vpa", vpa,
            "payeeName", name,
            "amount", amount,
            "bookingId", id,
            "intentUrl", intent
        );
    }

    @GetMapping("/bookings/{id}/receipt")
    public Map<String, Object> getReceipt(@AuthenticationPrincipal OidcUser auth, @PathVariable UUID id) {
        var u = members.current(auth);
        var rows = db.queryForList("""
            SELECT b.id, b.customer, b.technician, b.service, b.wheels, b.tyre, b.address, b.issue,
                   b.state, b.quote, b.quote_note, b.price, b.tube_price, b.inspection_fee,
                   b.inspection_fee_waived, b.paid, b.payment_method, b.payment_ref, b.paid_at,
                   b.created_at, c.name AS customer_name, t.name AS technician_name
            FROM booking b
            JOIN member c ON c.id = b.customer
            LEFT JOIN member t ON t.id = b.technician
            WHERE b.id = ?
            """, id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        var b = rows.get(0);
        boolean owner = Objects.equals(b.get("customer"), u.id());
        boolean tech = Objects.equals(b.get("technician"), u.id());
        boolean admin = "ADMIN".equals(u.role());
        require(owner || tech || admin, HttpStatus.FORBIDDEN);
        require(Boolean.TRUE.equals(b.get("paid")), HttpStatus.CONFLICT);

        List<Map<String, Object>> items = new ArrayList<>();
        int total = 0;
        var quoteItems = db.queryForList("""
            SELECT i.item_type, i.description, i.quantity, i.unit_price, i.total_price
            FROM booking_quote q
            JOIN booking_quote_item i ON i.quote_id = q.id
            WHERE q.booking = ? AND q.status = 'APPROVED'
            ORDER BY i.id ASC
            """, id);

        if (!quoteItems.isEmpty()) {
            items.addAll(quoteItems);
            total = (Integer) b.get("quote");
        } else if (b.get("quote") != null) {
            items.add(Map.of(
                "description", b.get("quote_note") != null ? b.get("quote_note") : "Approved Service Work",
                "quantity", 1,
                "totalPrice", b.get("quote")
            ));
            total = (Integer) b.get("quote");
        } else if ("Puncture assistance".equals(b.get("service"))) {
            int p = "Tube-type".equals(b.get("tyre")) ? (Integer) b.get("tube_price") : (Integer) b.get("price");
            items.add(Map.of(
                "description", "Puncture Assistance (" + b.get("wheels") + "W, " + b.get("tyre") + ")",
                "quantity", 1,
                "totalPrice", p
            ));
            total = p;
        } else if (b.get("inspection_fee") != null) {
            items.add(Map.of(
                "description", "On-site Diagnostic Inspection Fee",
                "quantity", 1,
                "totalPrice", b.get("inspection_fee")
            ));
            total = (Integer) b.get("inspection_fee");
        }

        String shortId = id.toString().substring(0, 8).toUpperCase();
        String receiptNo = "FXM-RCP-2026-" + shortId;

        Map<String, Object> receipt = new HashMap<>();
        receipt.put("receiptNumber", receiptNo);
        receipt.put("bookingId", id);
        receipt.put("date", b.get("paid_at") != null ? b.get("paid_at") : b.get("created_at"));
        receipt.put("customerName", b.get("customer_name"));
        receipt.put("technicianName", b.get("technician_name"));
        receipt.put("service", b.get("service"));
        receipt.put("address", b.get("address"));
        receipt.put("items", items);
        receipt.put("totalAmount", total);
        receipt.put("paymentMethod", b.get("payment_method") != null ? b.get("payment_method") : "CASH");
        receipt.put("paymentRef", b.get("payment_ref"));
        receipt.put("companyName", "Fixmate Technologies Private Limited");
        receipt.put("companyAddress", "Hitech City, Hyderabad, Telangana 500081");
        return receipt;
    }

    @GetMapping("/admin/reconciliation")
    public Map<String, Object> getReconciliation(@AuthenticationPrincipal OidcUser auth) {
        var u = members.current(auth); role(u, "ADMIN");
        int totalCollected = db.queryForObject(
            "SELECT COALESCE(SUM(amount), 0) FROM booking_payment", Integer.class);
        int cashCollected = db.queryForObject(
            "SELECT COALESCE(SUM(amount), 0) FROM booking_payment WHERE method='CASH'", Integer.class);
        int upiCollected = db.queryForObject(
            "SELECT COALESCE(SUM(amount), 0) FROM booking_payment WHERE method='COMPANY_UPI'", Integer.class);
        int cashUnverified = db.queryForObject(
            "SELECT COALESCE(SUM(amount), 0) FROM booking_payment WHERE method='CASH' AND status='COLLECTED'", Integer.class);

        var payments = db.queryForList("""
            SELECT p.id, p.booking, p.amount, p.method, p.payment_type, p.status,
                   p.transaction_ref, p.notes, p.recorded_at, p.verified_at,
                   m.name AS collected_by_name, v.name AS verified_by_name,
                   b.service, c.name AS customer_name
            FROM booking_payment p
            JOIN booking b ON b.id = p.booking
            JOIN member c ON c.id = b.customer
            JOIN member m ON m.id = p.collected_by
            LEFT JOIN member v ON v.id = p.verified_by
            ORDER BY p.recorded_at DESC LIMIT 100
            """);

        return Map.of(
            "summary", Map.of(
                "totalCollected", totalCollected,
                "cashCollected", cashCollected,
                "upiCollected", upiCollected,
                "cashUnverified", cashUnverified
            ),
            "payments", payments
        );
    }

    @PostMapping("/admin/payments/{id}/verify") @Transactional
    public void verifyPayment(@AuthenticationPrincipal OidcUser auth, @PathVariable long id, @RequestBody(required=false) PaymentVerification ver) {
        var admin = members.current(auth); role(admin, "ADMIN"); dispatch.lock();
        var rows = db.queryForList("SELECT id, booking, status FROM booking_payment WHERE id=? FOR UPDATE", id);
        require(!rows.isEmpty(), HttpStatus.NOT_FOUND);
        var p = rows.get(0);
        require(!"VERIFIED".equals(p.get("status")), HttpStatus.CONFLICT);
        db.update("""
            UPDATE booking_payment SET status='VERIFIED', verified_by=?, verified_at=now()
            WHERE id=?
            """, admin.id(), id);
        UUID bookingId = (UUID) p.get("booking");
        dispatch.event(bookingId, "PAYMENT_VERIFIED", admin.id());
    }
}
