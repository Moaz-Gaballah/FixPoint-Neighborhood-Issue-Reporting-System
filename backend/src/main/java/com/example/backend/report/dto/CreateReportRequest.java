package com.example.backend.report.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.*;

/**
 * Request to create a new report.
 *
 * @param category     the problem-type category slug
 * @param title        optional report title
 * @param description  the report description (required)
 * @param address      optional report address
 * @param latitude     the report latitude (required)
 * @param longitude    the report longitude (required)
 * @param visibility   optional visibility (public/private)
 * @param imageBase64  optional base64-encoded image
 * @param force        optional flag to force submission bypassing duplicate detection
 */
@JsonIgnoreProperties(ignoreUnknown = false)
public record CreateReportRequest(
        @NotBlank(message = "Problem type is required.")
        @Size(max = 100)
        @JsonAlias({"problemType", "problem_type"})
        String category,

        @Size(max = 120, message = "Title must be at most 120 characters.")
        String title,

        @NotBlank(message = "Description is required.")
        @Size(max = 500, message = "Description must be at most 500 characters.")
        String description,

        @Size(max = 255, message = "Address must be at most 255 characters.")
        String address,

        @NotNull(message = "Latitude is required.")
        @DecimalMin(value = "-90.0", message = "Latitude must be between -90 and 90.")
        @DecimalMax(value = "90.0", message = "Latitude must be between -90 and 90.")
        Double latitude,

        @NotNull(message = "Longitude is required.")
        @DecimalMin(value = "-180.0", message = "Longitude must be between -180 and 180.")
        @DecimalMax(value = "180.0", message = "Longitude must be between -180 and 180.")
        Double longitude,

        @Size(max = 20)
        String visibility,

        String imageBase64,

        Boolean force
) {}
