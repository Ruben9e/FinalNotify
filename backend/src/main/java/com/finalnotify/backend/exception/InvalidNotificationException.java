package com.finalnotify.backend.exception;

/**
 * Exception thrown when notification input fails business validation.
 */
public class InvalidNotificationException extends RuntimeException {

    public InvalidNotificationException(String message) {
        super(message);
    }
}
