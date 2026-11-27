package com.example.backend.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;

@JsonIgnoreProperties(ignoreUnknown = false)
public record UpdateReportStatusRequest(
        @NotBlank(message = "Status is required.")
        String status
) {}
