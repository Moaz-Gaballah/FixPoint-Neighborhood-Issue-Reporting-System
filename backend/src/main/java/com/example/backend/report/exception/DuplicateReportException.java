package com.example.backend.report.exception;

import com.example.backend.report.dto.NearbyReportResponse;
import org.springframework.http.HttpStatus;

import java.util.List;

/**
 * Exception thrown when a duplicate report is detected during submission.
 * <p>
 * Handled by {@link com.example.backend.common.exception.ApiExceptionHandler} to return
 * HTTP 409 Conflict with details about the existing duplicate reports.
 */
public class DuplicateReportException extends RuntimeException {
    private final List<NearbyReportResponse> duplicates;

    /**
     * Constructs a duplicate report exception.
     *
     * @param message     the error message
     * @param duplicates  the list of existing duplicate reports
     */
    public DuplicateReportException(String message, List<NearbyReportResponse> duplicates) {
        super(message);
        this.duplicates = duplicates;
    }

    /**
     * Returns the HTTP status code for this exception (409 Conflict).
     *
     * @return the status code
     */
    public HttpStatus getStatus() {
        return HttpStatus.CONFLICT;
    }

    /**
     * Returns the list of duplicate reports.
     *
     * @return the duplicates
     */
    public List<NearbyReportResponse> getDuplicates() {
        return duplicates;
    }
}
