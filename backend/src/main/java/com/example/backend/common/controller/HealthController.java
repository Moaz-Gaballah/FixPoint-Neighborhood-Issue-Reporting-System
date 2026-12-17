package com.example.backend.common.controller;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Health-check controller for the FixPoint backend.
 * <p>
 * Provides a simple endpoint to verify the application is running.
 */
@RestController
@RequestMapping("/api")
public class HealthController {

    /**
     * Health-check endpoint.
     *
     * @return a plain-text message indicating the application is working
     */
    @GetMapping(value = "/health", produces = MediaType.TEXT_PLAIN_VALUE)
    public String health() {
        return "FixPoint is working ya regala:)";
    }
}
