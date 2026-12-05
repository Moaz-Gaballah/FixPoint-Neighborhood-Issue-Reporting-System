package com.example.backend.controller;

import com.example.backend.dto.AssignReportRequest;
import com.example.backend.dto.ReportResponse;
import com.example.backend.dto.UpdateReportStatusRequest;
import com.example.backend.security.SecurityAuthHelper;
import com.example.backend.service.EmployeeReportService;
import com.example.backend.service.ReportService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/employee/reports")
public class EmployeeReportController {

    private final ReportService reportService;
    private final EmployeeReportService employeeReportService;

    public EmployeeReportController(ReportService reportService, EmployeeReportService employeeReportService) {
        this.reportService = reportService;
        this.employeeReportService = employeeReportService;
    }

    @GetMapping
    public ResponseEntity<java.util.List<ReportResponse>> listQueue(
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

    @GetMapping("/{id}")
    public ReportResponse getReport(@PathVariable Long id, Authentication authentication) {
        return reportService.getReport(id, SecurityAuthHelper.extractUserId(authentication), true);
    }

    @PatchMapping("/{id}/status")
    public ReportResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateReportStatusRequest request,
            Authentication authentication) {
        return employeeReportService.updateStatus(
                id, request.status(), request.note(), SecurityAuthHelper.extractUserId(authentication));
    }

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
