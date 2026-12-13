package vn.edu.hust.bluemoon.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.*;
import org.springframework.http.MediaType;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.*;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import vn.edu.hust.bluemoon.common.dto.ApiError;
import vn.edu.hust.bluemoon.identity.repository.AccountRepository;
import org.springframework.security.web.csrf.CsrfFilter;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {
    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    @Bean
    AuthenticationManager authenticationManager(UserDetailsService users, PasswordEncoder encoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider();
        provider.setUserDetailsService(users);
        provider.setPasswordEncoder(encoder);
        return new ProviderManager(provider);
    }

    @Bean
    HttpSessionSecurityContextRepository securityContexts() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    HttpSessionCsrfTokenRepository csrfTokens() {
        return new HttpSessionCsrfTokenRepository();
    }

    @Bean
    SecurityFilterChain api(HttpSecurity http, HttpSessionSecurityContextRepository contexts,
            HttpSessionCsrfTokenRepository csrf, ObjectMapper json, AccountRepository accounts) throws Exception {
        return http
            .securityContext(config -> config.securityContextRepository(contexts))
            .requestCache(cache -> cache.disable())
            .addFilterBefore(new AccountSessionFilter(accounts), CsrfFilter.class)
            .csrf(config -> config.csrfTokenRepository(csrf))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/v1/health", "/api/v1/auth/csrf", "/api/v1/auth/login").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/cashier-registration/buildings").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/cashier-registration").permitAll()
                .requestMatchers("/api/v1/resident-portal/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/v1/resident-portal/**").hasRole("USER")
                .requestMatchers(HttpMethod.POST, "/api/v1/payments", "/api/v1/payments/operations/{key}/close").hasRole("CASHIER")
                .requestMatchers(HttpMethod.GET, "/api/v1/payments/operations/{key}").hasRole("CASHIER")
                .requestMatchers(HttpMethod.GET, "/api/v1/contribution-household").hasRole("CASHIER")
                .requestMatchers(HttpMethod.GET, "/api/v1/charges", "/api/v1/charges/{id}",
                    "/api/v1/charges/{id}/payments", "/api/v1/charges/fee-options").hasAnyRole("ADMIN", "CASHIER")
                .requestMatchers(HttpMethod.POST, "/api/v1/charges/{id}/payments",
                    "/api/v1/charges/utilities").hasRole("CASHIER")
                .requestMatchers(HttpMethod.GET, "/api/v1/apartments/options").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/apartments", "/api/v1/apartments/**").hasAnyRole("ADMIN", "CASHIER")
                .requestMatchers("/api/v1/apartments", "/api/v1/apartments/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/campaigns", "/api/v1/campaigns/{id}",
                    "/api/v1/campaigns/{id}/payments").hasAnyRole("ADMIN", "CASHIER")
                .requestMatchers("/api/v1/campaigns", "/api/v1/campaigns/**", "/api/v1/residents", "/api/v1/residents/**",
                    "/api/v1/households", "/api/v1/households/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/transactions/{id}/receipt").hasRole("CASHIER")
                .requestMatchers(HttpMethod.GET, "/api/v1/transactions", "/api/v1/transactions/**",
                    "/api/v1/dashboard").hasAnyRole("ADMIN", "CASHIER")
                .requestMatchers(HttpMethod.GET, "/api/v1/reports/**").hasRole("ADMIN")
                .requestMatchers("/api/v1/billing-periods", "/api/v1/billing-periods/**", "/api/v1/fee-types/{id}/rates").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/fee-types", "/api/v1/fee-types/{id}").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/v1/fee-types").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/fee-types/{id:[0-9]+}").hasRole("ADMIN")
                .requestMatchers("/api/v1/accounts", "/api/v1/accounts/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/me").hasAnyRole("ADMIN", "CASHIER", "USER")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/me").hasAnyRole("ADMIN", "CASHIER")
                .requestMatchers(HttpMethod.POST, "/api/v1/me/password", "/api/v1/auth/logout").hasAnyRole("ADMIN", "CASHIER", "USER")
                .requestMatchers("/api/v1/household-vehicles").hasRole("ADMIN")
                .anyRequest().denyAll())
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((req, res, ex) ->
                    writeError(res, json, 401, "AUTH_REQUIRED", "Bạn cần đăng nhập."))
                .accessDeniedHandler((req, res, ex) ->
                    writeError(res, json, 403, "ACCESS_DENIED", "Yêu cầu bị từ chối.")))
            .logout(logout -> logout.disable())
            .build();
    }

    private void writeError(HttpServletResponse response, ObjectMapper json, int status,
            String code, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        json.writeValue(response.getOutputStream(), ApiError.of(code, message));
    }
}
