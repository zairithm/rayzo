package com.Bit_Builder.x_ray.app.security;

import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

class RateLimiterTest {

    @Test
    void blocksAfterLimitAndRecoversAfterWindow() {
        AtomicLong now = new AtomicLong(0);
        RateLimiter limiter = new RateLimiter(3, 60_000, now::get);
        assertEquals(0, limiter.tryAcquire("k"));
        assertEquals(0, limiter.tryAcquire("k"));
        assertEquals(0, limiter.tryAcquire("k"));
        assertEquals(60, limiter.tryAcquire("k"));
        assertEquals(0, limiter.tryAcquire("other"), "keys are independent");

        now.set(30_000);
        assertEquals(30, limiter.blockedFor("k"));
        now.set(60_000);
        assertEquals(0, limiter.tryAcquire("k"), "oldest hit left the window");
    }

    @Test
    void resetClearsAKey() {
        RateLimiter limiter = new RateLimiter(1, 60_000);
        limiter.tryAcquire("k");
        assertTrue(limiter.blockedFor("k") > 0);
        limiter.reset("k");
        assertEquals(0, limiter.blockedFor("k"));
    }
}
