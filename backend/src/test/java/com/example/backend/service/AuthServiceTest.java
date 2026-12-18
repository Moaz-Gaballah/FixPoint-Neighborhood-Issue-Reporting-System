package com.example.backend.service;

import com.example.backend.auth.service.AuthActionTokenStore;
import com.example.backend.auth.service.AuthService;
import com.example.backend.auth.service.EmailActionService;
import com.example.backend.auth.service.RefreshTokenService;
import com.example.backend.user.service.UserService;

import com.example.backend.auth.dto.AuthResponse;
import com.example.backend.auth.dto.LoginRequest;
import com.example.backend.common.dto.MessageResponse;
import com.example.backend.auth.dto.RegisterRequest;
import com.example.backend.auth.dto.ResetPasswordRequest;
import com.example.backend.common.exception.ApiException;
import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.common.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.lang.reflect.Field;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AuthServiceTest {

    @Mock
    private UserService userService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private EmailActionService emailActionService;

    @Mock
    private RefreshTokenService refreshTokenService;

    @InjectMocks
    private AuthService authService;

    private static final String FAKE_HASH = "fake-hash";
    private static final String RAW_PASSWORD = "password123";
    private static final String ENCODED_PASSWORD = "encoded-pass";
    private static final String JWT_TOKEN = "jwt-token";

    @BeforeEach
    void setUp() throws Exception {
        Field f = AuthService.class.getDeclaredField("fakeHash");
        f.setAccessible(true);
        f.set(authService, FAKE_HASH);
        when(refreshTokenService.issue(any())).thenReturn(
                new RefreshTokenService.IssuedRefreshToken("refresh-token", 2592000L));
    }

    @Test
    void register_createsUserAndSendsVerificationEmail() {
        RegisterRequest req = new RegisterRequest("John Doe", "john@example.com", RAW_PASSWORD, "555-1234");
        User user = new User(req.fullName(), req.email(), ENCODED_PASSWORD, Role.RESIDENT);

        when(userService.createUser(any(), any(), any(), any(), any(), any()))
                .thenReturn(user);
        MessageResponse response = authService.register(req);

        assertNotNull(response);
        assertEquals("Check your email for a link to verify your account.", response.message());
        verify(emailActionService).sendVerificationEmail(user);
        verify(userService).createUser(
                eq(req.fullName()), eq(req.email()), eq(req.password()), eq(req.phone()), eq(req.governorate()), eq(Role.RESIDENT));
    }

    @Test
    void register_withGovernorate_createsUserAndSendsVerificationEmail() {
        RegisterRequest req = new RegisterRequest("Jane Doe", "jane@example.com", RAW_PASSWORD, "01012345678", "Cairo");
        User user = new User(req.fullName(), req.email(), ENCODED_PASSWORD, Role.RESIDENT);
        user.setGovernorate("Cairo");
        user.setPhone("01012345678");

        when(userService.createUser(any(), any(), any(), any(), any(), any()))
                .thenReturn(user);
        MessageResponse response = authService.register(req);

        assertNotNull(response);
        assertEquals("Check your email for a link to verify your account.", response.message());
        verify(userService).createUser(
                eq("Jane Doe"), eq("jane@example.com"), eq(RAW_PASSWORD), eq("01012345678"), eq("Cairo"), eq(Role.RESIDENT));
    }

    @Test
    void register_existingUnverifiedUser_resendsVerificationInsteadOfCreatingAnotherAccount() {
        RegisterRequest request = new RegisterRequest("Alex Morgan", "alex@example.com", RAW_PASSWORD, "555-1234");
        User user = new User(request.fullName(), request.email(), ENCODED_PASSWORD, Role.RESIDENT);
        when(userService.findByEmail(request.email())).thenReturn(Optional.of(user));

        MessageResponse response = authService.register(request);

        assertEquals("Check your email for a link to verify your account.", response.message());
        verify(userService, never()).createUser(any(), any(), any(), any(), any(), any());
        verify(emailActionService).sendVerificationEmail(user);
    }

    @Test
    void register_existingVerifiedUser_throwsConflict() {
        RegisterRequest request = new RegisterRequest("Alex Morgan", "alex@example.com", RAW_PASSWORD, "555-1234");
        User user = new User(request.fullName(), request.email(), ENCODED_PASSWORD, Role.RESIDENT);
        user.setEmailVerified(true);
        when(userService.findByEmail(request.email())).thenReturn(Optional.of(user));

        ApiException exception = assertThrows(ApiException.class, () -> authService.register(request));

        assertEquals(HttpStatus.CONFLICT, exception.getStatus());
        verify(emailActionService, never()).sendVerificationEmail(any());
    }

    @Test
    void login_successful() {
        LoginRequest req = new LoginRequest("john@example.com", RAW_PASSWORD);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(true);
        user.setEmailVerified(true);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(true);
        when(jwtService.createToken(user)).thenReturn(JWT_TOKEN);
        when(jwtService.getLifetimeSeconds()).thenReturn(900L);

        AuthResponse response = authService.login(req);

        assertNotNull(response);
        assertEquals(JWT_TOKEN, response.token());
        assertEquals("refresh-token", response.refreshToken());
        assertEquals(2592000L, response.refreshExpiresInSeconds());
    }

    @Test
    void login_wrongPassword_throws401() {
        LoginRequest req = new LoginRequest("john@example.com", RAW_PASSWORD);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(true);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    @Test
    void login_userNotFound_throws401() {
        LoginRequest req = new LoginRequest("nobody@example.com", RAW_PASSWORD);

        when(userService.findByEmail(req.email())).thenReturn(Optional.empty());
        when(passwordEncoder.matches(RAW_PASSWORD, FAKE_HASH)).thenReturn(false);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
    }

    @Test
    void login_inactiveUser_throws403WithDeactivatedMessage() {
        LoginRequest req = new LoginRequest("inactive@example.com", RAW_PASSWORD);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(false);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        assertEquals("Your account has been deactivated. Please contact an administrator.", ex.getMessage());
    }

    @Test
    void login_roleMatch_successful() {
        LoginRequest req = new LoginRequest("user@example.com", RAW_PASSWORD, "USER", false);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(true);
        user.setEmailVerified(true);
        user.setRole(Role.RESIDENT);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(true);
        when(jwtService.createToken(user)).thenReturn(JWT_TOKEN);
        when(jwtService.getLifetimeSeconds()).thenReturn(900L);

        AuthResponse response = authService.login(req);

        assertNotNull(response);
        assertEquals(JWT_TOKEN, response.token());
        assertEquals("refresh-token", response.refreshToken());
    }

    @Test
    void login_roleMismatch_throws403() {
        LoginRequest req = new LoginRequest("user@example.com", RAW_PASSWORD, "SYSTEM_ADMIN", false);

        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(true);
        user.setEmailVerified(true);
        user.setRole(Role.RESIDENT);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void login_unverifiedEmail_throws403() {
        LoginRequest req = new LoginRequest("user@example.com", RAW_PASSWORD);
        User user = new User();
        user.setPasswordHash(ENCODED_PASSWORD);
        user.setIsActive(true);

        when(userService.findByEmail(req.email())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(RAW_PASSWORD, ENCODED_PASSWORD)).thenReturn(true);

        ApiException ex = assertThrows(ApiException.class, () -> authService.login(req));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        assertEquals("Verify your email before logging in.", ex.getMessage());
    }

    @Test
    void verifyEmail_marksTheAccountAsVerified() {
        User user = new User();
        when(emailActionService.consumeToken("valid-token", AuthActionTokenStore.Purpose.EMAIL_VERIFICATION))
                .thenReturn(user);

        MessageResponse response = authService.verifyEmail("valid-token");

        assertEquals("Your email has been verified. You can now log in.", response.message());
        assertEquals(true, user.isEmailVerified());
        verify(userService).save(user);
    }

    @Test
    void resetPassword_consumesResetTokenAndStoresEncodedPassword() {
        User user = new User();
        user.setId(9L);
        when(emailActionService.consumeToken("valid-token", AuthActionTokenStore.Purpose.PASSWORD_RESET))
                .thenReturn(user);
        when(passwordEncoder.encode("new-password")).thenReturn("new-encoded-password");

        MessageResponse response = authService.resetPassword(new ResetPasswordRequest("valid-token", "new-password"));

        assertEquals("Your password has been reset. You can now log in.", response.message());
        assertEquals("new-encoded-password", user.getPasswordHash());
        verify(userService).save(user);
        verify(refreshTokenService).revokeAllForUser(9L);
    }

    @Test
    void refresh_rotatesTokenAndReturnsNewAccessToken() {
        User user = new User("Active User", "active@example.com", ENCODED_PASSWORD, Role.RESIDENT);
        user.setId(7L);
        user.setIsActive(true);
        user.setEmailVerified(true);

        when(refreshTokenService.rotate("old-refresh-token")).thenReturn(Optional.of(
                new RefreshTokenService.RotatedRefreshToken(7L, "new-refresh-token", 2592000L)));
        when(userService.getById(7L)).thenReturn(user);
        when(jwtService.createToken(user)).thenReturn("new-access-token");
        when(jwtService.getLifetimeSeconds()).thenReturn(900L);

        AuthResponse response = authService.refresh("old-refresh-token");

        assertEquals("new-access-token", response.accessToken());
        assertEquals("new-refresh-token", response.refreshToken());
        assertEquals(900L, response.expiresInSeconds());
        assertEquals(2592000L, response.refreshExpiresInSeconds());
        assertEquals("active@example.com", response.userResponse().email());
        verify(refreshTokenService).rotate("old-refresh-token");
    }

    @Test
    void refresh_unknownToken_throws401() {
        when(refreshTokenService.rotate("bad-refresh-token")).thenReturn(Optional.empty());

        ApiException exception = assertThrows(ApiException.class,
                () -> authService.refresh("bad-refresh-token"));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatus());
        assertEquals("Your session has expired. Please log in again.", exception.getMessage());
    }

    @Test
    void refresh_inactiveUser_revokesTokensAndThrows401() {
        User user = new User("Disabled User", "disabled@example.com", ENCODED_PASSWORD, Role.RESIDENT);
        user.setId(8L);
        user.setIsActive(false);

        when(refreshTokenService.rotate("refresh-token")).thenReturn(Optional.of(
                new RefreshTokenService.RotatedRefreshToken(8L, "unused-new-refresh", 2592000L)));
        when(userService.getById(8L)).thenReturn(user);

        ApiException exception = assertThrows(ApiException.class, () -> authService.refresh("refresh-token"));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatus());
        verify(refreshTokenService).revokeAllForUser(8L);
    }

    @Test
    void logout_revokesRefreshToken() {
        MessageResponse response = authService.logout("refresh-token");

        assertEquals("Signed out.", response.message());
        verify(refreshTokenService).revoke("refresh-token");
    }

    @Test
    void requestPasswordReset_returnsSameMessageForUnknownEmail() {
        when(userService.findByEmail("missing@example.com")).thenReturn(Optional.empty());

        MessageResponse response = authService.requestPasswordReset("missing@example.com");

        assertEquals("If an account exists for that email, a password reset link is on its way.",
                response.message());
        verify(emailActionService, never()).sendPasswordResetEmail(any());
    }

    @Test
    void resendVerification_returnsSameMessageForUnknownEmail() {
        when(userService.findByEmail("missing@example.com")).thenReturn(Optional.empty());

        MessageResponse response = authService.resendVerification("missing@example.com");

        assertEquals("If an unverified account exists for that email, a verification link is on its way.",
                response.message());
        verify(emailActionService, never()).sendVerificationEmail(any());
    }
}
