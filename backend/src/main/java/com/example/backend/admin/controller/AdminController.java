package com.example.backend.admin.controller;

import com.example.backend.admin.dto.AdminAnalyticsResponse;
import com.example.backend.user.dto.CreateStaffRequest;
import com.example.backend.admin.dto.SystemSettingsDto;
import com.example.backend.user.dto.UpdateUserStatusRequest;
import com.example.backend.user.dto.UserResponse;
import com.example.backend.user.model.Role;
import com.example.backend.report.service.ReportAnalyticsService;
import com.example.backend.admin.service.SystemSettingsService;
import com.example.backend.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * REST controller for administrator operations.
 * <p>
 * Exposes endpoints for creating staff accounts, listing users, updating user status,
 * managing system settings, and retrieving admin analytics. All endpoints are restricted
 * to users with the ADMIN role by Spring Security configuration.
 */
@RestController
public class AdminController {
    private final UserService userService;
    private final SystemSettingsService settingsService;
    private final ReportAnalyticsService analyticsService;

    /**
     * Constructs an {@link AdminController} with its required services.
     *
     * @param userService     service for user management
     * @param settingsService service for system settings
     * @param analyticsService service for report analytics
     */
    public AdminController(
            UserService userService,
            SystemSettingsService settingsService,
            ReportAnalyticsService analyticsService) {
        this.userService = userService;
        this.settingsService = settingsService;
        this.analyticsService = analyticsService;
    }

    /**
     * Creates a new staff account (employee or admin).
     *
     * @param request the staff creation request (validated)
     * @return the created {@link UserResponse}
     */
    @PostMapping({"/admin/users", "/api/admin/users"})
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createStaff(@Valid @RequestBody CreateStaffRequest request) {
        return userService.createStaff(request);
    }

    /**
     * Lists users, optionally filtered by role and/or active status.
     *
     * @param role   optional role filter
     * @param active optional active-status filter
     * @return a list of {@link UserResponse} objects matching the filters
     */
    @GetMapping({"/admin/users", "/api/admin/users"})
    public List<UserResponse> listUsers(
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) Boolean active) {
        return userService.listUsers(role, active);
    }

    /**
     * Updates the active status of a user.
     *
     * @param id      the ID of the user to update
     * @param request the requested active status (validated)
     * @return the updated {@link UserResponse}
     */
    @PatchMapping({"/admin/users/{id}/status", "/api/admin/users/{id}/status"})
    public UserResponse updateUserStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserStatusRequest request) {
        return userService.updateUserStatus(id, request.active());
    }

    /**
     * Retrieves the current system settings.
     *
     * @return the {@link SystemSettingsDto}
     */
    @GetMapping("/api/admin/settings")
    public SystemSettingsDto getSettings() {
        return settingsService.getSettings();
    }

    /**
     * Updates the system settings.
     *
     * @param request the settings to update (validated)
     * @return the updated {@link SystemSettingsDto}
     */
    @PutMapping("/api/admin/settings")
    public SystemSettingsDto updateSettings(@Valid @RequestBody SystemSettingsDto request) {
        return settingsService.updateSettings(request);
    }

    /**
     * Retrieves admin analytics for the dashboard.
     *
     * @return the {@link AdminAnalyticsResponse}
     */
    @GetMapping("/api/admin/analytics")
    public AdminAnalyticsResponse getAnalytics() {
        return analyticsService.getAnalytics();
    }
}
