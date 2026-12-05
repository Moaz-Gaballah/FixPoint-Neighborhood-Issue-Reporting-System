package com.example.backend.report.dto;

import com.example.backend.report.model.ReportNote;
import java.time.Instant;

/**
 * Response representation of a staff note on a report.
 *
 * @param id         the note ID
 * @param status     the status associated with the note
 * @param note       the note text
 * @param authorName the name of the author
 * @param createdAt  the creation timestamp
 */
public record ReportNoteResponse(
        Long id,
        String status,
        String note,
        String authorName,
        Instant createdAt
) {
    /**
     * Maps a {@link ReportNote} entity to a response DTO.
     *
     * @param n the report note entity
     * @return a {@link ReportNoteResponse} populated from the entity
     */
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
