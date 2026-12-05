package com.example.backend.auth.security;

import com.example.backend.user.model.Role;

/** Maps the role names the client sends to the roles stored on an account. */
public final class LoginRoleMatcher {
    private LoginRoleMatcher() {
    }

    /**
     * Matches.
     * @param actualRole the actual role
     * @param requestedRole the requested role
     * @return the matches result
     */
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
