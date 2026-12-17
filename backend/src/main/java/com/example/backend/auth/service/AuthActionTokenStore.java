package com.example.backend.auth.service;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;

/**
 * Redis-backed store for single-use action tokens (email verification, password reset).
 * <p>
 * Tokens are stored as SHA-256 hashes with a TTL. Lua scripts are used for atomic
 * store-and-consume operations to prevent race conditions.
 */
@Service
public class AuthActionTokenStore {

    /**
     * The purpose of an action token.
     */
    public enum Purpose {
        EMAIL_VERIFICATION("email-verification"),
        PASSWORD_RESET("password-reset");

        private final String namespace;

        Purpose(String namespace) {
            this.namespace = namespace;
        }

        /**
         * Returns the Redis key prefix for token storage.
         *
         * @return the token key prefix
         */
        public String tokenPrefix() {
            return "auth:{" + namespace + "}:token:";
        }

        /**
         * Returns the Redis key prefix for user-to-token mapping.
         *
         * @return the user key prefix
         */
        public String userPrefix() {
            return "auth:{" + namespace + "}:user:";
        }
    }

    private static final DefaultRedisScript<String> STORE_TOKEN = new DefaultRedisScript<>("""
            local previous = redis.call('GET', KEYS[2])
            if previous then
              redis.call('DEL', ARGV[1] .. previous)
            end
            redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
            redis.call('SET', KEYS[2], ARGV[4], 'EX', ARGV[3])
            return 'OK'
            """, String.class);

    private static final DefaultRedisScript<String> CONSUME_TOKEN = new DefaultRedisScript<>("""
            local userId = redis.call('GET', KEYS[1])
            if userId then
              redis.call('DEL', KEYS[1])
              local tokenHash = string.sub(KEYS[1], string.len(ARGV[1]) + 1)
              local userKey = ARGV[2] .. userId
              if redis.call('GET', userKey) == tokenHash then
                redis.call('DEL', userKey)
              end
            end
            return userId
            """, String.class);

    private final StringRedisTemplate redisTemplate;

    public AuthActionTokenStore(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * Stores an action token hash for a user with a given lifetime.
     * <p>
     * Uses a Lua script for atomicity: any previous token for the same user and purpose
     * is deleted before storing the new one.
     *
     * @param purpose   the token purpose
     * @param tokenHash the SHA-256 hash of the raw token
     * @param userId    the ID of the user
     * @param lifetime  how long the token is valid
     */
    public void store(Purpose purpose, String tokenHash, Long userId, Duration lifetime) {
        redisTemplate.execute(
                STORE_TOKEN,
                List.of(tokenKey(purpose, tokenHash), userKey(purpose, userId)),
                purpose.tokenPrefix(),
                userId.toString(),
                Long.toString(lifetime.toSeconds()),
                tokenHash);
    }

    /**
     * Consumes (validates and invalidates) an action token.
     * <p>
     * Uses a Lua script for atomicity: the token is deleted on success and the
     * associated user ID is returned.
     *
     * @param purpose   the token purpose
     * @param tokenHash the SHA-256 hash of the raw token
     * @return the user ID associated with the token, or null if not found/invalid
     */
    public String consume(Purpose purpose, String tokenHash) {
        return redisTemplate.execute(
                CONSUME_TOKEN,
                List.of(tokenKey(purpose, tokenHash)),
                purpose.tokenPrefix(),
                purpose.userPrefix());
    }

    private String tokenKey(Purpose purpose, String tokenHash) {
        return purpose.tokenPrefix() + tokenHash;
    }

    private String userKey(Purpose purpose, Long userId) {
        return purpose.userPrefix() + userId;
    }
}
