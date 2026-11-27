package com.example.backend.service;

import com.example.backend.exception.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.ActiveProfiles;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class RateLimitServiceTest {

    @Autowired
    private RateLimitService rateLimitService;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @BeforeEach
    void cleanup() {
        // Clean up any test keys
        var keys = redisTemplate.keys("fixpoint:ratelimit:test-*");
        if (keys != null && !keys.isEmpty()) {
            redisTemplate.delete(keys);
        }
    }

    @Test
    void shouldAllowRequestsUnderLimit() {
        String testKey = "test-user-123";
        
        // Should allow first 3 requests (limit is 3)
        assertDoesNotThrow(() -> 
            rateLimitService.checkRateLimit("test-bucket", testKey, 3, Duration.ofMinutes(1))
        );
        assertDoesNotThrow(() -> 
            rateLimitService.checkRateLimit("test-bucket", testKey, 3, Duration.ofMinutes(1))
        );
        assertDoesNotThrow(() -> 
            rateLimitService.checkRateLimit("test-bucket", testKey, 3, Duration.ofMinutes(1))
        );
    }

    @Test
    void shouldBlockRequestsOverLimit() {
        String testKey = "test-user-456";
        
        // Allow first 2 requests
        rateLimitService.checkRateLimit("test-bucket", testKey, 2, Duration.ofMinutes(1));
        rateLimitService.checkRateLimit("test-bucket", testKey, 2, Duration.ofMinutes(1));
        
        // Third request should be blocked
        ApiException exception = assertThrows(ApiException.class, () -> 
            rateLimitService.checkRateLimit("test-bucket", testKey, 2, Duration.ofMinutes(1))
        );
        
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, exception.getStatus());
        assertTrue(exception.getMessage().contains("Too many requests"));
    }

    @Test
    void shouldUseSeparateBucketsForDifferentActions() {
        String testKey = "test-user-789";
        
        // Max out bucket-A
        rateLimitService.checkRateLimit("bucket-A", testKey, 1, Duration.ofMinutes(1));
        assertThrows(ApiException.class, () -> 
            rateLimitService.checkRateLimit("bucket-A", testKey, 1, Duration.ofMinutes(1))
        );
        
        // bucket-B should still allow requests
        assertDoesNotThrow(() -> 
            rateLimitService.checkRateLimit("bucket-B", testKey, 1, Duration.ofMinutes(1))
        );
    }

    @Test
    void shouldUseSeparateLimitsForDifferentKeys() {
        // Max out limit for user1
        rateLimitService.checkRateLimit("test-bucket", "user1", 1, Duration.ofMinutes(1));
        assertThrows(ApiException.class, () -> 
            rateLimitService.checkRateLimit("test-bucket", "user1", 1, Duration.ofMinutes(1))
        );
        
        // user2 should have separate limit
        assertDoesNotThrow(() -> 
            rateLimitService.checkRateLimit("test-bucket", "user2", 1, Duration.ofMinutes(1))
        );
    }

    @Test
    void shouldSetExpirationOnFirstRequest() throws InterruptedException {
        String testKey = "test-expiry-user";
        String redisKey = "fixpoint:ratelimit:test-bucket:" + testKey;
        
        // First request
        rateLimitService.checkRateLimit("test-bucket", testKey, 5, Duration.ofSeconds(2));
        
        // Key should exist with TTL
        Long ttl = redisTemplate.getExpire(redisKey);
        assertNotNull(ttl);
        assertTrue(ttl > 0 && ttl <= 2);
        
        // Wait for expiration
        Thread.sleep(2100);
        
        // Key should be gone
        assertFalse(Boolean.TRUE.equals(redisTemplate.hasKey(redisKey)));
        
        // Should allow requests again
        assertDoesNotThrow(() -> 
            rateLimitService.checkRateLimit("test-bucket", testKey, 5, Duration.ofSeconds(2))
        );
    }
}
