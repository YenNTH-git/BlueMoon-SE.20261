package vn.edu.hust.bluemoon.security;

import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.function.LongSupplier;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public final class LoginRateLimiter {
    private final Map<String, Window> windows = new HashMap<>();
    private final LongSupplier clock;
    private final int maxAttempts;
    private final int maxClients;
    private final long windowNanos;
    private long lastCleanup;

    @Autowired
    public LoginRateLimiter(@Value("${bluemoon.security.login.max-attempts:30}") int maxAttempts,
            @Value("${bluemoon.security.login.window-seconds:60}") int windowSeconds) {
        this(maxAttempts, windowSeconds, 4096, System::nanoTime);
    }

    LoginRateLimiter(int maxAttempts, int windowSeconds, int maxClients, LongSupplier clock) {
        if (maxAttempts < 1 || windowSeconds < 1 || maxClients < 1) {
            throw new IllegalArgumentException("Login rate limit settings must be positive");
        }
        this.maxAttempts = maxAttempts;
        this.maxClients = maxClients;
        this.clock = clock;
        this.windowNanos = TimeUnit.SECONDS.toNanos(windowSeconds);
        this.lastCleanup = clock.getAsLong();
    }

    // Reserve the attempt before password verification so concurrent requests share the same budget.
    public synchronized long retryAfterSeconds(String remoteAddress) {
        long now = clock.getAsLong();
        if (now - lastCleanup >= windowNanos) {
            windows.values().removeIf(window -> now - window.startedAt >= windowNanos);
            lastCleanup = now;
        }

        Window window = windows.get(remoteAddress);
        if (window == null) {
            if (windows.size() >= maxClients) {
                return secondsRemaining(windowNanos);
            }
            window = new Window(now);
            windows.put(remoteAddress, window);
        } else if (now - window.startedAt >= windowNanos) {
            window.startedAt = now;
            window.attempts = 0;
        }
        if (window.attempts >= maxAttempts) {
            return secondsRemaining(windowNanos - (now - window.startedAt));
        }
        window.attempts++;
        return 0;
    }

    private static long secondsRemaining(long nanos) {
        return 1 + TimeUnit.NANOSECONDS.toSeconds(nanos - 1);
    }

    private static final class Window {
        private long startedAt;
        private int attempts;

        private Window(long startedAt) {
            this.startedAt = startedAt;
        }
    }
}
