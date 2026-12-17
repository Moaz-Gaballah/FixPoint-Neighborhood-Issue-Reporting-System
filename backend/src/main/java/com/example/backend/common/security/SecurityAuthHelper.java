package com.example.backend.common.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;

/**
 * Shared helpers for reading authenticated user IDs and roles from Spring Security's
 * {@link Authentication}.
 */
public final class SecurityAuthHelper {

    private SecurityAuthHelper() {
    }

    /**
     * Extracts the authenticated user's ID from the authentication principal.
     * <p>
     * The principal name is expected to be the user ID as a numeric string.
     *
     * @param authentication the current authentication, or null
     * @return the user ID, or null if not authenticated or not parseable
     */
    public static Long extractUserId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return null;
        }
        try {
            return Long.valueOf(authentication.getName());
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    /**
     * Checks whether the authenticated user has any of the given roles.
     *
     * @param authentication the current authentication, or null
     * @param roles          the role authorities to check (e.g. {@code "ROLE_ADMIN"})
     * @return true if the user has any of the given roles
     */
    public static boolean hasAnyRole(Authentication authentication, String... roles) {
        if (authentication == null) {
            return false;
        }
        for (GrantedAuthority auth : authentication.getAuthorities()) {
            String authority = auth.getAuthority();
            for (String role : roles) {
                if (role.equals(authority)) {
                    return true;
                }
            }
        }
        return false;
    }
}
