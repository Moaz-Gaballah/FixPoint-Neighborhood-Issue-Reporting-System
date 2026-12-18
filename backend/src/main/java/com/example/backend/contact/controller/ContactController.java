package com.example.backend.contact.controller;

import com.example.backend.contact.dto.ContactRequest;
import com.example.backend.contact.dto.ContactSubmissionResponse;
import com.example.backend.contact.service.ContactService;
import com.example.backend.common.exception.ApiException;
import com.example.backend.common.security.SecurityAuthHelper;
import com.example.backend.common.service.InputSanitizer;
import com.example.backend.common.service.RateLimitService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Map;

/**
 * REST controller for contact-form submissions.
 * <p>
 * Exposes endpoints for submitting a contact message, listing submissions (admin),
 * and marking a submission as handled. Rate limiting and client IP sanitization are
 * applied to the submission endpoint.
 */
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

    /**
     * Submits a new contact message.
     * <p>
     * Applies rate limiting based on client IP, stores the submission, and notifies an admin.
     * Includes a honeypot check that silently ignores bot submissions.
     *
     * @param request     the contact request (validated)
     * @param httpRequest the current HTTP request (used to extract the client IP)
     * @return a map containing success status and a thank-you message
     */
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

    /**
     * Lists contact submissions, optionally filtered by handled status.
     *
     * @param handled optional filter for handled/unhandled submissions
     * @param page    the zero-based page number
     * @param size    the page size (capped at 100)
     * @return a page of {@link ContactSubmissionResponse} objects
     */
    @GetMapping("/api/admin/contact")
    public Page<ContactSubmissionResponse> listSubmissions(
            @RequestParam(required = false) Boolean handled,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return contactService.listSubmissions(handled, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
    }

    /**
     * Marks a contact submission as handled by an admin.
     *
     * @param id             the ID of the submission to mark
     * @param authentication the current Spring Security authentication (admin)
     * @return the updated {@link ContactSubmissionResponse}
     */
    @PatchMapping("/api/admin/contact/{id}/handled")
    public ContactSubmissionResponse markHandled(
            @PathVariable Long id,
            Authentication authentication) {
        Long adminId = SecurityAuthHelper.extractUserId(authentication);
        if (adminId == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        return contactService.markHandled(id, adminId);
    }
}
