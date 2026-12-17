package com.example.backend.common.service;

import com.example.backend.common.exception.ApiException;
import com.example.backend.common.exception.RateLimitExceededException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Service for rate limiting API requests.
 * <p>
 * Uses Redis fixed-window counters with an in-memory fallback when Redis is unavailable.
 * Returns {@link RateLimitExceededException} (HTTP 429) when the limit is exceeded.
 */
@Service
public class RateLimitService {

    private static final Logger log = LoggerFactory.getLogger(RateLimitService.class);

    private final StringRedisTemplate redisTemplate;
    private final Map<String, LocalWindow> localFallback = new ConcurrentHashMap<>();

    public RateLimitService(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * Checks whether a request is within the rate limit for a given bucket and key.
     * <p>
     * Increments the Redis counter for the bucket:key pair. If the count exceeds
     * {@code maxRequests}, throws {@link RateLimitExceededException}. Falls back to
     * in-memory tracking when Redis is unavailable.
     *
     * @param bucket     the rate-limit bucket name
     * @param key        the identifier to rate-limit by (e.g. client IP)
     * @param maxRequests the maximum number of requests allowed in the window
     * @param window     the time window for the limit
     * @throws RateLimitExceededException if the limit is exceeded
     */
    public void checkRateLimit(String bucket, String key, int maxRequests, Duration window) {
        String redisKey = "fixpoint:ratelimit:" + bucket + ":" + key;
        try {
            Long count = redisTemplate.opsForValue().increment(redisKey);
            if (count != null && count == 1L) {
                redisTemplate.expire(redisKey, window);
            }
            if (count != null && count > maxRequests) {
                Long ttl = redisTemplate.getExpire(redisKey);
                long retryAfter = (ttl != null && ttl > 0) ? ttl : window.toSeconds();
                throw new RateLimitExceededException("Too many requests. Please wait and try again.", retryAfter);
            }
            return;
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Redis rate limit unavailable, using in-memory fallback: {}", ex.getMessage());
        }

        // In-memory fallback when Redis is unavailable
        long now = System.currentTimeMillis();
        long windowMillis = window.toMillis();
        LocalWindow current = localFallback.compute(redisKey, (k, existing) -> {
            if (existing == null || now - existing.windowStartMs >= windowMillis) {
                return new LocalWindow(now, new AtomicInteger(1));
            }
            existing.count.incrementAndGet();
            return existing;
        });
        if (current.count.get() > maxRequests) {
            long remainingMs = Math.max(1000L, windowMillis - (now - current.windowStartMs));
            throw new RateLimitExceededException(
                    "Too many requests. Please wait and try again.",
                    (remainingMs + 999L) / 1000L
            );
        }
    }

    private record LocalWindow(long windowStartMs, AtomicInteger count) {}
}
