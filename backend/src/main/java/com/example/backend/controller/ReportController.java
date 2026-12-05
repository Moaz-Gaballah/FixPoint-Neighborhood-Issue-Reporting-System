package com.example.backend.controller;

import com.example.backend.dto.CreateReportRequest;
import com.example.backend.dto.NearbyReportResponse;
import com.example.backend.dto.ReportResponse;
import com.example.backend.dto.UpdateReportStatusRequest;
import com.example.backend.exception.ApiException;
import com.example.backend.model.Report;
import com.example.backend.model.ReportPhoto;
import com.example.backend.repository.ReportPhotoRepository;
import com.example.backend.service.InputSanitizer;
import com.example.backend.service.PhotoStorageService;
import com.example.backend.service.RateLimitService;
import com.example.backend.service.ReportService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.List;

@RestController
public class ReportController {

    private final ReportService reportService;
    private final RateLimitService rateLimitService;
    private final InputSanitizer sanitizer;
    private final PhotoStorageService photoStorageService;
    private final ReportPhotoRepository photoRepository;

    public ReportController(
            ReportService reportService,
            RateLimitService rateLimitService,
            InputSanitizer sanitizer,
            PhotoStorageService photoStorageService,
            ReportPhotoRepository photoRepository) {
        this.reportService = reportService;
        this.rateLimitService = rateLimitService;
        this.sanitizer = sanitizer;
        this.photoStorageService = photoStorageService;
        this.photoRepository = photoRepository;
    }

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

    @GetMapping("/api/reports/{id}")
    public ReportResponse getReport(
            @PathVariable Long id,
            Authentication authentication) {
        return reportService.getReport(id, extractUserId(authentication), isAdminOrEmployee(authentication));
    }

    @PostMapping("/api/reports/{id}/upvote")
    public ReportResponse upvoteReport(
            @PathVariable Long id,
            Authentication authentication,
            HttpServletRequest httpRequest) {
        String ip = sanitizer.extractClientIp(httpRequest);
        rateLimitService.checkRateLimit("report-upvote", ip, 30, Duration.ofMinutes(1));
        return reportService.upvote(id, extractUserId(authentication), ip);
    }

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

    @PatchMapping("/api/admin/reports/{id}/status")
    public ReportResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateReportStatusRequest request,
            Authentication authentication) {
        return reportService.updateStatus(id, request.status(), request.note(), extractUserId(authentication));
    }

    private Long extractUserId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return null;
        }
        try {
            return Long.valueOf(authentication.getName());
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private boolean isAdminOrEmployee(Authentication authentication) {
        if (authentication == null) {
            return false;
        }
        for (GrantedAuthority auth : authentication.getAuthorities()) {
            String role = auth.getAuthority();
            if ("ROLE_ADMIN".equals(role) || "ROLE_EMPLOYEE".equals(role)) {
                return true;
            }
        }
        return false;
    }
}
