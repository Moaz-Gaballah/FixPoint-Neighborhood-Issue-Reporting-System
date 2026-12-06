package com.example.backend.service;

import com.example.backend.auth.service.AuthActionTokenStore;
import com.example.backend.auth.service.EmailActionService;
import com.example.backend.user.service.UserService;

import com.example.backend.common.exception.ApiException;
import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EmailActionServiceTest {
    @Mock
    private AuthActionTokenStore tokenStore;

    @Mock
    private UserService userService;

    @Mock
    private JavaMailSender mailSender;

    private EmailActionService emailActionService;

    @BeforeEach
    void setUp() {
        emailActionService = new EmailActionService(
                tokenStore,
                userService,
                mailSender,
                "https://fixpoint.example",
                "noreply@fixpoint.example",
                24,
                60);
    }

    @Test
    void sendVerificationEmail_sendsLinkAndStoresHashedTokenInRedisWithExpiry() throws Exception {
        User user = new User("Alex Morgan", "alex@example.com", "password-hash", Role.RESIDENT);
        user.setId(42L);
        ArgumentCaptor<SimpleMailMessage> messageCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);

        emailActionService.sendVerificationEmail(user);

        verify(mailSender).send(messageCaptor.capture());
        String rawToken = tokenFrom(messageCaptor.getValue().getText(), "https://fixpoint.example/verify-email?token=");

        assertEquals("alex@example.com", messageCaptor.getValue().getTo()[0]);
        verify(tokenStore).store(
                AuthActionTokenStore.Purpose.EMAIL_VERIFICATION,
                hash(rawToken),
                42L,
                Duration.ofHours(24));
    }

    @Test
    void sendPasswordResetEmail_storesHashedTokenSeparatelyFromVerification() throws Exception {
        User user = new User("Alex Morgan", "alex@example.com", "password-hash", Role.RESIDENT);
        user.setId(42L);
        ArgumentCaptor<SimpleMailMessage> messageCaptor = ArgumentCaptor.forClass(SimpleMailMessage.class);

        emailActionService.sendPasswordResetEmail(user);

        verify(mailSender).send(messageCaptor.capture());
        String rawToken = tokenFrom(messageCaptor.getValue().getText(), "https://fixpoint.example/reset-password?token=");
        verify(tokenStore).store(
                AuthActionTokenStore.Purpose.PASSWORD_RESET,
                hash(rawToken),
                42L,
                Duration.ofMinutes(60));
    }

    @Test
    void consumeToken_returnsUserWhenRedisStillHoldsTheToken() throws Exception {
        User user = new User("Alex Morgan", "alex@example.com", "password-hash", Role.RESIDENT);
        when(tokenStore.consume(AuthActionTokenStore.Purpose.PASSWORD_RESET, hash("raw-token"))).thenReturn("42");
        when(userService.getById(42L)).thenReturn(user);

        User consumed = emailActionService.consumeToken("raw-token", AuthActionTokenStore.Purpose.PASSWORD_RESET);

        assertEquals(user, consumed);
    }

    @Test
    void consumeMissingOrExpiredToken_rejectsIt() {
        when(tokenStore.consume(AuthActionTokenStore.Purpose.EMAIL_VERIFICATION, hashUnchecked("missing")))
                .thenReturn(null);

        ApiException exception = assertThrows(
                ApiException.class,
                () -> emailActionService.consumeToken("missing", AuthActionTokenStore.Purpose.EMAIL_VERIFICATION));

        assertEquals(400, exception.getStatus().value());
    }

    private String tokenFrom(String messageBody, String linkPrefix) {
        int tokenStart = messageBody.indexOf(linkPrefix) + linkPrefix.length();
        return messageBody.substring(tokenStart, messageBody.indexOf('\n', tokenStart));
    }

    private String hash(String token) throws Exception {
        return hashUnchecked(token);
    }

    private String hashUnchecked(String token) {
        try {
            byte[] digest = java.security.MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }
}
