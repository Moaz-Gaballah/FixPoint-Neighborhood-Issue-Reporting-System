package com.example.backend.user.dto;

import com.example.backend.user.model.Role;
import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.*;

/**
 * Request an admin sends to POST /admin/users to create an employee or another admin account.
 *
 * @param fullName  the staff member's full name
 * @param email     the staff member's email address
 * @param password  the staff member's password
 * @param phone     the staff member's phone number
 * @param governorate the staff member's governorate
 * @param role      the role to assign (ADMIN or EMPLOYEE)
 */
public record CreateStaffRequest(
        @NotBlank @Size(max = 255) String fullName,
        @NotBlank @Email @Size(max = 255) String email,
        @NotBlank @Size(min = 8, max = 72) String password,
        @JsonAlias({"phoneNumber", "phone"})
        @Pattern(regexp = "^\\+?[0-9 ()-]{7,20}$", message = "Enter a valid phone number.") String phone,
        @JsonAlias({"governorate", "governate"}) String governorate,
        @NotNull(message = "Choose a role.") Role role
) {
    /**
     * Convenience constructor without governorate.
     *
     * @param fullName the staff member's full name
     * @param email    the staff member's email address
     * @param password the staff member's password
     * @param phone    the staff member's phone number
     * @param role     the role to assign (ADMIN or EMPLOYEE)
     */
    public CreateStaffRequest(String fullName, String email, String password, String phone, Role role) {
        this(fullName, email, password, phone, null, role);
    }
}
