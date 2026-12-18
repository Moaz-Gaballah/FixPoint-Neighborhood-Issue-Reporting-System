package com.example.backend.report.controller;

import com.example.backend.report.dto.AssignReportRequest;
import com.example.backend.report.dto.ReportResponse;
import com.example.backend.report.dto.UpdateReportStatusRequest;
import com.example.backend.common.security.SecurityAuthHelper;
import com.example.backend.report.service.EmployeeReportService;
import com.example.backend.report.service.ReportService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * REST controller for employee (staff) report management.
 * <p>
 * Exposes endpoints for listing the triage queue, retrieving a report, updating a report's
 * status, and assigning a report to a staff member. Access is restricted to EMPLOYEE and
 * ADMIN roles by Spring Security configuration.
 */
@RestController
@RequestMapping("/api/employee/reports")
public class EmployeeReportController {

    private final ReportService reportService;
    private final EmployeeReportService employeeReportService;

    /**
     * Constructs an {@link EmployeeReportController} with its dependencies.
     *
     * @param reportService          service for general report operations
     * @param employeeReportService  service for employee-specific report operations
     */
    public EmployeeReportController(ReportService reportService, EmployeeReportService employeeReportService) {
        this.reportService = reportService;
        this.employeeReportService = employeeReportService;
    }

    /**
     * Lists reports in the employee triage queue with optional filtering and pagination.
     * <p>
     * Returns pagination metadata in the response headers {@code X-Total-Count},
     * {@code X-Page}, and {@code X-Page-Size}.
     *
     * @param category      optional problem-type category filter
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
        Page<ReportResponse> result = employeeReportService.listQueue(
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
        return reportService.getReport(id, SecurityAuthHelper.extractUserId(authentication), true);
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
            @Valid @RequestBody UpdateReportStatusRequest request,
            Authentication authentication) {
        return employeeReportService.updateStatus(
                id, request.status(), request.note(), SecurityAuthHelper.extractUserId(authentication));
    }

    /**
     * Assigns a report to a staff member.
     * <p>
     * If no assignee is provided, the report is assigned to the current actor. Only admins
     * may assign to another user.
     *
     * @param id             the ID of the report
     * @param request        the optional assignment request containing the assignee ID
     * @param authentication the current Spring Security authentication
     * @return the updated {@link ReportResponse}
     */
    @PatchMapping("/{id}/assign")
    public ReportResponse assignReport(
            @PathVariable Long id,
            @RequestBody(required = false) AssignReportRequest request,
            Authentication authentication) {
        Long assigneeId = request != null ? request.assigneeId() : null;
        return employeeReportService.assignReport(
                id,
                assigneeId,
                SecurityAuthHelper.extractUserId(authentication),
                SecurityAuthHelper.hasAnyRole(authentication, "ROLE_ADMIN"));
    }
}
