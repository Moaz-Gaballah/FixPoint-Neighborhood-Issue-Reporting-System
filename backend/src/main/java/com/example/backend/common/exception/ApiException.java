package com.example.backend.common.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * Base exception for API errors with an associated HTTP status code.
 * <p>
 * Handled by {@link ApiExceptionHandler} to produce consistent JSON error responses.
 */
@Getter
public class ApiException extends RuntimeException {
    private final HttpStatus statusCode;

    /**
     * Constructs an API exception with a status code and message.
     *
     * @param statusCode the HTTP status code
     * @param errorMessage the error message
     */
    public ApiException(HttpStatus statusCode, String errorMessage) {
        super(errorMessage);
        this.statusCode = statusCode;
    }

    /**
     * Returns the HTTP status code associated with this exception.
     *
     * @return the status code
     */
    public HttpStatus getStatus() {
        return statusCode;
    }
}
