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



/** Creates and checks JWT tokens (the "login pass" the app sends with every request). */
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

    /** Makes a signed token that contains the user's id and role. */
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

    /** Checks the signature and the expiry date. Throws an exception if the token is bad. */
    public Claims readToken(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }

    /**
     * Get lifetime seconds.
     * @param lifetime.toSeconds( the lifetime.to seconds(
     * @return the get lifetime seconds result
     */
    public long getLifetimeSeconds() { return lifetime.toSeconds(); }
}
