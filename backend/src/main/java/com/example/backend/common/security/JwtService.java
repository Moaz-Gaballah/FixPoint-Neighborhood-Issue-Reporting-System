package com.example.backend.common.security;

import com.example.backend.user.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Creates and verifies JWT tokens used for authentication.
 * <p>
 * Tokens contain the user ID as the subject and the user role as a claim.
 */
@Service
public class JwtService {

    private final SecretKey key;
    private final Duration lifetime;

    public JwtService(@Value("${fixpoint.jwt.secret}") String secret,
                      @Value("${fixpoint.jwt.ttl-minutes}") Long ttlMinutes) {
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 characters long");
        }
        this.key = Keys.hmacShaKeyFor(bytes);
        this.lifetime = Duration.ofMinutes(ttlMinutes);
    }

    /**
     * Creates a signed JWT token containing the user's ID and role.
     *
     * @param user the user to create a token for
     * @return the signed JWT token string
     */
    public String createToken(User user) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(user.getId().toString())
                .claim("role", user.getRole().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(lifetime)))
                .signWith(key)
                .compact();
    }

    /**
     * Verifies the token signature and expiry date.
     *
     * @param token the JWT token to verify
     * @return the token claims payload
     * @throws io.jsonwebtoken.JwtException if the token is invalid or expired
     */
    public Claims readToken(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }

    /**
     * Returns the token lifetime in seconds.
     *
     * @return the lifetime in seconds
     */
    public long getLifetimeSeconds() {
        return lifetime.toSeconds();
    }
}
