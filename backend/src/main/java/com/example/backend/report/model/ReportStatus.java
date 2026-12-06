package com.example.backend.report.model;

import java.util.Locale;

public enum ReportStatus {
    open,
    in_progress,
    resolved,
    rejected;

    public boolean isActiveForDuplicates() {
        return this == open || this == in_progress;
    }

    /** Maps internal status to the frontend's ReportStatus union ('received' | 'assigned' | 'in_progress' | 'resolved'). */
    public String toFrontendStatus() {
        return switch (this) {
            case open -> "received";
            case in_progress -> "in_progress";
            case resolved -> "resolved";
            case rejected -> "rejected";
        };
    }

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
