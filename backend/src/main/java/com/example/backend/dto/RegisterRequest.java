package com.example.backend.dto;

import jakarta.validation.constraints.*;

/** JSON the app sends to POST /auth/register. */
public record RegisterRequest(
        @NotBlank(message = "Enter your full name.")
        @Size(max = 255)
        String fullName,

        @NotBlank(message = "Enter your email.")
        @Email(message = "Enter an email like name@example.com")
        @Size(max = 255)
        String email,

        @NotBlank(message = "Enter a password.")
        @Size(min = 8, max = 72, message = "Use 8 to 72 characters.")
        String password,

        @Pattern(regexp = "^\\+?[0-9 ()-]{7,20}$", message = "Enter a valid phone number.")
        String phone
) { }
