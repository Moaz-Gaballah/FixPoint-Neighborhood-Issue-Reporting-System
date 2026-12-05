package com.example.backend.dto;

import com.example.backend.model.ReportNote;
import java.time.Instant;

public record ReportNoteResponse(
        Long id,
        String status,
        String note,
        String authorName,
        Instant createdAt
) {
    public static ReportNoteResponse from(ReportNote n) {
        return new ReportNoteResponse(
                n.getId(),
                n.getStatus(),
                n.getNote(),
                n.getAuthor() != null ? n.getAuthor().getFullName() : "System",
                n.getCreatedAt()
        );
    }
}
