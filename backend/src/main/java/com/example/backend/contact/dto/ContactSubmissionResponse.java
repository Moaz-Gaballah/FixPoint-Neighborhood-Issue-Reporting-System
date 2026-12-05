package com.example.backend.contact.dto;

import com.example.backend.contact.model.ContactSubmission;
import java.time.Instant;

/**
 * Response representation of a contact-form submission.
 *
 * @param id            the submission ID
 * @param name          the sender's name
 * @param email         the sender's email address
 * @param subject       the subject of the message
 * @param message       the message body
 * @param handled       whether the submission has been handled
 * @param handledAt     the timestamp when the submission was handled
 * @param handledByUserId the ID of the admin who handled the submission
 * @param createdAt     the timestamp when the submission was created
 */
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
    /**
     * Maps a {@link ContactSubmission} entity to a response DTO.
     *
     * @param entity the contact submission entity
     * @return a {@link ContactSubmissionResponse} populated from the entity
     */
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
