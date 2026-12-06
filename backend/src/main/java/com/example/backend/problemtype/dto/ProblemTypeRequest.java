package com.example.backend.problemtype.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request to create or update a problem type.
 *
 * @param slug        the unique problem-type slug
 * @param name        the problem-type name
 * @param description the problem-type description
 * @param icon        the problem-type icon identifier
 * @param isActive    whether the problem type is active
 */
@JsonIgnoreProperties(ignoreUnknown = false)
public record ProblemTypeRequest(
        @NotBlank(message = "Slug is required.")
        @Size(max = 100, message = "Slug must be at most 100 characters.")
        @Pattern(regexp = "^[a-z0-9_]+$", message = "Slug must contain lowercase letters, numbers, or underscores only.")
        String slug,

        @NotBlank(message = "Name is required.")
        @Size(max = 150, message = "Name must be at most 150 characters.")
        String name,

        @Size(max = 1000, message = "Description must be at most 1000 characters.")
        String description,

        @Size(max = 100, message = "Icon must be at most 100 characters.")
        String icon,

        Boolean isActive
) {}
