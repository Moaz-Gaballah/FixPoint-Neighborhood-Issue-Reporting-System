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
     * List active.
     * @return the list active result
     */
    public List<ProblemTypeResponse> listActive() {
        return repository.findAllByIsActiveTrueOrderByIdAsc().stream()
                .map(ProblemTypeResponse::from)
                .toList();
    }

    /**
     * List all.
     * @return the list all result
     */
    public List<ProblemTypeResponse> listAll() {
        return repository.findAllByOrderByIdAsc().stream()
                .map(ProblemTypeResponse::from)
                .toList();
    }

    /**
     * Resolve active by slug.
     * @param rawSlug the raw slug
     * @return the resolve active by slug result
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
     * Create.
     * @param request the request
     * @return the create result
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
     * Update.
     * @param id the id
     * @param request the request
     * @return the update result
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
     * Deactivate.
     * @param id the id
     * @return the deactivate result
     */
    @Transactional
    public ProblemTypeResponse deactivate(Long id) {
        ProblemType pt = repository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Problem type not found."));
        pt.setActive(false);
        return ProblemTypeResponse.from(repository.save(pt));
    }
}
