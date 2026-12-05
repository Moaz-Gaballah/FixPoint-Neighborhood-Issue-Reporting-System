package com.example.backend.auth.service;

import com.example.backend.user.service.UserService;

import com.example.backend.common.exception.ApiException;
import com.example.backend.user.model.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;

@Service
public class EmailActionService {
    private final AuthActionTokenStore tokenStore;
    private final UserService userService;
    private final JavaMailSender mailSender;
    private final String frontendUrl;
    private final String mailFrom;
    private final Duration verificationTokenLifetime;
    private final Duration passwordResetTokenLifetime;
    private final SecureRandom secureRandom = new SecureRandom();

    public EmailActionService(
            AuthActionTokenStore tokenStore,
            UserService userService,
            JavaMailSender mailSender,
            @Value("${fixpoint.frontend-url}") String frontendUrl,
            @Value("${fixpoint.mail-from}") String mailFrom,
            @Value("${fixpoint.auth.verification-token-ttl-hours}") long verificationTokenTtlHours,
            @Value("${fixpoint.auth.password-reset-token-ttl-minutes}") long passwordResetTokenTtlMinutes) {
        this.tokenStore = tokenStore;
        this.userService = userService;
        this.mailSender = mailSender;
        this.frontendUrl = frontendUrl;
        this.mailFrom = mailFrom;
        this.verificationTokenLifetime = Duration.ofHours(verificationTokenTtlHours);
        this.passwordResetTokenLifetime = Duration.ofMinutes(passwordResetTokenTtlMinutes);
    }

    /**
     * Send verification email.
     * @param user the user
     */
    public void sendVerificationEmail(User user) {
        String token = storeToken(user, AuthActionTokenStore.Purpose.EMAIL_VERIFICATION, verificationTokenLifetime);
        String link = createLink("/verify-email", token);
        send(user.getEmail(), "Verify your Fixpoint account",
                "Hello " + user.getFullName() + ",\n\n"
                        + "Verify your email address to activate your Fixpoint account:\n"
                        + link + "\n\nThis link expires in "
                        + verificationTokenLifetime.toHours() + " hours.");
    }

    /**
     * Send password reset email.
     * @param user the user
     */
    public void sendPasswordResetEmail(User user) {
        String token = storeToken(user, AuthActionTokenStore.Purpose.PASSWORD_RESET, passwordResetTokenLifetime);
        String link = createLink("/reset-password", token);
        send(user.getEmail(), "Reset your Fixpoint password",
                "Hello " + user.getFullName() + ",\n\n"
                        + "Use the link below to choose a new password:\n"
                        + link + "\n\nThis link expires in "
                        + passwordResetTokenLifetime.toMinutes() + " minutes. "
                        + "If you did not request this, you can ignore this email.");
    }

    /**
     * Consume token.
     * @param rawToken the raw token
     * @param purpose the purpose
     * @return the consume token result
     */
    public User consumeToken(String rawToken, AuthActionTokenStore.Purpose purpose) {
        String userId = tokenStore.consume(purpose, hash(rawToken));
        if (userId == null) {
            throw invalidToken();
        }
        try {
            return userService.getById(Long.valueOf(userId));
        } catch (NumberFormatException exception) {
            throw invalidToken();
        }
    }

    private String storeToken(User user, AuthActionTokenStore.Purpose purpose, Duration lifetime) {
        String rawToken = newRawToken();
        tokenStore.store(purpose, hash(rawToken), user.getId(), lifetime);
        return rawToken;
    }

    private String newRawToken() {
        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    private String createLink(String path, String token) {
        String baseUrl = frontendUrl.replaceAll("/+$", "");
        return UriComponentsBuilder.fromUriString(baseUrl)
                .path(path)
                .queryParam("token", token)
                .build()
                .encode()
                .toUriString();
    }

    private void send(String recipient, String subject, String body) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(recipient);
        message.setSubject(subject);
        message.setText(body);
        mailSender.send(message);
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

    private ApiException invalidToken() {
        return new ApiException(HttpStatus.BAD_REQUEST, "This link is invalid or has expired.");
    }
}
