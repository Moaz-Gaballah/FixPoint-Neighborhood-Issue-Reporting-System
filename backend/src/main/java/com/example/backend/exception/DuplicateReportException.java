package com.example.backend.exception;

import com.example.backend.dto.NearbyReportResponse;
import org.springframework.http.HttpStatus;

import java.util.List;

public class DuplicateReportException extends RuntimeException {
    private final List<NearbyReportResponse> duplicates;

    public DuplicateReportException(String message, List<NearbyReportResponse> duplicates) {
        super(message);
        this.duplicates = duplicates;
    }

    public HttpStatus getStatus() {
        return HttpStatus.CONFLICT;
    }

    public List<NearbyReportResponse> getDuplicates() {
        return duplicates;
    }
}
