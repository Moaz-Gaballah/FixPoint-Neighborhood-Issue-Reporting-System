package com.example.backend.dto;

import com.example.backend.model.ContactSubmission;
import java.time.Instant;

public record ContactSubmissionResponse(
        Long id,
        String name,
        String email,
        String subject,
        String message,
        boolean handled,
        Instant handledAt,
        Long handledByUserId,
        Instant createdAt
) {
    public static ContactSubmissionResponse from(ContactSubmission entity) {
        return new ContactSubmissionResponse(
                entity.getId(),
                entity.getName(),
                entity.getEmail(),
                entity.getSubject(),
                entity.getMessage(),
                entity.isHandled(),
                entity.getHandledAt(),
                entity.getHandledBy() != null ? entity.getHandledBy().getId() : null,
                entity.getCreatedAt()
        );
    }
}
