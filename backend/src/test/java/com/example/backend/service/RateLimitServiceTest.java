package com.example.backend.service;

import com.example.backend.common.service.RateLimitService;

import com.example.backend.common.exception.RateLimitExceededException;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RateLimitServiceTest {

    @Test
    void redisPath_allowsUpToMaxAndThrowsWithRetryAfterWhenExceeded() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        @SuppressWarnings("unchecked")
        ValueOperations<String, String> ops = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);
        when(ops.increment("fixpoint:ratelimit:login:1.2.3.4")).thenReturn(1L, 2L, 3L);
        when(redis.getExpire("fixpoint:ratelimit:login:1.2.3.4")).thenReturn(42L);

        RateLimitService service = new RateLimitService(redis);
        assertDoesNotThrow(() -> service.checkRateLimit("login", "1.2.3.4", 2, Duration.ofMinutes(1)));
        assertDoesNotThrow(() -> service.checkRateLimit("login", "1.2.3.4", 2, Duration.ofMinutes(1)));

        RateLimitExceededException ex = assertThrows(
                RateLimitExceededException.class,
                () -> service.checkRateLimit("login", "1.2.3.4", 2, Duration.ofMinutes(1)));
        assertEquals(42L, ex.getRetryAfterSeconds());
        verify(redis).expire("fixpoint:ratelimit:login:1.2.3.4", Duration.ofMinutes(1));
    }

    @Test
    void fallbackPath_enforcesLimitWhenRedisThrows() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        when(redis.opsForValue()).thenThrow(new RuntimeException("Redis down"));

        RateLimitService service = new RateLimitService(redis);
        assertDoesNotThrow(() -> service.checkRateLimit("register", "9.9.9.9", 2, Duration.ofMinutes(1)));
        assertDoesNotThrow(() -> service.checkRateLimit("register", "9.9.9.9", 2, Duration.ofMinutes(1)));

        RateLimitExceededException ex = assertThrows(
                RateLimitExceededException.class,
                () -> service.checkRateLimit("register", "9.9.9.9", 2, Duration.ofMinutes(1)));
        assertTrue(ex.getRetryAfterSeconds() >= 1L);
    }
}
