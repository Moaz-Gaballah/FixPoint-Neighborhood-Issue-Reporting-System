package com.example.backend.auth.dto;

import com.example.backend.user.dto.UserResponse;

/**
 * Authentication response returned after a successful login.
 *
 * @param accessToken      the JWT access token
 * @param tokenType        the token type (e.g. "Bearer")
 * @param expiresInSeconds the token lifetime in seconds
 * @param userResponse     the authenticated user's data
 */
public record AuthResponse(
        String accessToken,
        String tokenType,
        Long expiresInSeconds,
        UserResponse userResponse
) {
    /**
     * Returns the access token.
     *
     * @return the JWT access token
     */
    public String token() {
        return accessToken;
    }
}
