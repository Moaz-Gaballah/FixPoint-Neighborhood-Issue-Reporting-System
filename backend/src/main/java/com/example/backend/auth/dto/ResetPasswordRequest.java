package com.example.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request to reset a user's password using a password-reset token.
 *
 * @param token    the password-reset action token
 * @param password the new password
 */
public record ResetPasswordRequest(
        @NotBlank(message = "The action token is required.")
        String token,

        @NotBlank(message = "Enter a password.")
        @Size(min = 8, max = 72, message = "Use 8 to 72 characters.")
        @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "Include a letter and a number.")
        String password
) {
}
