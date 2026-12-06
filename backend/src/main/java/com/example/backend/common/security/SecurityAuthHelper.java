package com.example.backend.common.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;

/**
 * Shared helpers for reading authenticated user IDs and roles from Spring Security's {@link Authentication}.
 */
public final class SecurityAuthHelper {

    private SecurityAuthHelper() {}

    /**
     * Extract user id.
     * @param authentication the authentication
     * @return the extract user id result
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
     * Has any role.
     * @param authentication the authentication
     * @param roles the roles
     * @return the has any role result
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
