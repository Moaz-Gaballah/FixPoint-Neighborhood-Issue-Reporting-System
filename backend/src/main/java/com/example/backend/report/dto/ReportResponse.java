package com.example.backend.report.dto;

import com.example.backend.report.model.Report;
import java.time.Instant;
import java.util.List;

/**
 * Response representation of a report.
 *
 * @param id            the report ID
 * @param category      the problem-type category slug
 * @param title         the report title
 * @param description   the report description
 * @param address       the report address
 * @param latitude      the report latitude
 * @param longitude     the report longitude
 * @param visibility    the visibility (public/private)
 * @param status        the frontend status string
 * @param createdAt     the creation timestamp
 * @param updatedAt     the last-update timestamp
 * @param upvotes       the number of upvotes
 * @param upvoted       whether the current user has upvoted this report
 * @param ownedByMe     whether the current user owns this report
 * @param imageUrl      the URL of the primary photo
 * @param photoUrls     the list of photo URLs
 * @param assignedToId  the ID of the assigned staff member
 * @param assignedToName the name of the assigned staff member
 * @param resolvedAt    the resolution timestamp
 * @param notes         the staff notes on the report
 */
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
    /**
     * Maps a {@link Report} entity to a response DTO with default flags.
     *
     * @param report    the report entity
     * @param photoUrls the list of photo URLs
     * @return a {@link ReportResponse} populated from the entity
     */
    public static ReportResponse from(Report report, List<String> photoUrls) {
        return from(report, photoUrls, false, false, List.of());
    }

    /**
     * Maps a {@link Report} entity to a response DTO with an upvoted flag.
     *
     * @param report    the report entity
     * @param photoUrls the list of photo URLs
     * @param upvoted   whether the current user has upvoted this report
     * @return a {@link ReportResponse} populated from the entity
     */
    public static ReportResponse from(Report report, List<String> photoUrls, boolean upvoted) {
        return from(report, photoUrls, upvoted, false, List.of());
    }

    /**
     * Maps a {@link Report} entity to a response DTO with upvoted and ownedByMe flags.
     *
     * @param report    the report entity
     * @param photoUrls the list of photo URLs
     * @param upvoted   whether the current user has upvoted this report
     * @param ownedByMe whether the current user owns this report
     * @return a {@link ReportResponse} populated from the entity
     */
    public static ReportResponse from(Report report, List<String> photoUrls, boolean upvoted, boolean ownedByMe) {
        return from(report, photoUrls, upvoted, ownedByMe, List.of());
    }

    /**
     * Maps a {@link Report} entity to a response DTO with full detail.
     *
     * @param report    the report entity
     * @param photoUrls the list of photo URLs
     * @param upvoted   whether the current user has upvoted this report
     * @param ownedByMe whether the current user owns this report
     * @param notes     the staff notes on the report
     * @return a {@link ReportResponse} populated from the entity
     */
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
