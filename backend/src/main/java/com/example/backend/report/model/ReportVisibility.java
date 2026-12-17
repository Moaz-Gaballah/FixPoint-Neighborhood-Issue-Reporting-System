package com.example.backend.report.model;

import java.util.Locale;

/**
 * Enumeration of report visibility levels.
 */
public enum ReportVisibility {
    public_view("public"),
    private_view("private");

    private final String value;

    ReportVisibility(String value) {
        this.value = value;
    }

    public String getValue() {
        return value;
    }

    /**
     * Parses a raw visibility string into a ReportVisibility enum.
     * Defaults to public_view if the input is null or blank.
     *
     * @param raw the raw visibility string
     * @return the matching ReportVisibility
     * @throws IllegalArgumentException if the string is not a valid visibility
     */
    public static ReportVisibility fromInput(String raw) {
        if (raw == null || raw.isBlank()) {
            return public_view;
        }
        String normalized = raw.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "public" -> public_view;
            case "private" -> private_view;
            default -> throw new IllegalArgumentException("Invalid visibility: " + raw);
        };
    }
}
