package com.finalnotify.backend.dto;

import com.fasterxml.jackson.annotation.JsonAlias;

/**
 * Request payload for {@code POST /api/notifications}.
 */
public class CreateNotificationRequest {

    @JsonAlias("recipientEmail")
    private String to;

    private String content;

    public CreateNotificationRequest() {
    }

    public CreateNotificationRequest(String to, String content) {
        this.to = to;
        this.content = content;
    }

    public String getTo() {
        return to;
    }

    public void setTo(String to) {
        this.to = to;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }
}
