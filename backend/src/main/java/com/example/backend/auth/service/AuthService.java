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

@Service
public class AuthService {
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserService userService;
    private final EmailActionService emailActionService;
    private final String fakeHash;

    public AuthService(
            UserService userService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailActionService emailActionService) {
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailActionService = emailActionService;
        this.fakeHash = passwordEncoder.encode("fake-password");
    }

    private AuthResponse buildResponse(User user) {
        return new AuthResponse(
                jwtService.createToken(user),
                "Bearer",
                jwtService.getLifetimeSeconds(),
                UserResponse.from(user));
    }

    /**
     * Register.
     * @param request the request
     * @return the register result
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
     * Verify email.
     * @param token the token
     * @return the verify email result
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
     * Resend verification.
     * @param email the email
     * @return the resend verification result
     */
    @Transactional
    public MessageResponse resendVerification(String email) {
        userService.findByEmail(email)
                .filter(user -> user.isActive() && !user.isEmailVerified())
                .ifPresent(emailActionService::sendVerificationEmail);
        return new MessageResponse("If an unverified account exists for that email, a verification link is on its way.");
    }

    /**
     * Request password reset.
     * @param email the email
     * @return the request password reset result
     */
    @Transactional
    public MessageResponse requestPasswordReset(String email) {
        userService.findByEmail(email)
                .filter(User::isActive)
                .ifPresent(emailActionService::sendPasswordResetEmail);
        return new MessageResponse("If an account exists for that email, a password reset link is on its way.");
    }

    /**
     * Reset password.
     * @param request the request
     * @return the reset password result
     */
    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest request) {
        User user = emailActionService.consumeToken(request.token(), AuthActionTokenStore.Purpose.PASSWORD_RESET);
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account is not active.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        userService.save(user);
        return new MessageResponse("Your password has been reset. You can now log in.");
    }

    /**
     * Get current user.
     * @param userId the user id
     * @return the get current user result
     */
    public UserResponse getCurrentUser(String userId) {
        try {
            return UserResponse.from(userService.getById(Long.valueOf(userId)));
        } catch (NumberFormatException exception) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "This account no longer exists");
        }
    }

    /**
     * Login.
     * @param request the request
     * @return the login result
     */
    public AuthResponse login(LoginRequest request) {
        User user = userService.findByEmail(request.email()).orElse(null);
        String hashToCheck = (user != null) ? user.getPasswordHash() : fakeHash;
        boolean passwordIsRight = passwordEncoder.matches(request.password(), hashToCheck);
        if (user == null || !passwordIsRight || !user.isActive()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Incorrect email or password.");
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
}
