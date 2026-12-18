package com.example.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Request to end the current session by revoking its refresh token.
 *
 * @param refreshToken the raw refresh token to revoke
 */
public record LogoutRequest(
        @NotBlank(message = "Refresh token is required.")
        String refreshToken
) {
    public LogoutRequest {
        refreshToken = refreshToken == null ? null : refreshToken.trim();
    }
}
