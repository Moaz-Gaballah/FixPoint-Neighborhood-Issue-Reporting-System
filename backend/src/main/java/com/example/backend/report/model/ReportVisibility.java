package com.example.backend.report.model;

import java.util.Locale;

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
