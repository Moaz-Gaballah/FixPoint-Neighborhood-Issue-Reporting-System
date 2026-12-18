package com.example.backend.common.exception;

import com.example.backend.report.dto.NearbyReportResponse;
import com.example.backend.report.exception.DuplicateReportException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.util.HashMap;
import java.util.Map;

/**
 * Global exception handler for the backend.
 * <p>
 * Converts exceptions into consistent JSON {@link ProblemDetail} responses with
 * appropriate HTTP status codes.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    /**
     * Handles rate limit exceeded exceptions.
     *
     * @param exception the rate limit exception
     * @return a 429 response with retry-after information
     */
    @ExceptionHandler(RateLimitExceededException.class)
    public ResponseEntity<ProblemDetail> handleRateLimit(RateLimitExceededException exception) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, exception.getMessage());
        detail.setProperty("retryAfterSeconds", exception.getRetryAfterSeconds());
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(exception.getRetryAfterSeconds()))
                .body(detail);
    }

    /**
     * Handles general API exceptions.
     *
     * @param exception the API exception
     * @return a ProblemDetail with the exception's status and message
     */
    @ExceptionHandler(ApiException.class)
    public ProblemDetail handleApiException(ApiException exception) {
        return ProblemDetail.forStatusAndDetail(exception.getStatusCode(), exception.getMessage());
    }

    /**
     * Handles duplicate report exceptions.
     *
     * @param exception the duplicate report exception
     * @return a 409 response with duplicate details
     */
    @ExceptionHandler(DuplicateReportException.class)
    public ProblemDetail handleDuplicateReport(DuplicateReportException exception) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, exception.getMessage());
        if (!exception.getDuplicates().isEmpty()) {
            NearbyReportResponse primary = exception.getDuplicates().get(0);
            problem.setProperty("existingReportId", primary.id());
            problem.setProperty("distanceMeters", primary.distanceMeters());
        }
        problem.setProperty("duplicates", exception.getDuplicates());
        return problem;
    }

    /**
     * Handles validation failures from @Validated request bodies.
     *
     * @param exception the validation exception
     * @return a 400 response with field-level error messages
     */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleDataValidation(MethodArgumentNotValidException exception) {
        Map<String, String> errors = new HashMap<>();
        exception.getBindingResult()
                .getFieldErrors()
                .forEach(error -> errors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        ProblemDetail problemDetail = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Please check the highlighted fields");
        problemDetail.setProperty("errors", errors);
        return problemDetail;
    }

    /**
     * Handles unreadable or malformed JSON request bodies.
     *
     * @param exception the message not readable exception
     * @return a 400 response
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail handleUnreadableBody(HttpMessageNotReadableException exception) {
        log.warn("Rejected unreadable or unknown-field JSON request: {}", exception.getMessage());
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Invalid request payload or unrecognized fields.");
    }

    /**
     * Handles multipart uploads exceeding the configured size limit.
     *
     * @param exception the max upload size exception
     * @return a 413 response
     */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ProblemDetail handleMaxUploadSize(MaxUploadSizeExceededException exception) {
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.CONTENT_TOO_LARGE, "Uploaded file exceeds the maximum allowed size.");
    }

    /**
     * Handles illegal argument exceptions.
     *
     * @param exception the illegal argument exception
     * @return a 400 response
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleIllegalArgument(IllegalArgumentException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    /**
     * Handles any unexpected exceptions.
     *
     * @param exception the unexpected exception
     * @return a 500 response
     */
    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(Exception exception) {
        log.error("Unhandled server error", exception);
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred. Please try again later.");
    }
}
