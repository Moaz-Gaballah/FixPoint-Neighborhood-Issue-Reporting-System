package com.example.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Request to exchange a refresh token for a new access token and rotated refresh token.
 *
 * @param refreshToken the raw refresh token issued at login or on the previous refresh
 */
public record RefreshRequest(
        @NotBlank(message = "Refresh token is required.")
        String refreshToken
) {
    public RefreshRequest {
        refreshToken = refreshToken == null ? null : refreshToken.trim();
    }
}
