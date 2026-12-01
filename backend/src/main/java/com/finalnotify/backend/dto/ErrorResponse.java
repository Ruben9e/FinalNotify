package com.finalnotify.backend.dto;

/**
 * Standard error response body returned by the API.
 */
public record ErrorResponse(String error, String message) {

    public static ErrorResponse of(String message) {
        return new ErrorResponse(message, message);
    }
}
