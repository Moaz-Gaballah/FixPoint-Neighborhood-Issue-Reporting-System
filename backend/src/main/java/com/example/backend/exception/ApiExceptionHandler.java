package com.example.backend.exception;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.HashMap;
import java.util.Map;

/** Turns exceptions into clean JSON error messages for every controller. */
@RestControllerAdvice
public class ApiExceptionHandler {

    // Our own errors: wrong password, email already used...
    @ExceptionHandler(ApiException.class)
    public ProblemDetail handleApiException(ApiException exception){
        return ProblemDetail.forStatusAndDetail(exception.getStatusCode(), exception.getMessage());
    }

    // Invalid form data. Replies with { "detail": "...", "errors": { "password": "Use 8 to 72 characters." } }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleDataValidation(MethodArgumentNotValidException exception){
        Map<String,String > errors = new HashMap<>();
        exception.getBindingResult()
                .getFieldErrors()
                .forEach(error -> errors.putIfAbsent(error.getField(),error.getDefaultMessage()));
        ProblemDetail problemDetail = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,"Please check the highlighted fields");
        problemDetail.setProperty("errors",errors);
        return problemDetail;
    }
}
