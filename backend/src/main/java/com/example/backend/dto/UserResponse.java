package com.example.backend.dto;

import com.example.backend.model.Role;
import com.example.backend.model.User;

public record UserResponse(
        Long id , String fullName , String email , Role role , boolean emailVerified
) {
    public static UserResponse from(User user){
        return new UserResponse(user.getId(),user.getFullName(),user.getEmail(),user.getRole(), user.isEmailVerified());
    }
}
