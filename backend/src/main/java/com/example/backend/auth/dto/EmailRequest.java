package com.example.backend.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request containing a single email address (used for verification/resend/reset).
 *
 * @param email the email address
 */
public record EmailRequest(
        @NotBlank(message = "Enter your email.")
        @Email(message = "Enter a valid email name@example.com")
        @Size(max = 255)
        String email
) {
    public EmailRequest {
        email = email == null ? null : email.trim();
    }
}
