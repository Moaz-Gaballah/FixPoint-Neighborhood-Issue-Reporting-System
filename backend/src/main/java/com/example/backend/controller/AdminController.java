package com.example.backend.controller;

import com.example.backend.dto.AdminAnalyticsResponse;
import com.example.backend.dto.CreateStaffRequest;
import com.example.backend.dto.SystemSettingsDto;
import com.example.backend.dto.UpdateUserStatusRequest;
import com.example.backend.dto.UserResponse;
import com.example.backend.model.Role;
import com.example.backend.service.ReportAnalyticsService;
import com.example.backend.service.SystemSettingsService;
import com.example.backend.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class AdminController {
    private final UserService userService;
    private final SystemSettingsService settingsService;
    private final ReportAnalyticsService analyticsService;

    public AdminController(
            UserService userService,
            SystemSettingsService settingsService,
            ReportAnalyticsService analyticsService) {
        this.userService = userService;
        this.settingsService = settingsService;
        this.analyticsService = analyticsService;
    }

    @PostMapping({"/admin/users", "/api/admin/users"})
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createStaff(@Valid @RequestBody CreateStaffRequest request) {
        return userService.createStaff(request);
    }

    @GetMapping({"/admin/users", "/api/admin/users"})
    public List<UserResponse> listUsers(
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) Boolean active) {
        return userService.listUsers(role, active);
    }

    @PatchMapping({"/admin/users/{id}/status", "/api/admin/users/{id}/status"})
    public UserResponse updateUserStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserStatusRequest request) {
        return userService.updateUserStatus(id, request.active());
    }

    @GetMapping("/api/admin/settings")
    public SystemSettingsDto getSettings() {
        return settingsService.getSettings();
    }

    @PutMapping("/api/admin/settings")
    public SystemSettingsDto updateSettings(@Valid @RequestBody SystemSettingsDto request) {
        return settingsService.updateSettings(request);
    }

    @GetMapping("/api/admin/analytics")
    public AdminAnalyticsResponse getAnalytics() {
        return analyticsService.getAnalytics();
    }
}
