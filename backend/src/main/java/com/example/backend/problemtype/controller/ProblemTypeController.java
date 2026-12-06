package com.example.backend.problemtype.controller;

import com.example.backend.problemtype.dto.ProblemTypeRequest;
import com.example.backend.problemtype.dto.ProblemTypeResponse;
import com.example.backend.problemtype.service.ProblemTypeService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * REST controller for problem-type management.
 * <p>
 * Exposes endpoints for listing active problem types (public), listing all problem types
 * (admin), creating, updating, and deactivating problem types. Admin-only endpoints are
 * protected by Spring Security configuration.
 */
@RestController
public class ProblemTypeController {

    private final ProblemTypeService problemTypeService;

    /**
     * Constructs a {@link ProblemTypeController} with its dependency.
     *
     * @param problemTypeService service handling problem-type business logic
     */
    public ProblemTypeController(ProblemTypeService problemTypeService) {
        this.problemTypeService = problemTypeService;
    }

    /**
     * Lists all active problem types.
     *
     * @return a list of {@link ProblemTypeResponse} objects for active problem types
     */
    @GetMapping("/api/problem-types")
    public List<ProblemTypeResponse> listActive() {
        return problemTypeService.listActive();
    }

    /**
     * Lists all problem types (including inactive ones) for admin use.
     *
     * @return a list of all {@link ProblemTypeResponse} objects
     */
    @GetMapping("/api/admin/problem-types")
    public List<ProblemTypeResponse> listAllAdmin() {
        return problemTypeService.listAll();
    }

    /**
     * Creates a new problem type.
     *
     * @param request the problem-type creation request (validated)
     * @return the created {@link ProblemTypeResponse}
     */
    @PostMapping("/api/admin/problem-types")
    @ResponseStatus(HttpStatus.CREATED)
    public ProblemTypeResponse create(@Valid @RequestBody ProblemTypeRequest request) {
        return problemTypeService.create(request);
    }

    /**
     * Updates an existing problem type.
     *
     * @param id      the ID of the problem type to update
     * @param request the updated problem-type data (validated)
     * @return the updated {@link ProblemTypeResponse}
     */
    @PutMapping("/api/admin/problem-types/{id}")
    public ProblemTypeResponse update(
            @PathVariable Long id,
            @Valid @RequestBody ProblemTypeRequest request) {
        return problemTypeService.update(id, request);
    }

    /**
     * Deactivates a problem type.
     *
     * @param id the ID of the problem type to deactivate
     * @return the deactivated {@link ProblemTypeResponse}
     */
    @PatchMapping("/api/admin/problem-types/{id}/deactivate")
    public ProblemTypeResponse deactivate(@PathVariable Long id) {
        return problemTypeService.deactivate(id);
    }

    /**
     * Deactivates (logically deletes) a problem type.
     *
     * @param id the ID of the problem type to deactivate
     * @return the deactivated {@link ProblemTypeResponse}
     */
    @DeleteMapping("/api/admin/problem-types/{id}")
    public ProblemTypeResponse deleteDeactivate(@PathVariable Long id) {
        return problemTypeService.deactivate(id);
    }
}
