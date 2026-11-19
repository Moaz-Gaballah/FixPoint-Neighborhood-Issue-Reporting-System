package com.example.backend.security;

import com.example.backend.model.Role;

/** Maps the role names the client sends to the roles stored on an account. */
public final class LoginRoleMatcher {
    private LoginRoleMatcher() {
    }

    public static boolean matches(Role actualRole, String requestedRole) {
        String normalized = requestedRole.trim().toUpperCase();
        return switch (normalized) {
            case "USER", "RESIDENT" -> actualRole == Role.RESIDENT;
            case "OPERATOR", "EMPLOYEE", "STAFF" -> actualRole == Role.EMPLOYEE;
            case "SYSTEM_ADMIN", "ADMIN" -> actualRole == Role.ADMIN;
            default -> actualRole.name().equalsIgnoreCase(normalized);
        };
    }
}
