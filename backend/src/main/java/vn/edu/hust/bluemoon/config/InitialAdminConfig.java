package vn.edu.hust.bluemoon.config;

import java.nio.charset.StandardCharsets;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "bluemoon.bootstrap-admin", havingValue = "true")
class InitialAdminConfig {
    @Bean
    ApplicationRunner createInitialAdmin(JdbcTemplate jdbc, PasswordEncoder encoder, Environment environment) {
        return args -> {
            if (Boolean.TRUE.equals(jdbc.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM accounts WHERE role = 'ADMIN')", Boolean.class))) {
                return;
            }

            String login = environment.getRequiredProperty("BLUEMOON_ADMIN_LOGIN");
            String password = environment.getRequiredProperty("BLUEMOON_ADMIN_PASSWORD");
            if (!login.matches("[A-Za-z0-9._-]{3,120}") || password.isBlank() || password.length() < 12
                    || password.getBytes(StandardCharsets.UTF_8).length > 72) {
                throw new IllegalArgumentException("Invalid initial administrator credentials");
            }
            jdbc.update("""
                INSERT INTO accounts (login, password_hash, display_name, role, status)
                VALUES (?, ?, ?, 'ADMIN', 'ACTIVE')
                """, login, encoder.encode(password), "Quản trị BlueMoon");
        };
    }
}
