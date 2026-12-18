package com.example.backend.auth.controller;

import com.example.backend.auth.dto.AuthResponse;
import com.example.backend.auth.dto.EmailRequest;
import com.example.backend.auth.dto.LoginRequest;
import com.example.backend.auth.dto.LogoutRequest;
import com.example.backend.auth.dto.RefreshRequest;
import com.example.backend.common.dto.MessageResponse;
import com.example.backend.auth.dto.RegisterRequest;
import com.example.backend.auth.dto.ResetPasswordRequest;
import com.example.backend.auth.dto.TokenRequest;
import com.example.backend.user.dto.UserResponse;
import com.example.backend.auth.service.AuthService;
import com.example.backend.common.service.InputSanitizer;
import com.example.backend.common.service.RateLimitService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.List;

/**
 * REST controller for authentication operations.
 * <p>
 * Exposes endpoints for user registration, email verification, password reset requests,
 * password reset execution, login, and retrieving the current user profile. Rate limiting
 * and client IP sanitization are applied to mutation endpoints.
 */
@RestController
@RequestMapping("/auth")
public class AuthController {
    private static final Logger log = LoggerFactory.getLogger(AuthController.class);
    private static final List<String> SESSION_COOKIE_NAMES = List.of("SESSION", "OAUTH_SESSION", "JSESSIONID");

    private final AuthService authService;
    private final RateLimitService rateLimitService;
    private final InputSanitizer sanitizer;

    /**
     * Constructs an {@link AuthController} with its dependencies.
     *
     * @param authService      service handling authentication business logic
     * @param rateLimitService service used to enforce per-endpoint rate limits
     * @param sanitizer        service used to extract and sanitize client input
     */
    public AuthController(AuthService authService, RateLimitService rateLimitService, InputSanitizer sanitizer) {
        this.authService = authService;
        this.rateLimitService = rateLimitService;
        this.sanitizer = sanitizer;
    }

    /**
     * Registers a new resident user account.
     * <p>
     * Applies rate limiting based on client IP before delegating to the auth service.
     *
     * @param request      the registration request (validated)
     * @param httpRequest  the current HTTP request (used to extract the client IP)
     * @return a {@link MessageResponse} indicating the result
     */
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse register(@Valid @RequestBody RegisterRequest request, HttpServletRequest httpRequest) {
        rateLimitService.checkRateLimit("auth-register", sanitizer.extractClientIp(httpRequest), 10, Duration.ofMinutes(1));
        return authService.register(request);
    }

    /**
     * Verifies a user's email using a verification token.
     *
     * @param request the token request containing the verification token
     * @return a {@link MessageResponse} indicating the result
     */
    @PostMapping("/verify-email")
    public MessageResponse verifyEmail(@Valid @RequestBody TokenRequest request) {
        return authService.verifyEmail(request.token());
    }

    /**
     * Resends the email verification link to an unverified user.
     * <p>
     * Applies rate limiting based on client IP.
     *
     * @param request      the email request
     * @param httpRequest  the current HTTP request (used to extract the client IP)
     * @return a {@link MessageResponse} indicating the result
     */
    @PostMapping("/resend-verification")
    public MessageResponse resendVerification(@Valid @RequestBody EmailRequest request, HttpServletRequest httpRequest) {
        rateLimitService.checkRateLimit("auth-resend", sanitizer.extractClientIp(httpRequest), 5, Duration.ofMinutes(5));
        return authService.resendVerification(request.email());
    }

    /**
     * Initiates a password reset for the given email address.
     * <p>
     * Applies rate limiting based on client IP.
     *
     * @param request      the email request
     * @param httpRequest  the current HTTP request (used to extract the client IP)
     * @return a {@link MessageResponse} indicating the result
     */
    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(@Valid @RequestBody EmailRequest request, HttpServletRequest httpRequest) {
        rateLimitService.checkRateLimit("auth-forgot", sanitizer.extractClientIp(httpRequest), 5, Duration.ofMinutes(5));
        return authService.requestPasswordReset(request.email());
    }

    /**
     * Resets a user's password using a password-reset token.
     *
     * @param request the reset-password request containing the token and new password
     * @return a {@link MessageResponse} indicating the result
     */
    @PostMapping("/reset-password")
    public MessageResponse resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        return authService.resetPassword(request);
    }

    /**
     * Authenticates a user and issues a JWT token.
     * <p>
     * Applies rate limiting based on client IP.
     *
     * @param request      the login request (validated)
     * @param httpRequest  the current HTTP request (used to extract the client IP)
     * @return an {@link AuthResponse} containing the access token and user info
     */
    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        rateLimitService.checkRateLimit("auth-login", sanitizer.extractClientIp(httpRequest), 15, Duration.ofMinutes(1));
        return authService.login(request);
    }

    /**
     * Refreshes an access token using a rotating refresh token.
     * <p>
     * Applies rate limiting based on client IP. The old refresh token is invalidated
     * and the response contains a new access token and a new refresh token.
     *
     * @param request     the refresh request containing the refresh token (validated)
     * @param httpRequest the current HTTP request (used to extract the client IP)
     * @return an {@link AuthResponse} containing the new access and refresh tokens
     */
    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest request, HttpServletRequest httpRequest) {
        rateLimitService.checkRateLimit("auth-refresh", sanitizer.extractClientIp(httpRequest), 30, Duration.ofMinutes(1));
        return authService.refresh(request.refreshToken());
    }

    /**
     * Revokes the refresh token, invalidates any server session, and clears session cookies.
     *
     * @param request      the logout request containing the refresh token (validated)
     * @param httpRequest  the current HTTP request
     * @param httpResponse the current HTTP response
     * @return a {@link MessageResponse} confirming sign-out
     */
    @PostMapping("/logout")
    public MessageResponse logout(
            @Valid @RequestBody LogoutRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        try {
            try {
                HttpSession session = httpRequest.getSession(false);
                if (session != null) {
                    session.invalidate();
                }
            } catch (RuntimeException ex) {
                log.warn("Ignoring error while invalidating HTTP session on logout: {}", ex.getMessage());
            }
            return authService.logout(request.refreshToken());
        } finally {
            boolean secure = httpRequest.isSecure();
            for (String cookieName : SESSION_COOKIE_NAMES) {
                clearSessionCookie(httpResponse, cookieName, secure);
            }
        }
    }

    private void clearSessionCookie(HttpServletResponse response, String name, boolean secure) {
        ResponseCookie cookie = ResponseCookie.from(name, "")
                .path("/")
                .maxAge(0)
                .httpOnly(true)
                .secure(secure)
                .sameSite("Lax")
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    /**
     * Retrieves the profile of the currently authenticated user.
     *
     * @param authentication the current Spring Security authentication
     * @return the {@link UserResponse} for the authenticated user
     */
    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        return authService.getCurrentUser(authentication.getName()); // getName() = the user id from the token
    }

}
