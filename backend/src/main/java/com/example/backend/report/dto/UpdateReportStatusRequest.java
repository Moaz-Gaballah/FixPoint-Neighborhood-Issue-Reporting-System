package com.example.backend.report.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(ignoreUnknown = false)
public record UpdateReportStatusRequest(
        @NotBlank(message = "Status is required.")
        String status,
        @Size(max = 1000, message = "Note cannot exceed 1000 characters.")
        String note
) {}
