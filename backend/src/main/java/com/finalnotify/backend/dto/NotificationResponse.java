package com.finalnotify.backend.dto;

import com.finalnotify.backend.model.Notification;
import com.finalnotify.backend.model.NotificationStatus;
import java.time.Instant;

/**
 * Response payload representing a persisted notification record.
 */
public record NotificationResponse(
        Long id,
        String to,
        String recipientEmail,
        String content,
        NotificationStatus status,
        String errorMessage,
        Instant createdAt
) {

    public static NotificationResponse from(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getRecipientEmail(),
                notification.getRecipientEmail(),
                notification.getContent(),
                notification.getStatus(),
                notification.getErrorMessage(),
                notification.getCreatedAt()
        );
    }
}
