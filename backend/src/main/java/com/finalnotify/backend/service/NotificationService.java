package com.finalnotify.backend.service;

import com.finalnotify.backend.dto.CreateNotificationRequest;
import com.finalnotify.backend.dto.NotificationResponse;
import com.finalnotify.backend.exception.InvalidNotificationException;
import com.finalnotify.backend.model.Notification;
import com.finalnotify.backend.model.NotificationStatus;
import com.finalnotify.backend.repository.NotificationRepository;
import com.finalnotify.backend.service.WorkerClient.WorkerResult;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

/**
 * Core business service handling notification validation, persistence, and Worker dispatch.
 */
@Service
public class NotificationService {

    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$"
    );
    private static final String DEFAULT_SUBJECT = "Notificación de Fin de Trimestre";

    private final NotificationRepository notificationRepository;
    private final WorkerClient workerClient;

    public NotificationService(NotificationRepository notificationRepository, WorkerClient workerClient) {
        this.notificationRepository = notificationRepository;
        this.workerClient = workerClient;
    }

    /**
     * Validates input, persists a PENDING notification, dispatches email via Worker,
     * and updates status to SENT or FAILED.
     */
    public NotificationResponse createAndSend(CreateNotificationRequest request) {
        if (request == null || request.getTo() == null || request.getTo().isBlank()) {
            throw new InvalidNotificationException("El correo electrónico del destinatario es obligatorio");
        }

        String recipientEmail = request.getTo().trim();
        if (!EMAIL_PATTERN.matcher(recipientEmail).matches()) {
            throw new InvalidNotificationException("Formato de correo incorrecto");
        }

        if (request.getContent() == null || request.getContent().isBlank()) {
            throw new InvalidNotificationException("El contenido del mensaje es obligatorio");
        }

        String content = request.getContent().trim();

        Notification pending = new Notification(recipientEmail, content);
        Notification saved = notificationRepository.save(pending);

        WorkerResult result = workerClient.sendEmail(
                recipientEmail,
                DEFAULT_SUBJECT,
                buildHtmlEmail(content)
        );

        if (result.success()) {
            saved.setStatus(NotificationStatus.SENT);
            saved.setErrorMessage(null);
        } else {
            saved.setStatus(NotificationStatus.FAILED);
            saved.setErrorMessage(result.errorMessage());
        }

        Notification updated = notificationRepository.save(saved);
        return NotificationResponse.from(updated);
    }

    /**
     * Returns notifications ordered from newest to oldest, optionally filtered by status.
     */
    public List<NotificationResponse> listRecent(NotificationStatus status) {
        List<Notification> records = status == null
                ? notificationRepository.findAllByOrderByCreatedAtDescIdDesc()
                : notificationRepository.findByStatusOrderByCreatedAtDescIdDesc(status);
        return records.stream()
                .map(NotificationResponse::from)
                .toList();
    }

    /**
     * Deletes all persisted notification records from the history.
     */
    public void clearHistory() {
        notificationRepository.deleteAllInBatch();
    }

    private String buildHtmlEmail(String plainContent) {
        String escaped = escapeHtml(plainContent).replace("\r\n", "\n").replace("\n", "<br/>");
        return """
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1f2937; max-width: 600px; margin: 0 auto; padding: 24px;">
                  <h2 style="color: #0f172a; margin-bottom: 16px;">Notificación de Fin de Trimestre</h2>
                  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; line-height: 1.6;">
                    %s
                  </div>
                  <p style="color: #64748b; font-size: 12px; margin-top: 20px;">
                    Enviado mediante FinalNotify.
                  </p>
                </div>
                """.formatted(escaped);
    }

    private String escapeHtml(String input) {
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
