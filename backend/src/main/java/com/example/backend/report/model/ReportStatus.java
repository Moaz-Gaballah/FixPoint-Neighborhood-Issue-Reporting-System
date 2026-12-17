package com.example.backend.report.model;

import java.util.Locale;

/**
 * Enumeration of possible report statuses.
 * <p>
 * Maps internal values to frontend-friendly status strings.
 */
public enum ReportStatus {
    open,
    in_progress,
    resolved,
    rejected;

    /**
     * Indicates whether reports with this status are considered active for duplicate detection.
     *
     * @return true for open and in_progress statuses
     */
    public boolean isActiveForDuplicates() {
        return this == open || this == in_progress;
    }

    /**
     * Maps the internal status to the frontend's status string.
     *
     * @return the frontend status string
     */
    public String toFrontendStatus() {
        return switch (this) {
            case open -> "received";
            case in_progress -> "in_progress";
            case resolved -> "resolved";
            case rejected -> "rejected";
        };
    }

    /**
     * Parses a raw status string into a ReportStatus enum.
     *
     * @param raw the raw status string
     * @return the matching ReportStatus
     * @throws IllegalArgumentException if the string is not a valid status
     */
    public static ReportStatus fromInput(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Status is required.");
        }
        String normalized = raw.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "open", "received" -> open;
            case "in_progress", "assigned" -> in_progress;
            case "resolved" -> resolved;
            case "rejected" -> rejected;
            default -> throw new IllegalArgumentException("Invalid status: " + raw);
        };
    }
}
