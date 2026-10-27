package com.example.backend.dto;

public record AuthResponse(
        String accessToken,
        String tokenType,
        Long expiresInSeconds,
        UserResponse userResponse
) {
}


// example
//{
//        "accessToken": "eyJhbGciOi...",
//        "tokenType": "Bearer",
//        "expiresInSeconds": 3600,
//        "userResponse": { "id": 1, "fullName": "Amal Hassan", "email": "amal@example.com", "role": "RESIDENT", ... }
//        }

// what is bearer tokens ?
// A bearer token is a security token that grants access to protected resources to whoever possesses it, without needing any extra proof of identity