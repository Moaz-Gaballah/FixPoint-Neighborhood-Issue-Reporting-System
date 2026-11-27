package com.example.backend.service;

import com.example.backend.exception.ApiException;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:ratelimit-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false",
        "spring.security.oauth2.client.registration.google.client-id=test-client-id",
        "spring.security.oauth2.client.registration.google.client-secret=test-client-secret",
        "spring.security.oauth2.client.registration.google.scope=email,profile",
        "fixpoint.jwt.secret=test-only-secret-value-must-be-32-chars-long",
        "fixpoint.jwt.ttl-minutes=15",
        "fixpoint.cors.allowed-origins=http://localhost:4200",
        "fixpoint.admin.email=admin@test.example",
        "fixpoint.admin.password=",
        "fixpoint.reports.duplicate-radius-meters=100",
        "fixpoint.reports.upload-dir=target/test-uploads",
        "management.health.mail.enabled=false",
        "spring.session.store-type=none"
})
class RateLimitServiceTest {

    private static Process redisProcess;
    private static int redisPort;

    @MockitoBean
    private JavaMailSender mailSender;

    @Autowired
    private RateLimitService rateLimitService;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @DynamicPropertySource
    static void configureRedis(DynamicPropertyRegistry registry) {
        startRedis();
        registry.add("spring.data.redis.host", () -> "127.0.0.1");
        registry.add("spring.data.redis.port", () -> redisPort);
        registry.add("spring.data.redis.repositories.enabled", () -> false);
    }

    @AfterAll
    static void stopRedis() throws InterruptedException {
        if (redisProcess != null) {
            redisProcess.destroy();
            if (!redisProcess.waitFor(5, TimeUnit.SECONDS)) {
                redisProcess.destroyForcibly();
            }
        }
    }

    @BeforeEach
    void cleanup() {
        var keys = redisTemplate.keys("fixpoint:ratelimit:test-*");
        if (keys != null && !keys.isEmpty()) {
            redisTemplate.delete(keys);
        }
        // Also clean bucket-A, bucket-B and user1/user2 keys used in tests
        var extra = redisTemplate.keys("fixpoint:ratelimit:bucket-*");
        if (extra != null && !extra.isEmpty()) {
            redisTemplate.delete(extra);
        }
    }

    // ── Tests ────────────────────────────────────────────────────────────────

    @Test
    void shouldAllowRequestsUnderLimit() {
        String testKey = "test-user-123";
        assertDoesNotThrow(() ->
            rateLimitService.checkRateLimit("test-bucket", testKey, 3, Duration.ofMinutes(1)));
        assertDoesNotThrow(() ->
            rateLimitService.checkRateLimit("test-bucket", testKey, 3, Duration.ofMinutes(1)));
        assertDoesNotThrow(() ->
            rateLimitService.checkRateLimit("test-bucket", testKey, 3, Duration.ofMinutes(1)));
    }

    @Test
    void shouldBlockRequestsOverLimit() {
        String testKey = "test-user-456";
        rateLimitService.checkRateLimit("test-bucket", testKey, 2, Duration.ofMinutes(1));
        rateLimitService.checkRateLimit("test-bucket", testKey, 2, Duration.ofMinutes(1));

        ApiException exception = assertThrows(ApiException.class, () ->
            rateLimitService.checkRateLimit("test-bucket", testKey, 2, Duration.ofMinutes(1)));

        assertEquals(HttpStatus.TOO_MANY_REQUESTS, exception.getStatus());
        assertTrue(exception.getMessage().contains("Too many requests"));
    }

    @Test
    void shouldUseSeparateBucketsForDifferentActions() {
        String testKey = "test-user-789";
        rateLimitService.checkRateLimit("bucket-A", testKey, 1, Duration.ofMinutes(1));
        assertThrows(ApiException.class, () ->
            rateLimitService.checkRateLimit("bucket-A", testKey, 1, Duration.ofMinutes(1)));

        // bucket-B is independent — should still allow one request
        assertDoesNotThrow(() ->
            rateLimitService.checkRateLimit("bucket-B", testKey, 1, Duration.ofMinutes(1)));
    }

    @Test
    void shouldUseSeparateLimitsForDifferentKeys() {
        rateLimitService.checkRateLimit("test-bucket", "test-user1", 1, Duration.ofMinutes(1));
        assertThrows(ApiException.class, () ->
            rateLimitService.checkRateLimit("test-bucket", "test-user1", 1, Duration.ofMinutes(1)));

        // Different key — independent counter
        assertDoesNotThrow(() ->
            rateLimitService.checkRateLimit("test-bucket", "test-user2", 1, Duration.ofMinutes(1)));
    }

    @Test
    void shouldSetExpirationOnFirstRequest() throws InterruptedException {
        String testKey = "test-expiry-user";
        String redisKey = "fixpoint:ratelimit:test-bucket:" + testKey;

        rateLimitService.checkRateLimit("test-bucket", testKey, 5, Duration.ofSeconds(2));

        Long ttl = redisTemplate.getExpire(redisKey);
        assertNotNull(ttl);
        assertTrue(ttl > 0 && ttl <= 2, "TTL should be between 1 and 2 seconds");

        Thread.sleep(2200);

        assertFalse(Boolean.TRUE.equals(redisTemplate.hasKey(redisKey)), "Key should have expired");
        assertDoesNotThrow(() ->
            rateLimitService.checkRateLimit("test-bucket", testKey, 5, Duration.ofSeconds(2)));
    }

    // ── Infrastructure ───────────────────────────────────────────────────────

    private static synchronized void startRedis() {
        if (redisProcess != null && redisProcess.isAlive()) {
            return;
        }
        try (ServerSocket socket = new ServerSocket(0)) {
            redisPort = socket.getLocalPort();
        } catch (IOException ex) {
            throw new IllegalStateException("Could not reserve a port for Redis test", ex);
        }
        try {
            redisProcess = new ProcessBuilder(
                    "redis-server",
                    "--bind", "127.0.0.1",
                    "--port", Integer.toString(redisPort),
                    "--protected-mode", "no",
                    "--save", "",
                    "--appendonly", "no")
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD)
                    .start();
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
            while (System.nanoTime() < deadline) {
                if (redisRespondsToPing()) return;
                Thread.sleep(50);
            }
            throw new IllegalStateException("Redis did not start in time");
        } catch (Exception ex) {
            throw new IllegalStateException("Could not start redis-server", ex);
        }
    }

    private static boolean redisRespondsToPing() {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress("127.0.0.1", redisPort), 100);
            socket.getOutputStream().write("*1\r\n$4\r\nPING\r\n".getBytes(StandardCharsets.US_ASCII));
            byte[] response = new byte[7];
            return socket.getInputStream().read(response) == response.length
                    && "+PONG\r\n".equals(new String(response, StandardCharsets.US_ASCII));
        } catch (IOException ex) {
            return false;
        }
    }
}
