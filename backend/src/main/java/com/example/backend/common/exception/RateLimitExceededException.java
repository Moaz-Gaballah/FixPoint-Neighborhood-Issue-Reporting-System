package com.example.backend.common.exception;

import org.springframework.http.HttpStatus;

public class RateLimitExceededException extends ApiException {

    private final long retryAfterSeconds;

    public RateLimitExceededException(String message, long retryAfterSeconds) {
        super(HttpStatus.TOO_MANY_REQUESTS, message);
        this.retryAfterSeconds = Math.max(1L, retryAfterSeconds);
    }

    /**
     * Get retry after seconds.
     * @return the get retry after seconds result
     */
    public long getRetryAfterSeconds() {
        return retryAfterSeconds;
    }
}
