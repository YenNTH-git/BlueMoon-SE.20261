import java.nio.charset.StandardCharsets;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/**
 * Prints a password hash in the exact format produced by the backend PasswordEncoder
 * (PasswordEncoderFactories.createDelegatingPasswordEncoder(): "{bcrypt}" + BCrypt).
 * The password is read from BLUEMOON_DEMO_PASSWORD, never from the command line.
 * Run through scripts/New-BlueMoonDemoPasswordSql.ps1.
 */
public class DemoPasswordHash {
    public static void main(String[] args) {
        String password = System.getenv("BLUEMOON_DEMO_PASSWORD");
        if (password == null || password.length() < 8
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            System.err.println("BLUEMOON_DEMO_PASSWORD must be 8 characters to 72 UTF-8 bytes.");
            System.exit(2);
        }
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        String hash = encoder.encode(password);
        if (!encoder.matches(password, hash)) {
            System.err.println("Self-check failed.");
            System.exit(3);
        }
        System.out.println("{bcrypt}" + hash);
    }
}
