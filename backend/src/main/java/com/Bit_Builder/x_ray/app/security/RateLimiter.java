package com.Bit_Builder.x_ray.app.security;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

/**
 * In-memory sliding-window limiter: at most {@code limit} hits per key within {@code windowMillis}.
 * Good for a single instance (Render free tier); use Redis for several instances.
 */
public class RateLimiter {

    private final int limit;
    private final long windowMillis;
    private final LongSupplier clock;
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    public RateLimiter(int limit, long windowMillis) {
        this(limit, windowMillis, System::currentTimeMillis);
    }

    public RateLimiter(int limit, long windowMillis, LongSupplier clock) {
        this.limit = limit;
        this.windowMillis = windowMillis;
        this.clock = clock;
    }

    /** Records a hit. Returns 0 if allowed, otherwise the seconds to wait. */
    public long tryAcquire(String key) {
        long now = clock.getAsLong();
        Deque<Long> q = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() >= windowMillis) q.pollFirst();
            if (q.size() >= limit) {
                return Math.max(1, (q.peekFirst() + windowMillis - now + 999) / 1000);
            }
            q.addLast(now);
            return 0;
        }
    }

    /** Seconds until the key may try again without recording a hit (0 = allowed). */
    public long blockedFor(String key) {
        long now = clock.getAsLong();
        Deque<Long> q = hits.get(key);
        if (q == null) return 0;
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() >= windowMillis) q.pollFirst();
            return q.size() >= limit ? Math.max(1, (q.peekFirst() + windowMillis - now + 999) / 1000) : 0;
        }
    }

    public void reset(String key) {
        hits.remove(key);
    }

    /** Drops idle keys so memory does not grow forever. */
    public void cleanup() {
        long now = clock.getAsLong();
        hits.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                return e.getValue().isEmpty() || now - e.getValue().peekLast() >= windowMillis;
            }
        });
    }
}
