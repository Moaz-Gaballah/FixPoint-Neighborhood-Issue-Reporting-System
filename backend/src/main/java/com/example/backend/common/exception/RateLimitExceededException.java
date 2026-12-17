package com.example.backend.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Exception thrown when a rate limit is exceeded.
 * <p>
 * Handled by {@link ApiExceptionHandler} to return HTTP 429 with a Retry-After header.
 */
public class RateLimitExceededException extends ApiException {

    private final long retryAfterSeconds;

    /**
     * Constructs a rate limit exceeded exception.
     *
     * @param message          the error message
     * @param retryAfterSeconds the number of seconds to wait before retrying
     */
    public RateLimitExceededException(String message, long retryAfterSeconds) {
        super(HttpStatus.TOO_MANY_REQUESTS, message);
        this.retryAfterSeconds = Math.max(1L, retryAfterSeconds);
    }

    /**
     * Returns the number of seconds to wait before retrying.
     *
     * @return the retry-after seconds (minimum 1)
     */
    public long getRetryAfterSeconds() {
        return retryAfterSeconds;
    }
}
