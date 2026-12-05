package com.example.backend.common.exception;

import com.example.backend.report.exception.DuplicateReportException;

import com.example.backend.report.dto.NearbyReportResponse;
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

/** Turns exceptions into clean JSON error messages for every controller. */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    /**
     * Handle rate limit.
     * @param exception the exception
     * @return the handle rate limit result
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
     * Handle api exception.
     * @param exception the exception
     * @return the handle api exception result
     */
    @ExceptionHandler(ApiException.class)
    public ProblemDetail handleApiException(ApiException exception) {
        return ProblemDetail.forStatusAndDetail(exception.getStatusCode(), exception.getMessage());
    }

    /**
     * Handle duplicate report.
     * @param exception the exception
     * @return the handle duplicate report result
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
     * Handle data validation.
     * @param exception the exception
     * @return the handle data validation result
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
     * Handle unreadable body.
     * @param exception the exception
     * @return the handle unreadable body result
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail handleUnreadableBody(HttpMessageNotReadableException exception) {
        log.warn("Rejected unreadable or unknown-field JSON request: {}", exception.getMessage());
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Invalid request payload or unrecognized fields.");
    }

    /**
     * Handle max upload size.
     * @param exception the exception
     * @return the handle max upload size result
     */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ProblemDetail handleMaxUploadSize(MaxUploadSizeExceededException exception) {
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.PAYLOAD_TOO_LARGE, "Uploaded file exceeds the maximum allowed size.");
    }

    /**
     * Handle illegal argument.
     * @param exception the exception
     * @return the handle illegal argument result
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleIllegalArgument(IllegalArgumentException exception) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
    }

    /**
     * Handle unexpected.
     * @param exception the exception
     * @return the handle unexpected result
     */
    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(Exception exception) {
        log.error("Unhandled server error", exception);
        return ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred. Please try again later.");
    }
}
