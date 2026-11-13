package com.example.backend.dto;

public record AuthResponse(
        String accessToken,
        String tokenType,
        Long expiresInSeconds,
        UserResponse userResponse
) {
    public String token() {
        return accessToken;
    }
}
