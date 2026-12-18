package com.example.backend.auth.service;

import com.example.backend.user.service.UserService;

import com.example.backend.auth.dto.AuthResponse;
import com.example.backend.auth.dto.LoginRequest;
import com.example.backend.common.dto.MessageResponse;
import com.example.backend.auth.dto.RegisterRequest;
import com.example.backend.auth.dto.ResetPasswordRequest;
import com.example.backend.user.dto.UserResponse;
import com.example.backend.common.exception.ApiException;
import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;
import com.example.backend.common.security.JwtService;
import com.example.backend.auth.security.LoginRoleMatcher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/**
 * Service for authentication operations.
 * <p>
 * Handles user registration, email verification, password reset requests and execution,
 * login, and current-user lookup. Uses a fake hash for non-existent users during login
 * to prevent timing attacks.
 */
@Service
public class AuthService {
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserService userService;
    private final EmailActionService emailActionService;
    private final RefreshTokenService refreshTokenService;
    private final String fakeHash;

    public AuthService(
            UserService userService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailActionService emailActionService,
            RefreshTokenService refreshTokenService) {
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailActionService = emailActionService;
        this.refreshTokenService = refreshTokenService;
        this.fakeHash = passwordEncoder.encode("fake-password");
    }

    private AuthResponse buildResponse(User user) {
        RefreshTokenService.IssuedRefreshToken refreshToken = refreshTokenService.issue(user.getId());
        return buildResponse(user, refreshToken.token(), refreshToken.expiresInSeconds());
    }

    private AuthResponse buildResponse(User user, String refreshToken, long refreshExpiresInSeconds) {
        return new AuthResponse(
                jwtService.createToken(user),
                "Bearer",
                jwtService.getLifetimeSeconds(),
                refreshToken,
                refreshExpiresInSeconds,
                UserResponse.from(user));
    }

    /**
     * Registers a new resident user account.
     * <p>
     * If an inactive, unverified account already exists for the email, a verification
     * email is resent. Otherwise a new user is created with the RESIDENT role.
     *
     * @param request the registration request (validated)
     * @return a {@link MessageResponse} indicating the result
     */
    @Transactional
    public MessageResponse register(RegisterRequest request) {
        Optional<User> existing = userService.findByEmail(request.email());
        if (existing.isPresent()) {
            User user = existing.get();
            if (!user.isActive() || user.isEmailVerified()) {
                throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
            }
            emailActionService.sendVerificationEmail(user);
            return new MessageResponse("Check your email for a link to verify your account.");
        }

        User user = userService.createUser(request.fullName(), request.email(), request.password(),
                request.phone(), request.governorate(), Role.RESIDENT);
        emailActionService.sendVerificationEmail(user);
        return new MessageResponse("Check your email for a link to verify your account.");
    }

    /**
     * Verifies a user's email using a verification token.
     * <p>
     * The token is consumed (invalidated) from the token store. If the user's email is
     * not yet verified, it is marked as verified.
     *
     * @param token the email verification token
     * @return a {@link MessageResponse} indicating the result
     * @throws ApiException if the token is invalid or expired
     */
    @Transactional
    public MessageResponse verifyEmail(String token) {
        User user = emailActionService.consumeToken(token, AuthActionTokenStore.Purpose.EMAIL_VERIFICATION);
        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
            userService.save(user);
        }
        return new MessageResponse("Your email has been verified. You can now log in.");
    }

    /**
     * Resends the email verification link to an unverified user.
     * <p>
     * Only sends if an active, unverified account exists for the given email.
     *
     * @param email the email address
     * @return a {@link MessageResponse} indicating the result
     */
    @Transactional
    public MessageResponse resendVerification(String email) {
        userService.findByEmail(email)
                .filter(user -> user.isActive() && !user.isEmailVerified())
                .ifPresent(emailActionService::sendVerificationEmail);
        return new MessageResponse("If an unverified account exists for that email, a verification link is on its way.");
    }

    /**
     * Initiates a password reset for the given email address.
     * <p>
     * Only sends if an active account exists for the given email.
     *
     * @param email the email address
     * @return a {@link MessageResponse} indicating the result
     */
    @Transactional
    public MessageResponse requestPasswordReset(String email) {
        userService.findByEmail(email)
                .filter(User::isActive)
                .ifPresent(emailActionService::sendPasswordResetEmail);
        return new MessageResponse("If an account exists for that email, a password reset link is on its way.");
    }

    /**
     * Resets a user's password using a password-reset token.
     * <p>
     * The token is consumed from the token store. The user must be active.
     *
     * @param request the reset-password request containing the token and new password
     * @return a {@link MessageResponse} indicating the result
     * @throws ApiException if the token is invalid/expired or the account is inactive
     */
    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest request) {
        User user = emailActionService.consumeToken(request.token(), AuthActionTokenStore.Purpose.PASSWORD_RESET);
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account is not active.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        userService.save(user);
        refreshTokenService.revokeAllForUser(user.getId());
        return new MessageResponse("Your password has been reset. You can now log in.");
    }

    /**
     * Retrieves the profile of the currently authenticated user.
     *
     * @param userId the user ID from the JWT token subject
     * @return the {@link UserResponse} for the user
     * @throws ApiException if the user ID is invalid or the user does not exist
     */
    public UserResponse getCurrentUser(String userId) {
        try {
            return UserResponse.from(userService.getById(Long.valueOf(userId)));
        } catch (NumberFormatException exception) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "This account no longer exists");
        }
    }

    /**
     * Authenticates a user and issues a JWT token.
     * <p>
     * Uses a fake hash for non-existent users to prevent timing attacks. Checks that the
     * user is active, email-verified, and (if a role was requested) has access to that role.
     *
     * @param request the login request (validated)
     * @return an {@link AuthResponse} containing the access token and user info
     * @throws ApiException if credentials are invalid, account is inactive, email is unverified,
     *                      or the requested role is not authorized
     */
    public AuthResponse login(LoginRequest request) {
        User user = userService.findByEmail(request.email()).orElse(null);
        String hashToCheck = (user != null) ? user.getPasswordHash() : fakeHash;
        boolean passwordIsRight = passwordEncoder.matches(request.password(), hashToCheck);
        if (user == null || !passwordIsRight) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Incorrect email or password.");
        }

        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Your account has been deactivated. Please contact an administrator.");
        }

        if (!user.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Verify your email before logging in.");
        }

        if (request.role() != null && !request.role().isBlank()
                && !LoginRoleMatcher.matches(user.getRole(), request.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "This account does not have access for role: " + request.role().trim());
        }

        userService.recordLogin(user);
        return buildResponse(user);
    }

    /**
     * Exchanges a valid refresh token for a new access token and rotated refresh token.
     * <p>
     * The presented refresh token is consumed atomically. If the token is unknown,
     * expired, already rotated, or the user is missing or inactive, a 401 is returned.
     *
     * @param rawRefreshToken the raw refresh token from the client
     * @return a fresh {@link AuthResponse} with a new access and refresh token
     * @throws ApiException if the refresh token is invalid or the account is not active
     */
    public AuthResponse refresh(String rawRefreshToken) {
        RefreshTokenService.RotatedRefreshToken rotated = refreshTokenService.rotate(rawRefreshToken)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED,
                        "Your session has expired. Please log in again."));
        User user = userService.getById(rotated.userId());
        if (!user.isActive()) {
            refreshTokenService.revokeAllForUser(user.getId());
            throw new ApiException(HttpStatus.UNAUTHORIZED, "This account is not active.");
        }
        if (!user.isEmailVerified()) {
            refreshTokenService.revokeAllForUser(user.getId());
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Verify your email before logging in.");
        }
        return buildResponse(user, rotated.token(), rotated.expiresInSeconds());
    }

    /**
     * Revokes the refresh token associated with the current session.
     *
     * @param rawRefreshToken the raw refresh token to revoke
     * @return a {@link MessageResponse} confirming sign-out
     */
    public MessageResponse logout(String rawRefreshToken) {
        refreshTokenService.revoke(rawRefreshToken);
        return new MessageResponse("Signed out.");
    }
}
