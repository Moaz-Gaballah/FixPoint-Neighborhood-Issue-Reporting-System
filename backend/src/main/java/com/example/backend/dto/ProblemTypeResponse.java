package com.example.backend.dto;

import com.example.backend.model.ProblemType;
import java.time.Instant;

public record ProblemTypeResponse(
        Long id,
        String slug,
        String name,
        String description,
        String icon,
        boolean isActive,
        Instant createdAt
) {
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
