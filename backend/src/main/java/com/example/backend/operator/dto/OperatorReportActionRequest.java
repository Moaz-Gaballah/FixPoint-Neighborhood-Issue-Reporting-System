package com.example.backend.operator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request for an operator to act on a report (status update and/or assignment).
 *
 * @param status the new report status (received, assigned, in_progress, resolved, rejected)
 * @param note   optional staff note explaining the action
 */
@JsonIgnoreProperties(ignoreUnknown = false)
public record OperatorReportActionRequest(
        @NotBlank(message = "Status is required.")
        @Size(max = 1000, message = "Status must be at most 1000 characters.")
        String status,

        @Size(max = 1000, message = "Note cannot exceed 1000 characters.")
        String note
) {}
