package com.example.backend.user.dto;

import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;

public record UserResponse(
        Long id,
        String fullName,
        String email,
        String phone,
        String governorate,
        Role role,
        boolean emailVerified,
        boolean isActive
) {
    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getGovernorate(),
                user.getRole(),
                user.isEmailVerified(),
                user.isActive()
        );
    }

    public UserResponse(Long id, String fullName, String email, String phone, String governorate, Role role, boolean emailVerified) {
        this(id, fullName, email, phone, governorate, role, emailVerified, true);
    }

    public UserResponse(Long id, String fullName, String email, Role role, boolean emailVerified) {
        this(id, fullName, email, null, null, role, emailVerified, true);
    }
}
