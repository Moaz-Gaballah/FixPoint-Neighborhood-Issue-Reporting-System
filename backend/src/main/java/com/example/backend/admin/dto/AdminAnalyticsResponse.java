package com.example.backend.admin.dto;

import com.example.backend.report.dto.ReportResponse;

import java.util.List;
import java.util.Map;

/**
 * Aggregated report analytics returned to the admin dashboard.
 *
 * @param totalReports          total number of reports
 * @param countsByStatus        report counts grouped by frontend status
 * @param countsByCategory      report counts grouped by category slug
 * @param averageResolutionHours average resolution time in hours
 * @param topUpvotedOpen        top upvoted open reports
 */
public record AdminAnalyticsResponse(
        long totalReports,
        Map<String, Long> countsByStatus,
        Map<String, Long> countsByCategory,
        double averageResolutionHours,
        List<ReportResponse> topUpvotedOpen
) {}
