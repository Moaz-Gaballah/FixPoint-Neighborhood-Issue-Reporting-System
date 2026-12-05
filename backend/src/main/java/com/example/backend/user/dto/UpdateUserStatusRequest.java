package com.example.backend.user.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotNull;

@JsonIgnoreProperties(ignoreUnknown = false)
public record UpdateUserStatusRequest(
        @NotNull(message = "Active status is required.")
        Boolean active
) {}
