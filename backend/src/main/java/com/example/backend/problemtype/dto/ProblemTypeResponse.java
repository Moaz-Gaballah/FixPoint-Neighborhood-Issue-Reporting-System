package com.example.backend.problemtype.dto;

import com.example.backend.problemtype.model.ProblemType;
import java.time.Instant;

/**
 * Response representation of a problem type.
 *
 * @param id          the problem type ID
 * @param slug        the unique slug
 * @param name        the problem type name
 * @param description the problem type description
 * @param icon        the problem type icon identifier
 * @param isActive    whether the problem type is active
 * @param createdAt   the creation timestamp
 */
public record ProblemTypeResponse(
        Long id,
        String slug,
        String name,
        String description,
        String icon,
        boolean isActive,
        Instant createdAt
) {
    /**
     * Maps a {@link ProblemType} entity to a response DTO.
     *
     * @param pt the problem type entity
     * @return a {@link ProblemTypeResponse} populated from the entity
     */
    public static ProblemTypeResponse from(ProblemType pt) {
        return new ProblemTypeResponse(
                pt.getId(),
                pt.getSlug(),
                pt.getName(),
                pt.getDescription(),
                pt.getIcon(),
                pt.isActive(),
                pt.getCreatedAt()
        );
    }
}
