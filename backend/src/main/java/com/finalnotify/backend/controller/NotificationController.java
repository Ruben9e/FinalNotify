package com.finalnotify.backend.controller;

import com.finalnotify.backend.dto.CreateNotificationRequest;
import com.finalnotify.backend.dto.NotificationResponse;
import com.finalnotify.backend.model.NotificationStatus;
import com.finalnotify.backend.service.NotificationService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public REST controller for creating, listing, and clearing end-of-term notifications.
 */
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @PostMapping
    public ResponseEntity<NotificationResponse> create(@RequestBody(required = false) CreateNotificationRequest request) {
        NotificationResponse response = notificationService.createAndSend(request);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<NotificationResponse>> list(
            @RequestParam(required = false) NotificationStatus status) {
        return ResponseEntity.ok(notificationService.listRecent(status));
    }

    @DeleteMapping
    public ResponseEntity<Void> clearHistory() {
        notificationService.clearHistory();
        return ResponseEntity.noContent().build();
    }
}
