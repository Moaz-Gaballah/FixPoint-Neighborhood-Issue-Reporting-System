package com.example.backend.controller;

import com.example.backend.dto.ContactRequest;
import com.example.backend.dto.ContactSubmissionResponse;
import com.example.backend.service.ContactService;
import com.example.backend.service.InputSanitizer;
import com.example.backend.service.RateLimitService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Map;

@RestController
public class ContactController {

    private final ContactService contactService;
    private final RateLimitService rateLimitService;
    private final InputSanitizer sanitizer;

    public ContactController(
            ContactService contactService,
            RateLimitService rateLimitService,
            InputSanitizer sanitizer) {
        this.contactService = contactService;
        this.rateLimitService = rateLimitService;
        this.sanitizer = sanitizer;
    }

    @PostMapping("/api/contact")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> submitContact(
            @Valid @RequestBody ContactRequest request,
            HttpServletRequest httpRequest) {
        String ip = sanitizer.extractClientIp(httpRequest);
        rateLimitService.checkRateLimit("contact", ip, 5, Duration.ofMinutes(1));
        contactService.submit(request, ip);
        return Map.of("success", true, "message", "Thank you for contacting us.");
    }

    @GetMapping("/api/admin/contact")
    public Page<ContactSubmissionResponse> listSubmissions(
            @RequestParam(required = false) Boolean handled,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return contactService.listSubmissions(handled, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
    }

    @PatchMapping("/api/admin/contact/{id}/handled")
    public ContactSubmissionResponse markHandled(
            @PathVariable Long id,
            Authentication authentication) {
        Long adminId = Long.valueOf(authentication.getName());
        return contactService.markHandled(id, adminId);
    }
}
