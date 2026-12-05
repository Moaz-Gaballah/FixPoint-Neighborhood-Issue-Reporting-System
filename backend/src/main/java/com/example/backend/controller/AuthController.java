package com.example.backend.controller;

import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.EmailRequest;
import com.example.backend.dto.LoginRequest;
import com.example.backend.dto.MessageResponse;
import com.example.backend.dto.RegisterRequest;
import com.example.backend.dto.ResetPasswordRequest;
import com.example.backend.dto.TokenRequest;
import com.example.backend.dto.UserResponse;
import com.example.backend.service.AuthService;
import com.example.backend.service.InputSanitizer;
import com.example.backend.service.RateLimitService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;

@RestController
@RequestMapping("/auth")
public class AuthController {
    private final AuthService authService;
    private final RateLimitService rateLimitService;
    private final InputSanitizer sanitizer;

    public AuthController(AuthService authService, RateLimitService rateLimitService, InputSanitizer sanitizer) {
        this.authService = authService;
        this.rateLimitService = rateLimitService;
        this.sanitizer = sanitizer;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse register(@Valid @RequestBody RegisterRequest request, HttpServletRequest httpRequest) {
        rateLimitService.checkRateLimit("auth-register", sanitizer.extractClientIp(httpRequest), 10, Duration.ofMinutes(1));
        return authService.register(request);
    }

    @PostMapping("/verify-email")
    public MessageResponse verifyEmail(@Valid @RequestBody TokenRequest request) {
        return authService.verifyEmail(request.token());
    }

    @PostMapping("/resend-verification")
    public MessageResponse resendVerification(@Valid @RequestBody EmailRequest request, HttpServletRequest httpRequest) {
        rateLimitService.checkRateLimit("auth-resend", sanitizer.extractClientIp(httpRequest), 5, Duration.ofMinutes(5));
        return authService.resendVerification(request.email());
    }

    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(@Valid @RequestBody EmailRequest request, HttpServletRequest httpRequest) {
        rateLimitService.checkRateLimit("auth-forgot", sanitizer.extractClientIp(httpRequest), 5, Duration.ofMinutes(5));
        return authService.requestPasswordReset(request.email());
    }

    @PostMapping("/reset-password")
    public MessageResponse resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        return authService.resetPassword(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        rateLimitService.checkRateLimit("auth-login", sanitizer.extractClientIp(httpRequest), 15, Duration.ofMinutes(1));
        return authService.login(request);
    }

    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        return authService.getCurrentUser(authentication.getName()); // getName() = the user id from the token
    }

}
