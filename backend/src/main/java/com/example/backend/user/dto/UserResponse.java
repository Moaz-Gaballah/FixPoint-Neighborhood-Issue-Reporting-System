package com.example.backend.user.dto;

import com.example.backend.user.model.Role;
import com.example.backend.user.model.User;

/**
 * Response representation of a user.
 *
 * @param id            the user ID
 * @param fullName      the user's full name
 * @param email         the user's email address
 * @param phone         the user's phone number
 * @param governorate   the user's governorate
 * @param role          the user's role
 * @param emailVerified whether the user's email is verified
 * @param isActive      whether the user account is active
 */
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
