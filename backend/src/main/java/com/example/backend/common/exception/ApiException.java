package com.example.backend.common.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public class ApiException extends RuntimeException{
    private final HttpStatus statusCode;
    public ApiException(HttpStatus statusCode,String errorMessage){
        super(errorMessage);
        this.statusCode = statusCode;
    }

    /**
     * Get status.
     * @return the get status result
     */
    public HttpStatus getStatus() { return statusCode; }
}
