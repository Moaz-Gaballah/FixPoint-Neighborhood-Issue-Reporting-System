package com.example.backend.controller;

import com.example.backend.dto.ProblemTypeRequest;
import com.example.backend.dto.ProblemTypeResponse;
import com.example.backend.service.ProblemTypeService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class ProblemTypeController {

    private final ProblemTypeService problemTypeService;

    public ProblemTypeController(ProblemTypeService problemTypeService) {
        this.problemTypeService = problemTypeService;
    }

    @GetMapping("/api/problem-types")
    public List<ProblemTypeResponse> listActive() {
        return problemTypeService.listActive();
    }

    @GetMapping("/api/admin/problem-types")
    public List<ProblemTypeResponse> listAllAdmin() {
        return problemTypeService.listAll();
    }

    @PostMapping("/api/admin/problem-types")
    @ResponseStatus(HttpStatus.CREATED)
    public ProblemTypeResponse create(@Valid @RequestBody ProblemTypeRequest request) {
        return problemTypeService.create(request);
    }

    @PutMapping("/api/admin/problem-types/{id}")
    public ProblemTypeResponse update(
            @PathVariable Long id,
            @Valid @RequestBody ProblemTypeRequest request) {
        return problemTypeService.update(id, request);
    }

    @PatchMapping("/api/admin/problem-types/{id}/deactivate")
    public ProblemTypeResponse deactivate(@PathVariable Long id) {
        return problemTypeService.deactivate(id);
    }

    @DeleteMapping("/api/admin/problem-types/{id}")
    public ProblemTypeResponse deleteDeactivate(@PathVariable Long id) {
        return problemTypeService.deactivate(id);
    }
}
