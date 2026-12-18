package com.example.backend.auth.dto;

import com.example.backend.user.dto.UserResponse;

/**
 * Authentication response returned after a successful login or token refresh.
 *
 * @param accessToken            the short-lived JWT access token
 * @param tokenType              the token type (e.g. "Bearer")
 * @param expiresInSeconds       the access token lifetime in seconds
 * @param refreshToken           the long-lived rotating refresh token
 * @param refreshExpiresInSeconds the refresh token lifetime in seconds
 * @param userResponse           the authenticated user's data
 */
public record AuthResponse(
        String accessToken,
        String tokenType,
        Long expiresInSeconds,
        String refreshToken,
        Long refreshExpiresInSeconds,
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
