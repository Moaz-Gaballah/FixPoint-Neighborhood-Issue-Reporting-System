package com.example.backend.problemtype.service;

import com.example.backend.common.service.InputSanitizer;

import com.example.backend.problemtype.dto.ProblemTypeRequest;
import com.example.backend.problemtype.dto.ProblemTypeResponse;
import com.example.backend.common.exception.ApiException;
import com.example.backend.problemtype.model.ProblemType;
import com.example.backend.problemtype.repository.ProblemTypeRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Service for managing problem types (issue categories).
 * <p>
 * Handles listing active/all problem types, resolving by slug, and CRUD operations
 * for admin management of categories.
 */
@Service
public class ProblemTypeService {

    private static final Map<String, String> SLUG_ALIASES = Map.of(
            "broken_streetlight", "streetlight",
            "garbage_accumulation", "garbage",
            "graffiti_vandalism", "graffiti",
            "damaged_missing_road_sign", "damaged_road_sign",
            "damaged_public_bench_or_playground", "damaged_public_bench",
            "burning_waste_air_pollution", "burning_waste"
    );

    private final ProblemTypeRepository repository;
    private final InputSanitizer sanitizer;

    public ProblemTypeService(ProblemTypeRepository repository, InputSanitizer sanitizer) {
        this.repository = repository;
        this.sanitizer = sanitizer;
    }

    /**
     * Lists all active problem types ordered by ID.
     *
     * @return a list of {@link ProblemTypeResponse} objects
     */
    public List<ProblemTypeResponse> listActive() {
        return repository.findAllByIsActiveTrueOrderByIdAsc().stream()
                .map(ProblemTypeResponse::from)
                .toList();
    }

    /**
     * Lists all problem types (including inactive) ordered by ID.
     *
     * @return a list of all {@link ProblemTypeResponse} objects
     */
    public List<ProblemTypeResponse> listAll() {
        return repository.findAllByOrderByIdAsc().stream()
                .map(ProblemTypeResponse::from)
                .toList();
    }

    /**
     * Resolves an active problem type by its slug.
     * <p>
     * Normalizes the slug (lowercase, replaces hyphens with underscores) and applies
     * known aliases before looking it up.
     *
     * @param rawSlug the raw slug string
     * @return the active {@link ProblemType}
     * @throws ApiException if the slug is blank, unknown, or inactive
     */
    public ProblemType resolveActiveBySlug(String rawSlug) {
        if (rawSlug == null || rawSlug.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Problem type is required.");
        }
        String normalized = rawSlug.trim().toLowerCase(Locale.ROOT).replace('-', '_');
        String canonical = SLUG_ALIASES.getOrDefault(normalized, normalized);
        ProblemType type = repository.findBySlugIgnoreCase(canonical)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Unknown problem type: " + rawSlug));
        if (!type.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This problem type is currently inactive.");
        }
        return type;
    }

    /**
     * Creates a new problem type.
     *
     * @param request the creation request (validated)
     * @return the created {@link ProblemTypeResponse}
     * @throws ApiException if a problem type with the same slug already exists
     */
    @Transactional
    public ProblemTypeResponse create(ProblemTypeRequest request) {
        String slug = request.slug().trim().toLowerCase(Locale.ROOT);
        if (repository.existsBySlugIgnoreCase(slug)) {
            throw new ApiException(HttpStatus.CONFLICT, "A problem type with this slug already exists.");
        }
        ProblemType pt = new ProblemType(
                slug,
                sanitizer.sanitizeText(request.name()),
                sanitizer.sanitizeText(request.description()),
                sanitizer.sanitizeText(request.icon()),
                request.isActive() == null || request.isActive()
        );
        return ProblemTypeResponse.from(repository.save(pt));
    }

    /**
     * Updates an existing problem type.
     *
     * @param id      the ID of the problem type to update
     * @param request the update request (validated)
     * @return the updated {@link ProblemTypeResponse}
     * @throws ApiException if the problem type is not found or the slug conflicts
     */
    @Transactional
    public ProblemTypeResponse update(Long id, ProblemTypeRequest request) {
        ProblemType pt = repository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Problem type not found."));
        String newSlug = request.slug().trim().toLowerCase(Locale.ROOT);
        if (!pt.getSlug().equalsIgnoreCase(newSlug) && repository.existsBySlugIgnoreCase(newSlug)) {
            throw new ApiException(HttpStatus.CONFLICT, "A problem type with this slug already exists.");
        }
        pt.setSlug(newSlug);
        pt.setName(sanitizer.sanitizeText(request.name()));
        pt.setDescription(sanitizer.sanitizeText(request.description()));
        pt.setIcon(sanitizer.sanitizeText(request.icon()));
        if (request.isActive() != null) {
            pt.setActive(request.isActive());
        }
        return ProblemTypeResponse.from(repository.save(pt));
    }

    /**
     * Deactivates a problem type (soft delete).
     *
     * @param id the ID of the problem type to deactivate
     * @return the deactivated {@link ProblemTypeResponse}
     * @throws ApiException if the problem type is not found
     */
    @Transactional
    public ProblemTypeResponse deactivate(Long id) {
        ProblemType pt = repository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Problem type not found."));
        pt.setActive(false);
        return ProblemTypeResponse.from(repository.save(pt));
    }
}
