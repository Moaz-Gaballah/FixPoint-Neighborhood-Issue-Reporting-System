package com.example.backend.report.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/**
 * Request to assign a report to a staff member.
 *
 * @param assigneeId the ID of the user to assign the report to
 */
@JsonIgnoreProperties(ignoreUnknown = false)
public record AssignReportRequest(
        Long assigneeId
) {}
