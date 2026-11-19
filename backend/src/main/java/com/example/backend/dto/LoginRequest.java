package com.example.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank(message = "Enter your email.")
        @Email(message = "Enter a valid email name@example.com")
        String email,

        @NotBlank(message = "Enter your password.")
        String password,

        String role,

        Boolean rememberMe
) {
    public LoginRequest {
        email = email == null ? null : email.trim();
    }

    public LoginRequest(String email, String password) {
        this(email, password, null, null);
    }

    public LoginRequest(String email, String password, String role) {
        this(email, password, role, null);
    }
}
