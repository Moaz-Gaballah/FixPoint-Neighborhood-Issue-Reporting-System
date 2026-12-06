package com.example.backend.report.exception;

import com.example.backend.report.dto.NearbyReportResponse;
import org.springframework.http.HttpStatus;

import java.util.List;

public class DuplicateReportException extends RuntimeException {
    private final List<NearbyReportResponse> duplicates;

    public DuplicateReportException(String message, List<NearbyReportResponse> duplicates) {
        super(message);
        this.duplicates = duplicates;
    }

    /**
     * Get status.
     * @return the get status result
     */
    public HttpStatus getStatus() {
        return HttpStatus.CONFLICT;
    }

    /**
     * Get duplicates.
     * @return the get duplicates result
     */
    public List<NearbyReportResponse> getDuplicates() {
        return duplicates;
    }
}
