package com.example.backend.service;

import com.example.backend.dto.AuthResponse;
import com.example.backend.dto.LoginRequest;
import com.example.backend.dto.RegisterRequest;
import com.example.backend.dto.UserResponse;
import com.example.backend.exception.ApiException;
import com.example.backend.model.Role;
import com.example.backend.model.User;
import com.example.backend.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserService userService;
    private final String fakeHash;

    public AuthService(UserService userService, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.fakeHash = passwordEncoder.encode("fake-password");
    }

    private AuthResponse buildResponse(User user) {
        return new AuthResponse(
                jwtService.createToken(user),
                "Bearer",
                jwtService.getLifetimeSeconds(),
                UserResponse.from(user));
    }

    public AuthResponse register(RegisterRequest request) {
        User user = userService.createUser(
                request.fullName(),
                request.email(),
                request.password(),
                request.phone(),
                request.governorate(),
                Role.RESIDENT);
        return buildResponse(user);
    }

    public UserResponse getCurrentUser(String userId) {
        return UserResponse.from(userService.getById(Long.valueOf(userId)));
    }

    public AuthResponse login(LoginRequest request) {
        User user = userService.findByEmail(request.email()).orElse(null);
        String hashToCheck = (user != null) ? user.getPasswordHash() : fakeHash;
        boolean passwordIsRight = passwordEncoder.matches(request.password(), hashToCheck);
        if (user == null || !passwordIsRight || !user.isActive()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Incorrect email or password.");
        }

        if (request.role() != null && !request.role().isBlank()) {
            validateRoleMatch(user.getRole(), request.role().trim());
        }

        userService.recordLogin(user);
        return buildResponse(user);
    }

    private void validateRoleMatch(Role actualRole, String requestedRole) {
        String normalized = requestedRole.toUpperCase();
        boolean matches = switch (normalized) {
            case "USER", "RESIDENT" -> actualRole == Role.RESIDENT;
            case "OPERATOR", "EMPLOYEE", "STAFF" -> actualRole == Role.EMPLOYEE;
            case "SYSTEM_ADMIN", "ADMIN" -> actualRole == Role.ADMIN;
            default -> actualRole.name().equalsIgnoreCase(normalized);
        };
        if (!matches) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This account does not have access for role: " + requestedRole);
        }
    }
}
