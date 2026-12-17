package com.example.backend.operator.controller;

import com.example.backend.operator.dto.OperatorReportActionRequest;
import com.example.backend.operator.service.OperatorReportService;
import com.example.backend.report.dto.ReportResponse;
import com.example.backend.common.security.SecurityAuthHelper;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * REST controller for operator report operations.
 * <p>
 * Exposes endpoints for operators to view the triage queue, retrieve report details,
 * update report status, and assign reports to staff. Access is restricted to users
 * with the OPERATOR, EMPLOYEE, or ADMIN role.
 */
@RestController
@RequestMapping("/api/operator/reports")
public class OperatorReportController {

    private final OperatorReportService operatorReportService;

    /**
     * Constructs an {@link OperatorReportController} with its dependency.
     *
     * @param operatorReportService service for operator report operations
     */
    public OperatorReportController(OperatorReportService operatorReportService) {
        this.operatorReportService = operatorReportService;
    }

    /**
     * Lists reports in the operator triage queue with optional filtering and pagination.
     * <p>
     * Returns pagination metadata in the response headers {@code X-Total-Count},
     * {@code X-Page}, and {@code X-Page-Size}.
     *
     * @param category      optional problem-type category slug filter
     * @param status        optional status filter
     * @param governorate   optional governorate filter
     * @param search        optional full-text search term
     * @param assignedToMe  optional filter to show only reports assigned to the current user
     * @param sort          the sort field (default {@code priority})
     * @param page          the zero-based page number
     * @param size          the page size (default 50)
     * @param authentication the current Spring Security authentication
     * @return a page of {@link ReportResponse} objects
     */
    @GetMapping
    public ResponseEntity<List<ReportResponse>> listQueue(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String governorate,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Boolean assignedToMe,
            @RequestParam(defaultValue = "priority") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            Authentication authentication) {
        Page<ReportResponse> result = operatorReportService.listQueue(
                category, status, governorate, search, assignedToMe, sort,
                SecurityAuthHelper.extractUserId(authentication), page, size);
        return ResponseEntity.ok()
                .header("X-Total-Count", String.valueOf(result.getTotalElements()))
                .header("X-Page", String.valueOf(result.getNumber()))
                .header("X-Page-Size", String.valueOf(result.getSize()))
                .body(result.getContent());
    }

    /**
     * Retrieves a single report by ID.
     *
     * @param id             the ID of the report
     * @param authentication the current Spring Security authentication
     * @return the {@link ReportResponse}
     */
    @GetMapping("/{id}")
    public ReportResponse getReport(@PathVariable Long id, Authentication authentication) {
        return operatorReportService.getReport(id, SecurityAuthHelper.extractUserId(authentication));
    }

    /**
     * Updates the status of a report and optionally adds a staff note.
     *
     * @param id             the ID of the report
     * @param request        the status update request (validated)
     * @param authentication the current Spring Security authentication
     * @return the updated {@link ReportResponse}
     */
    @PatchMapping("/{id}/status")
    public ReportResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody OperatorReportActionRequest request,
            Authentication authentication) {
        return operatorReportService.updateStatus(
                id, request.status(), request.note(), SecurityAuthHelper.extractUserId(authentication));
    }

    /**
     * Assigns a report to a staff member.
     * <p>
     * If no assignee ID is provided, the report is assigned to the current operator.
     *
     * @param id             the ID of the report
     * @param assigneeId     optional ID of the user to assign the report to
     * @param authentication the current Spring Security authentication
     * @return the updated {@link ReportResponse}
     */
    @PatchMapping("/{id}/assign")
    public ReportResponse assignReport(
            @PathVariable Long id,
            @RequestParam(required = false) Long assigneeId,
            Authentication authentication) {
        return operatorReportService.assignReport(
                id, assigneeId, SecurityAuthHelper.extractUserId(authentication));
    }
}
