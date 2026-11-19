package in.fixmate.api.operations;

import org.springframework.context.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;

@Configuration
public class WebSecurity {
    @Bean @Profile("production")
    SecurityFilterChain production(HttpSecurity http) throws Exception {
        return http.authorizeHttpRequests(a -> a
            .requestMatchers("/api/v1/catalog","/api/v1/health","/oauth2/**","/login/**","/error").permitAll()
            .requestMatchers("/api/v1/work/**").authenticated().anyRequest().denyAll())
            .exceptionHandling(e -> e.defaultAuthenticationEntryPointFor(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED),
                new AntPathRequestMatcher("/api/**")))
            .oauth2Login(o -> o.defaultSuccessUrl("/workspace",true))
            .logout(l -> l.logoutUrl("/api/v1/work/logout").logoutSuccessHandler((r,s,a) -> s.setStatus(204)))
            .build();
    }

    @Bean @Profile("!production")
    SecurityFilterChain local(HttpSecurity http) throws Exception {
        return http.csrf(c -> c.ignoringRequestMatchers("/api/v1/demo/**"))
            .authorizeHttpRequests(a -> a.requestMatchers("/api/v1/demo/**","/api/v1/health","/api/v1/catalog","/error").permitAll()
            .anyRequest().denyAll()).build();
    }
}
