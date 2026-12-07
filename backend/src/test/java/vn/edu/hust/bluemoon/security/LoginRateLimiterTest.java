package vn.edu.hust.bluemoon.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class LoginRateLimiterTest {
    @Test
    void appliesIndependentBudgetsAndExpiresWindows() {
        var clock = new AtomicLong();
        var limiter = new LoginRateLimiter(2, 60, 2, clock::get);

        assertThat(limiter.retryAfterSeconds("client-a")).isZero();
        assertThat(limiter.retryAfterSeconds("client-a")).isZero();
        assertThat(limiter.retryAfterSeconds("client-a")).isEqualTo(60);
        assertThat(limiter.retryAfterSeconds("client-b")).isZero();
        assertThat(limiter.retryAfterSeconds("client-c")).isPositive();

        clock.set(TimeUnit.SECONDS.toNanos(59));
        assertThat(limiter.retryAfterSeconds("client-a")).isEqualTo(1);
        clock.incrementAndGet();
        assertThat(limiter.retryAfterSeconds("client-a")).isEqualTo(1);
        clock.set(TimeUnit.SECONDS.toNanos(60));
        assertThat(limiter.retryAfterSeconds("client-c")).isZero();
        assertThat(limiter.retryAfterSeconds("client-a")).isZero();
    }

    @Test
    void countsConcurrentAttemptsAtomically() {
        var limiter = new LoginRateLimiter(8, 60, 2, () -> 0L);
        long admitted = IntStream.range(0, 100).parallel()
            .filter(attempt -> limiter.retryAfterSeconds("client-a") == 0)
            .count();
        assertThat(admitted).isEqualTo(8);
    }
}
