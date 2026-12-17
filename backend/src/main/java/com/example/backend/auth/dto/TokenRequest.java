package com.example.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Request containing a single action token (used for email verification / password reset).
 *
 * @param token the action token
 */
public record TokenRequest(
        @NotBlank(message = "The action token is required.")
        String token
) {
}
