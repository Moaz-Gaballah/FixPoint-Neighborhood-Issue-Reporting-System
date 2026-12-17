package com.example.backend.contact.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = false)
public record ContactRequest(
        @NotBlank(message = "Please enter your name.")
        @Size(max = 100, message = "Name must be at most 100 characters.")
        String name,

        @NotBlank(message = "Please enter your email address.")
        @Email(message = "Please enter a valid email address.")
        @Size(max = 254, message = "Email must be at most 254 characters.")
        String email,

        @NotBlank(message = "Please enter a subject.")
        @Size(max = 200, message = "Subject must be at most 200 characters.")
        String subject,

        @NotBlank(message = "Please write a message.")
        @Size(max = 2000, message = "Message must be at most 2000 characters.")
        String message,

        @Size(max = 200)
        String website
) {}
