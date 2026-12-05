package com.example.backend.dto;

import java.util.List;
import java.util.Map;

public record AdminAnalyticsResponse(
        long totalReports,
        Map<String, Long> countsByStatus,
        Map<String, Long> countsByCategory,
        double averageResolutionHours,
        List<ReportResponse> topUpvotedOpen
) {}
