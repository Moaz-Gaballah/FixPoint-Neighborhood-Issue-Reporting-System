package com.example.backend.common.service;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

@Component
public class InputSanitizer {

    /**
     * Trims, strips ASCII control characters (except newlines/tabs), and HTML-escapes
     * text so stored values cannot execute XSS in admin views.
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
     * Extract client ip.
     * @param request the request
     * @return the extract client ip result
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
