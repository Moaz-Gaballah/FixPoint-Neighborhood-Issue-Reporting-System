package com.example.backend.common.service;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

/**
 * Sanitizes user input to prevent XSS and extracts client IP addresses.
 */
@Component
public class InputSanitizer {

    /**
     * Trims, strips ASCII control characters (except newlines/tabs), and HTML-escapes
     * text so stored values cannot execute XSS in admin views.
     *
     * @param input the raw input text
     * @return the sanitized text, or null if input is null
     */
    public String sanitizeText(String input) {
        if (input == null) {
            return null;
        }
        String cleaned = input
                .replaceAll("[\\p{Cc}&&[^\\r\\n\\t]]", "")
                .trim();
        return HtmlUtils.htmlEscape(cleaned);
    }

    /**
     * Extracts the client IP address from an HTTP request.
     * <p>
     * Checks the {@code X-Forwarded-For} header first, falling back to
     * {@code HttpServletRequest.getRemoteAddr()}.
     *
     * @param request the HTTP request
     * @return the client IP address, or "unknown" if it cannot be determined
     */
    public String extractClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isEmpty()) {
                return first.substring(0, Math.min(first.length(), 64));
            }
        }
        String remote = request.getRemoteAddr();
        return remote != null ? remote.substring(0, Math.min(remote.length(), 64)) : "unknown";
    }
}
