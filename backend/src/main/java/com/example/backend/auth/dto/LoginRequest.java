package com.example.backend.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/**
 * Request to authenticate a user and obtain a JWT token.
 *
 * @param email        the user's email address
 * @param password     the user's password
 * @param role         optional requested role for access control
 * @param rememberMe   optional remember-me flag
 */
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

    /**
     * Constructs a login request with email and password.
     *
     * @param email    the user's email address
     * @param password the user's password
     */
    public LoginRequest(String email, String password) {
        this(email, password, null, null);
    }

    /**
     * Constructs a login request with email, password, and role.
     *
     * @param email    the user's email address
     * @param password the user's password
     * @param role     the requested role
     */
    public LoginRequest(String email, String password, String role) {
        this(email, password, role, null);
    }
}
