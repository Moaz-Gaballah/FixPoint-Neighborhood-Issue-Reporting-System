package com.example.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.*;

/** JSON the app sends to POST /auth/register. */
public record RegisterRequest(
        @NotBlank(message = "Enter your full name.")
        @Size(max = 255)
        String fullName,

        @NotBlank(message = "Enter your email.")
        @Email(message = "Enter an email like name@example.com")
        @Size(max = 255)
        String email,

        @NotBlank(message = "Enter a password.")
        @Size(min = 8, max = 72, message = "Use 8 to 72 characters.")
        @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "Include a letter and a number.")
        String password,

        @JsonAlias({"phoneNumber", "phone"})
        @Pattern(regexp = "^\\+?[0-9 ()-]{7,20}$", message = "Enter a valid phone number.")
        String phone,

        @JsonAlias({"governorate", "governate"})
        String governorate
) {
    public RegisterRequest {
        fullName = fullName == null ? null : fullName.trim();
        email = email == null ? null : email.trim().toLowerCase();
        phone = phone == null || phone.isBlank() ? null : phone.trim();
        governorate = governorate == null || governorate.isBlank() ? null : governorate.trim();
    }

    public RegisterRequest(String fullName, String email, String password, String phone) {
        this(fullName, email, password, phone, null);
    }
}
