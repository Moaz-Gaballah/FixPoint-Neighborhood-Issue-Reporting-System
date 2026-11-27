package com.example.backend.dto;

import com.example.backend.model.Report;
import java.time.Instant;
import java.util.List;

public record ReportResponse(
        String id,
        String category,
        String title,
        String description,
        String address,
        double latitude,
        double longitude,
        String visibility,
        String status,
        Instant createdAt,
        Instant updatedAt,
        int upvotes,
        String imageUrl,
        List<String> photoUrls
) {
    public static ReportResponse from(Report report, List<String> photoUrls) {
        String firstImage = (photoUrls != null && !photoUrls.isEmpty()) ? photoUrls.get(0) : null;
        return new ReportResponse(
                String.valueOf(report.getId()),
                report.getProblemType().getSlug(),
                report.getTitle(),
                report.getDescription(),
                report.getAddress(),
                report.getLatitude(),
                report.getLongitude(),
                report.getVisibility(),
                report.getStatus().toFrontendStatus(),
                report.getCreatedAt(),
                report.getUpdatedAt(),
                report.getUpvotes(),
                firstImage,
                photoUrls != null ? photoUrls : List.of()
        );
    }
}
