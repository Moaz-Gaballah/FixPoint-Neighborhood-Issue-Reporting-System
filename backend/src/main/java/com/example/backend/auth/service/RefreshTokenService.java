package com.example.backend.auth.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Optional;

/**
 * Redis-backed store for long-lived, rotating refresh tokens.
 * <p>
 * Raw tokens are random 256-bit values returned to the client once; only their
 * SHA-256 hashes are stored in Redis. Each user has at most one active refresh
 * token. Issuing a new token replaces the previous one, and rotating a token
 * atomically invalidates the old token and stores a fresh one. Superseded tokens
 * stay usable for a short grace window so concurrent tabs and late 401 responses
 * can complete a refresh without signing the user out.
 */
@Service
public class RefreshTokenService {

    /**
     * A newly issued refresh token and its lifetime in seconds.
     *
     * @param token           the raw refresh token
     * @param expiresInSeconds the token lifetime in seconds
     */
    public record IssuedRefreshToken(String token, long expiresInSeconds) {
    }

    /**
     * Result of rotating a refresh token: the owning user and the new token.
     *
     * @param userId          the user that owns the token
     * @param token           the new raw refresh token
     * @param expiresInSeconds the new token lifetime in seconds
     */
    public record RotatedRefreshToken(Long userId, String token, long expiresInSeconds) {
    }

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);
    private static final String TOKEN_PREFIX = "auth:refresh:token:";
    private static final String USER_PREFIX = "auth:refresh:user:";
    private static final int TOKEN_BYTES = 32;
    private static final long ROTATION_GRACE_SECONDS = 60;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private static final DefaultRedisScript<String> ISSUE_SCRIPT = new DefaultRedisScript<>("""
            local previous = redis.call('GET', KEYS[2])
            if previous then
              redis.call('EXPIRE', ARGV[1] .. previous, ARGV[5])
            end
            redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
            redis.call('SET', KEYS[2], ARGV[4], 'EX', ARGV[3])
            return ARGV[4]
            """, String.class);

    private static final DefaultRedisScript<String> ROTATE_SCRIPT = new DefaultRedisScript<>("""
            local userId = redis.call('GET', KEYS[1])
            if not userId then
              return nil
            end
            local userKey = ARGV[1] .. userId
            local current = redis.call('GET', userKey)
            if not current then
              redis.call('DEL', KEYS[1])
              return nil
            end
            -- Keep the presented token and the token it supersedes usable for a
            -- short grace window so concurrent tabs and late 401 responses can
            -- finish their refresh instead of ending the session.
            redis.call('EXPIRE', KEYS[1], ARGV[5])
            if current ~= ARGV[2] then
              redis.call('EXPIRE', ARGV[1] .. current, ARGV[5])
            end
            redis.call('SET', KEYS[2], userId, 'EX', ARGV[4])
            redis.call('SET', userKey, ARGV[3], 'EX', ARGV[4])
            return userId
            """, String.class);

    private static final DefaultRedisScript<Long> REVOKE_SCRIPT = new DefaultRedisScript<>("""
            local userId = redis.call('GET', KEYS[1])
            if not userId then
              return 0
            end
            redis.call('DEL', KEYS[1])
            local userKey = ARGV[1] .. userId
            if redis.call('GET', userKey) == ARGV[2] then
              redis.call('DEL', userKey)
            end
            return 1
            """, Long.class);

    private static final DefaultRedisScript<Long> REVOKE_USER_SCRIPT = new DefaultRedisScript<>("""
            local current = redis.call('GET', KEYS[1])
            if current then
              redis.call('DEL', KEYS[1], ARGV[1] .. current)
            end
            return 1
            """, Long.class);

    private final StringRedisTemplate redisTemplate;
    private final Duration lifetime;

    /**
     * Constructs a {@link RefreshTokenService}.
     *
     * @param redisTemplate Redis template used to store hashed tokens
     * @param ttlDays       refresh token lifetime in days
     */
    public RefreshTokenService(
            StringRedisTemplate redisTemplate,
            @Value("${fixpoint.auth.refresh-token-ttl-days:30}") long ttlDays) {
        if (ttlDays <= 0) {
            throw new IllegalStateException("fixpoint.auth.refresh-token-ttl-days must be positive");
        }
        this.redisTemplate = redisTemplate;
        this.lifetime = Duration.ofDays(ttlDays);
    }

    /**
     * Returns the configured refresh token lifetime in seconds.
     *
     * @return the lifetime in seconds
     */
    public long getLifetimeSeconds() {
        return lifetime.toSeconds();
    }

    /**
     * Issues a new refresh token for the given user.
     * <p>
     * Any previously issued refresh token for the same user is invalidated.
     *
     * @param userId the ID of the user
     * @return the raw refresh token and its lifetime
     */
    public IssuedRefreshToken issue(Long userId) {
        if (userId == null) {
            throw new IllegalStateException("Cannot issue a refresh token without a user id");
        }
        String rawToken = generateToken();
        String hash = hash(rawToken);
        long ttlSeconds = lifetime.toSeconds();
        redisTemplate.execute(
                ISSUE_SCRIPT,
                List.of(tokenKey(hash), userKey(userId)),
                TOKEN_PREFIX,
                userId.toString(),
                Long.toString(ttlSeconds),
                hash,
                Long.toString(ROTATION_GRACE_SECONDS));
        return new IssuedRefreshToken(rawToken, ttlSeconds);
    }

    /**
     * Rotates a refresh token, invalidating the old token and issuing a new one.
     * <p>
     * The previous token remains usable for a short grace window so parallel
     * refreshes from other tabs or late 401 responses do not end the session.
     *
     * @param rawToken the raw refresh token presented by the client
     * @return the owning user ID and the new refresh token, or empty if the token
     *         is unknown, expired, already rotated outside the grace window, or
     *         the user session has been revoked
     */
    public Optional<RotatedRefreshToken> rotate(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return Optional.empty();
        }
        String oldHash = hash(rawToken);
        String newRawToken = generateToken();
        String newHash = hash(newRawToken);
        long ttlSeconds = lifetime.toSeconds();
        String userId = redisTemplate.execute(
                ROTATE_SCRIPT,
                List.of(tokenKey(oldHash), tokenKey(newHash)),
                USER_PREFIX,
                oldHash,
                newHash,
                Long.toString(ttlSeconds),
                Long.toString(ROTATION_GRACE_SECONDS));
        if (userId == null || userId.isBlank()) {
            return Optional.empty();
        }
        try {
            return Optional.of(new RotatedRefreshToken(Long.valueOf(userId), newRawToken, ttlSeconds));
        } catch (NumberFormatException ex) {
            return Optional.empty();
        }
    }

    /**
     * Revokes a refresh token if it is still the active token for its user.
     *
     * @param rawToken the raw refresh token to revoke
     */
    public void revoke(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        String hash = hash(rawToken);
        try {
            redisTemplate.execute(REVOKE_SCRIPT, List.of(tokenKey(hash)), USER_PREFIX, hash);
        } catch (RuntimeException ex) {
            log.warn("Could not revoke refresh token: {}", ex.getMessage());
        }
    }

    /**
     * Revokes the active refresh token for a user.
     *
     * @param userId the ID of the user
     */
    public void revokeAllForUser(Long userId) {
        if (userId == null) {
            return;
        }
        try {
            redisTemplate.execute(REVOKE_USER_SCRIPT, List.of(userKey(userId)), TOKEN_PREFIX);
        } catch (RuntimeException ex) {
            log.warn("Could not revoke refresh tokens for user {}: {}", userId, ex.getMessage());
        }
    }

    private String generateToken() {
        byte[] randomBytes = new byte[TOKEN_BYTES];
        SECURE_RANDOM.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    private String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    private String tokenKey(String hash) {
        return TOKEN_PREFIX + hash;
    }

    private String userKey(Long userId) {
        return USER_PREFIX + userId;
    }
}
