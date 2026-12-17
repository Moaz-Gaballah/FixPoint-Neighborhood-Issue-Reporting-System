package com.example.backend.auth.security;

import com.example.backend.user.model.Role;

/**
 * Maps the role names the client sends to the roles stored on an account.
 * <p>
 * Normalizes client-supplied role strings (e.g. from login requests) and checks whether
 * they match the user's actual stored {@link Role}.
 */
public final class LoginRoleMatcher {
    private LoginRoleMatcher() {
    }

    /**
     * Checks whether the requested role string matches the user's actual role.
     * <p>
     * Accepts common aliases for each role:
     * <ul>
     *   <li>RESIDENT: {@code USER}, {@code RESIDENT}</li>
     *   <li>OPERATOR: {@code OPERATOR}</li>
     *   <li>EMPLOYEE: {@code EMPLOYEE}, {@code STAFF}, {@code OPERATOR}</li>
     *   <li>ADMIN: {@code SYSTEM_ADMIN}, {@code ADMIN}</li>
     * </ul>
     *
     * @param actualRole     the user's stored role
     * @param requestedRole  the role string sent by the client
     * @return {@code true} if the requested role matches the actual role
     */
    public static boolean matches(Role actualRole, String requestedRole) {
        if (requestedRole == null || requestedRole.isBlank()) {
            return false;
        }
        String normalized = requestedRole.trim().toUpperCase();
        return switch (normalized) {
            case "USER", "RESIDENT" -> actualRole == Role.RESIDENT;
            case "OPERATOR" -> actualRole == Role.OPERATOR || actualRole == Role.EMPLOYEE || actualRole == Role.ADMIN;
            case "EMPLOYEE", "STAFF" -> actualRole == Role.EMPLOYEE || actualRole == Role.ADMIN;
            case "SYSTEM_ADMIN", "ADMIN" -> actualRole == Role.ADMIN;
            default -> actualRole.name().equalsIgnoreCase(normalized);
        };
    }
}
