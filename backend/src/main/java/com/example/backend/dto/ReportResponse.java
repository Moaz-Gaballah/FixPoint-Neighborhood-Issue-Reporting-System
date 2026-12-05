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
        boolean upvoted,
        boolean ownedByMe,
        String imageUrl,
        List<String> photoUrls,
        Long assignedToId,
        String assignedToName,
        Instant resolvedAt,
        List<ReportNoteResponse> notes
) {
    public static ReportResponse from(Report report, List<String> photoUrls) {
        return from(report, photoUrls, false, false, List.of());
    }

    public static ReportResponse from(Report report, List<String> photoUrls, boolean upvoted) {
        return from(report, photoUrls, upvoted, false, List.of());
    }

    public static ReportResponse from(Report report, List<String> photoUrls, boolean upvoted, boolean ownedByMe) {
        return from(report, photoUrls, upvoted, ownedByMe, List.of());
    }

    public static ReportResponse from(
            Report report,
            List<String> photoUrls,
            boolean upvoted,
            boolean ownedByMe,
            List<ReportNoteResponse> notes) {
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
                upvoted,
                ownedByMe,
                firstImage,
                photoUrls != null ? photoUrls : List.of(),
                report.getAssignedTo() != null ? report.getAssignedTo().getId() : null,
                report.getAssignedTo() != null ? report.getAssignedTo().getFullName() : null,
                report.getResolvedAt(),
                notes != null ? notes : List.of()
        );
    }
}
