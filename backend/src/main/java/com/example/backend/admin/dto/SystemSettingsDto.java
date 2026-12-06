package com.example.backend.admin.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.Map;

/**
 * Data transfer object for system settings.
 *
 * @param duplicateRadiusMeters the duplicate-detection radius in meters
 * @param slaHoursDefault       the default SLA in hours
 * @param slaHoursByCategory    SLA hours mapped by category slug
 */
@JsonIgnoreProperties(ignoreUnknown = false)
public record SystemSettingsDto(
        @Min(value = 10, message = "Duplicate radius must be at least 10 meters.")
        @Max(value = 5000, message = "Duplicate radius cannot exceed 5000 meters.")
        double duplicateRadiusMeters,
        @Min(value = 1, message = "Default SLA must be at least 1 hour.")
        @Max(value = 720, message = "Default SLA cannot exceed 720 hours.")
        int slaHoursDefault,
        @NotNull(message = "SLA hours by category map is required.")
        Map<String, Integer> slaHoursByCategory
) {}
