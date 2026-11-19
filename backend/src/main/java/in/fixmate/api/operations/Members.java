package in.fixmate.api.operations;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Service;

@Service @Profile("production")
class Members {
    record User(long id, String name, String role) {}
    private final JdbcTemplate db;
    private final String adminSubject;
    Members(JdbcTemplate db, @Value("${FIXMATE_ADMIN_SUBJECT}") String adminSubject) {
        this.db=db; this.adminSubject=adminSubject;
    }
    User current(OidcUser principal) {
        String name = principal.getFullName();
        return db.queryForObject("""
            INSERT INTO member(issuer,subject,name,role) VALUES(?,?,?,?)
            ON CONFLICT(issuer,subject) DO UPDATE SET name=excluded.name,
              role=CASE WHEN excluded.role='ADMIN' THEN 'ADMIN'
                        WHEN member.role='ADMIN' THEN 'CUSTOMER' ELSE member.role END
            RETURNING id,name,role
            """,(r,i)->new User(r.getLong(1),r.getString(2),r.getString(3)),principal.getIssuer().toString(),
            principal.getSubject(),name == null ? "Fixmate member" : name,adminSubject.equals(principal.getSubject()) ? "ADMIN":"CUSTOMER");
    }
}
