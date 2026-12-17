package com.example.backend.report.controller;

import com.example.backend.report.dto.CreateReportRequest;
import com.example.backend.report.dto.NearbyReportResponse;
import com.example.backend.report.dto.ReportResponse;
import com.example.backend.report.dto.UpdateReportStatusRequest;
import com.example.backend.common.exception.ApiException;
import com.example.backend.report.model.Report;
import com.example.backend.report.model.ReportPhoto;
import com.example.backend.report.repository.ReportPhotoRepository;
import com.example.backend.common.security.SecurityAuthHelper;
import com.example.backend.report.service.EmployeeReportService;
import com.example.backend.common.service.InputSanitizer;
import com.example.backend.report.service.PhotoStorageService;
import com.example.backend.common.service.RateLimitService;
import com.example.backend.report.service.ReportService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.List;

/**
 * REST controller for report management.
 * <p>
 * Exposes endpoints for creating reports (JSON and multipart), listing reports, retrieving
 * nearby reports, retrieving a single report by ID, upvoting reports, retrieving report
 * photos, and updating report status (admin). Rate limiting is applied to report submission
 * and upvoting endpoints.
 */
@RestController
public class ReportController {

    private final ReportService reportService;
    private final EmployeeReportService employeeReportService;
    private final RateLimitService rateLimitService;
    private final InputSanitizer sanitizer;
    private final PhotoStorageService photoStorageService;
    private final ReportPhotoRepository photoRepository;

    /**
     * Constructs a {@link ReportController} with its dependencies.
     *
     * @param reportService          service for general report operations
     * @param employeeReportService  service for employee-specific report operations
     * @param rateLimitService       service used to enforce per-endpoint rate limits
     * @param sanitizer              service used to extract and sanitize client input
     * @param photoStorageService    service used to store and read report photos
     * @param photoRepository        repository for report photos
     */
    public ReportController(
            ReportService reportService,
            EmployeeReportService employeeReportService,
            RateLimitService rateLimitService,
            InputSanitizer sanitizer,
            PhotoStorageService photoStorageService,
            ReportPhotoRepository photoRepository) {
        this.reportService = reportService;
        this.employeeReportService = employeeReportService;
        this.rateLimitService = rateLimitService;
        this.sanitizer = sanitizer;
        this.photoStorageService = photoStorageService;
        this.photoRepository = photoRepository;
    }

    /**
     * Creates a new report from a JSON request body.
     * <p>
     * Applies rate limiting based on client IP. When {@code force} is true and the request
     * did not originally force submission, duplicate detection is bypassed.
     *
     * @param request       the report creation request (validated)
     * @param forceParam    optional flag to force submission bypassing duplicate detection
     * @param authentication the current Spring Security authentication
     * @param httpRequest   the current HTTP request (used to extract the client IP)
     * @return the created {@link ReportResponse}
     */
    @PostMapping(value = "/api/reports", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ReportResponse createReportJson(
            @Valid @RequestBody CreateReportRequest request,
            @RequestParam(value = "force", required = false) Boolean forceParam,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        String ip = sanitizer.extractClientIp(httpRequest);
        rateLimitService.checkRateLimit("report-submit", ip, 10, Duration.ofMinutes(1));
        if (Boolean.TRUE.equals(forceParam) && !Boolean.TRUE.equals(request.force())) {
            request = new CreateReportRequest(
                    request.category(),
                    request.title(),
                    request.description(),
                    request.address(),
                    request.latitude(),
                    request.longitude(),
                    request.visibility(),
                    request.imageBase64(),
                    true
            );
        }
        return reportService.createReport(request, List.of(), extractUserId(authentication));
    }

    /**
     * Creates a new report from multipart form data (supports photo uploads).
     * <p>
     * Applies rate limiting based on client IP. Validates that a problem type and
     * description are provided.
     *
     * @param category     the problem-type category
     * @param problemType  alternative problem-type parameter name
     * @param title        optional report title
     * @param description  the report description (required)
     * @param address      optional report address
     * @param latitude     the report latitude
     * @param longitude    the report longitude
     * @param visibility   optional visibility (public/private)
     * @param force        optional flag to force submission
     * @param photos       optional list of uploaded photos
     * @param authentication the current Spring Security authentication
     * @param httpRequest  the current HTTP request (used to extract the client IP)
     * @return the created {@link ReportResponse}
     */
    @PostMapping(value = "/api/reports", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ReportResponse createReportMultipart(
            @RequestParam(value = "category", required = false) String category,
            @RequestParam(value = "problemType", required = false) String problemType,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam("description") String description,
            @RequestParam(value = "address", required = false) String address,
            @RequestParam("latitude") Double latitude,
            @RequestParam("longitude") Double longitude,
            @RequestParam(value = "visibility", required = false) String visibility,
            @RequestParam(value = "force", required = false) Boolean force,
            @RequestParam(value = "photos", required = false) List<MultipartFile> photos,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        String ip = sanitizer.extractClientIp(httpRequest);
        rateLimitService.checkRateLimit("report-submit", ip, 10, Duration.ofMinutes(1));

        String resolvedCategory = (category != null && !category.isBlank()) ? category : problemType;
        if (resolvedCategory == null || resolvedCategory.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Problem type is required.");
        }
        if (description == null || description.isBlank() || description.length() > 500) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Description must be between 1 and 500 characters.");
        }

        CreateReportRequest request = new CreateReportRequest(
                resolvedCategory, title, description, address, latitude, longitude, visibility, null, force);
        return reportService.createReport(request, photos, extractUserId(authentication));
    }

    /**
     * Lists reports with optional filtering by category, status, bounding box, and ownership.
     * <p>
     * Returns pagination metadata in the response headers {@code X-Total-Count},
     * {@code X-Page}, and {@code X-Page-Size}.
     *
     * @param category  optional problem-type category filter
     * @param type      alternative category parameter name
     * @param status    optional status filter
     * @param bbox      optional bounding box as {@code minLng,minLat,maxLng,maxLat}
     * @param mine      optional flag to show only the current user's reports
     * @param page      the zero-based page number
     * @param size      the page size (default 50)
     * @param authentication the current Spring Security authentication
     * @return a page of {@link ReportResponse} objects
     */
    @GetMapping("/api/reports")
    public ResponseEntity<List<ReportResponse>> listReports(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String bbox,
            @RequestParam(required = false) Boolean mine,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            Authentication authentication) {
        Double minLng = null, minLat = null, maxLng = null, maxLat = null;
        if (bbox != null && !bbox.isBlank()) {
            String[] parts = bbox.split(",");
            if (parts.length != 4) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "bbox must be minLng,minLat,maxLng,maxLat");
            }
            try {
                minLng = Double.parseDouble(parts[0].trim());
                minLat = Double.parseDouble(parts[1].trim());
                maxLng = Double.parseDouble(parts[2].trim());
                maxLat = Double.parseDouble(parts[3].trim());
            } catch (NumberFormatException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "bbox coordinates must be numeric.");
            }
        }

        String resolvedType = (category != null && !category.isBlank()) ? category : type;
        Page<ReportResponse> result = reportService.listReports(
                resolvedType,
                status,
                minLng, minLat, maxLng, maxLat,
                extractUserId(authentication),
                isAdminOrEmployee(authentication),
                mine,
                page,
                size);

        return ResponseEntity.ok()
                .header("X-Total-Count", String.valueOf(result.getTotalElements()))
                .header("X-Page", String.valueOf(result.getNumber()))
                .header("X-Page-Size", String.valueOf(result.getSize()))
                .body(result.getContent());
    }

    /**
     * Retrieves public reports near a given location.
     * <p>
     * Latitude and longitude are required. Radius is optional and capped server-side.
     *
     * @param category  optional problem-type category filter
     * @param type      alternative category parameter name
     * @param latitude  the centre latitude
     * @param longitude the centre longitude
     * @param lat       alternative latitude parameter name
     * @param lng       alternative longitude parameter name
     * @param radius    optional search radius in meters
     * @param authentication the current Spring Security authentication
     * @param httpRequest  the current HTTP request (used to extract the client IP)
     * @return a list of {@link NearbyReportResponse} objects
     */
    @GetMapping("/api/reports/nearby")
    public List<NearbyReportResponse> getNearby(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) Double latitude,
            @RequestParam(required = false) Double longitude,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            @RequestParam(required = false) Double radius,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        Double resolvedLat = latitude != null ? latitude : lat;
        Double resolvedLng = longitude != null ? longitude : lng;
        if (resolvedLat == null || resolvedLng == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "latitude and longitude are required.");
        }
        String resolvedCategory = (category != null && !category.isBlank()) ? category : type;
        Long currentUserId = extractUserId(authentication);
        String clientIp = httpRequest != null ? sanitizer.extractClientIp(httpRequest) : null;
        return reportService.findNearbyPublic(resolvedCategory, resolvedLat, resolvedLng, radius, currentUserId, clientIp);
    }

    /**
     * Retrieves a single report by ID.
     *
     * @param id             the ID of the report
     * @param authentication the current Spring Security authentication
     * @return the {@link ReportResponse}
     */
    @GetMapping("/api/reports/{id}")
    public ReportResponse getReport(
            @PathVariable Long id,
            Authentication authentication) {
        return reportService.getReport(id, extractUserId(authentication), isAdminOrEmployee(authentication));
    }

    /**
     * Upvotes a report.
     * <p>
     * Applies rate limiting based on client IP. Users cannot upvote their own reports.
     *
     * @param id             the ID of the report to upvote
     * @param authentication the current Spring Security authentication
     * @param httpRequest    the current HTTP request (used to extract the client IP)
     * @return the updated {@link ReportResponse}
     */
    @PostMapping("/api/reports/{id}/upvote")
    public ReportResponse upvoteReport(
            @PathVariable Long id,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        String ip = sanitizer.extractClientIp(httpRequest);
        rateLimitService.checkRateLimit("report-upvote", ip, 30, Duration.ofMinutes(1));
        return reportService.upvote(id, extractUserId(authentication), ip);
    }

    /**
     * Retrieves a report photo by its storage key.
     * <p>
     * Private photos are only viewable by the reporter or an admin/employee.
     *
     * @param storageKey    the storage key of the photo
     * @param authentication the current Spring Security authentication
     * @return the photo bytes with the appropriate content type
     */
    @GetMapping("/api/reports/photos/{storageKey}")
    public ResponseEntity<byte[]> getPhoto(
            @PathVariable String storageKey,
            Authentication authentication) {
        ReportPhoto photo = photoRepository.findByStorageKey(storageKey)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Photo not found."));
        Report report = photo.getReport();
        if ("private".equalsIgnoreCase(report.getVisibility()) && !isAdminOrEmployee(authentication)) {
            Long userId = extractUserId(authentication);
            Long reporterId = report.getReporter() != null ? report.getReporter().getId() : null;
            if (userId == null || !userId.equals(reporterId)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "You do not have permission to view this photo.");
            }
        }
        byte[] bytes = photoStorageService.readPhotoBytes(storageKey);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_TYPE, photo.getContentType())
                .header("X-Content-Type-Options", "nosniff")
                .body(bytes);
    }

    /**
     * Updates the status of a report (admin/employee endpoint).
     *
     * @param id             the ID of the report
     * @param request        the status update request (validated)
     * @param authentication the current Spring Security authentication
     * @return the updated {@link ReportResponse}
     */
    @PatchMapping("/api/admin/reports/{id}/status")
    public ReportResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateReportStatusRequest request,
            Authentication authentication) {
        return employeeReportService.updateStatus(
                id, request.status(), request.note(), SecurityAuthHelper.extractUserId(authentication));
    }

    /**
     * Extracts the authenticated user's ID from the Spring Security authentication.
     *
     * @param authentication the current authentication
     * @return the user ID, or {@code null} if it cannot be determined
     */
    private Long extractUserId(Authentication authentication) {
        return SecurityAuthHelper.extractUserId(authentication);
    }

    /**
     * Determines whether the authenticated user has admin or employee role.
     *
     * @param authentication the current authentication
     * @return {@code true} if the user is an admin or employee, {@code false} otherwise
     */
    private boolean isAdminOrEmployee(Authentication authentication) {
        return SecurityAuthHelper.hasAnyRole(authentication, "ROLE_ADMIN", "ROLE_EMPLOYEE", "ROLE_OPERATOR");
    }
}
