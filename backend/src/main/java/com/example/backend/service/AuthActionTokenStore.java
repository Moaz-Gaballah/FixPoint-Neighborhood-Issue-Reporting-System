package com.example.backend.service;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;

@Service
public class AuthActionTokenStore {
    public enum Purpose {
        EMAIL_VERIFICATION("email-verification"),
        PASSWORD_RESET("password-reset");

        private final String namespace;

        Purpose(String namespace) {
            this.namespace = namespace;
        }

        public String tokenPrefix() {
            return "auth:{" + namespace + "}:token:";
        }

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

    public void store(Purpose purpose, String tokenHash, Long userId, Duration lifetime) {
        redisTemplate.execute(
                STORE_TOKEN,
                List.of(tokenKey(purpose, tokenHash), userKey(purpose, userId)),
                purpose.tokenPrefix(),
                userId.toString(),
                Long.toString(lifetime.toSeconds()),
                tokenHash);
    }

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
