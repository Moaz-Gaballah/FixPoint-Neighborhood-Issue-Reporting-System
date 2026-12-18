package com.example.backend.report.service;

import com.example.backend.admin.dto.AdminAnalyticsResponse;
import com.example.backend.report.dto.ReportResponse;
import com.example.backend.report.model.Report;
import com.example.backend.report.model.ReportStatus;
import com.example.backend.report.repository.ReportRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Computes system-wide report analytics for the admin dashboard.
 * <p>
 * Aggregates counts by status and category, calculates average resolution time,
 * and identifies the top upvoted open reports.
 */
@Service
public class ReportAnalyticsService {

    private final ReportRepository reportRepository;
    private final ReportService reportService;

    public ReportAnalyticsService(ReportRepository reportRepository, ReportService reportService) {
        this.reportRepository = reportRepository;
        this.reportService = reportService;
    }

    /**
     * Computes admin dashboard analytics.
     *
     * @return an {@link AdminAnalyticsResponse} containing total reports, counts by
     *         status and category, average resolution hours, and top open reports
     */
    @Transactional(readOnly = true)
    public AdminAnalyticsResponse getAnalytics() {
        List<Report> all = reportRepository.findAll();
        Map<String, Long> byStatus = new LinkedHashMap<>();
        byStatus.put("received", 0L);
        byStatus.put("in_progress", 0L);
        byStatus.put("resolved", 0L);
        byStatus.put("rejected", 0L);

        Map<String, Long> byCategory = new LinkedHashMap<>();
        double totalResolutionHours = 0.0;
        long resolvedCount = 0;

        for (Report r : all) {
            String feStatus = r.getStatus().toFrontendStatus();
            byStatus.merge(feStatus, 1L, Long::sum);
            String slug = r.getProblemType().getSlug();
            byCategory.merge(slug, 1L, Long::sum);
            if (r.getStatus() == ReportStatus.resolved && r.getResolvedAt() != null && r.getCreatedAt() != null) {
                long minutes = Duration.between(r.getCreatedAt(), r.getResolvedAt()).toMinutes();
                totalResolutionHours += Math.max(0, minutes) / 60.0;
                resolvedCount++;
            }
        }

        double avgHours = resolvedCount > 0
                ? Math.round((totalResolutionHours / resolvedCount) * 10.0) / 10.0
                : 0.0;

        List<ReportResponse> topOpen = all.stream()
                .filter(r -> r.getStatus() == ReportStatus.open || r.getStatus() == ReportStatus.in_progress)
                .sorted(Comparator.comparingInt(Report::getUpvotes).reversed())
                .limit(5)
                .map(r -> ReportResponse.from(r, reportService.photoUrlsForReport(r.getId())))
                .toList();

        return new AdminAnalyticsResponse(all.size(), byStatus, byCategory, avgHours, topOpen);
    }
}
