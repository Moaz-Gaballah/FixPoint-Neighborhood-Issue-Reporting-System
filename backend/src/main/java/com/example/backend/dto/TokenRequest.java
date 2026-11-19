package com.example.backend.dto;

import jakarta.validation.constraints.NotBlank;

public record TokenRequest(
        @NotBlank(message = "The action token is required.")
        String token
) {
}
