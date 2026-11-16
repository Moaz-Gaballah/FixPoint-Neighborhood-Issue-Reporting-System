package com.example.backend.dto;

import com.example.backend.model.Role;
import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.*;

/** JSON an admin sends to POST /admin/users to create an employee or another admin. */
public record CreateStaffRequest(
        @NotBlank @Size(max = 255) String fullName,
        @NotBlank @Email @Size(max = 255) String email,
        @NotBlank @Size(min = 8, max = 72) String password,
        @JsonAlias({"phoneNumber", "phone"})
        @Pattern(regexp = "^\\+?[0-9 ()-]{7,20}$", message = "Enter a valid phone number.") String phone,
        @JsonAlias({"governorate", "governate"}) String governorate,
        @NotNull(message = "Choose a role.") Role role
) {
    public CreateStaffRequest(String fullName, String email, String password, String phone, Role role) {
        this(fullName, email, password, phone, null, role);
    }
}
