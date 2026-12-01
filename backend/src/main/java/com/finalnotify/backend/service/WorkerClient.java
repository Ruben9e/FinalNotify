package com.finalnotify.backend.service;

import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * HTTP client responsible for invoking the Cloudflare Worker email endpoint.
 */
@Service
public class WorkerClient {

    private final RestClient restClient;
    private final String workerSendUrl;

    public WorkerClient(
            @Value("${app.worker-url:http://localhost:8787/send}") String workerUrl,
            @Value("${app.worker-timeout-ms:10000}") int timeoutMs) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(timeoutMs));
        requestFactory.setReadTimeout(Duration.ofMillis(timeoutMs));

        this.restClient = RestClient.builder()
                .requestFactory(requestFactory)
                .build();
        this.workerSendUrl = normalizeWorkerUrl(workerUrl);
    }

    /**
     * Sends an email payload to the Cloudflare Worker and returns the delivery result.
     */
    public WorkerResult sendEmail(String to, String subject, String html) {
        Map<String, String> payload = Map.of(
                "to", to,
                "subject", subject,
                "html", html
        );

        try {
            return restClient.post()
                    .uri(workerSendUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .exchange((request, response) -> {
                        if (response.getStatusCode().is2xxSuccessful()) {
                            Map<?, ?> body = readBodyAsMap(response);
                            Object id = body != null ? body.get("id") : null;
                            return WorkerResult.success(id != null ? id.toString() : null);
                        }
                        Map<?, ?> errorBody = readBodyAsMap(response);
                        Object errorObj = errorBody != null ? errorBody.get("error") : null;
                        String errorMessage = errorObj != null && !errorObj.toString().isBlank()
                                ? errorObj.toString()
                                : "El servicio de correo respondió con código " + response.getStatusCode().value();
                        return WorkerResult.failure(errorMessage);
                    });
        } catch (Exception ex) {
            return WorkerResult.failure("El servicio de correo no está disponible temporalmente");
        }
    }

    private Map<?, ?> readBodyAsMap(RestClient.RequestHeadersSpec.ConvertibleClientHttpResponse response) {
        try {
            return response.bodyTo(Map.class);
        } catch (Exception ignored) {
            return null;
        }
    }

    static String normalizeWorkerUrl(String rawUrl) {
        String trimmed = rawUrl == null ? "" : rawUrl.trim();
        if (trimmed.isEmpty()) {
            return "http://localhost:8787/send";
        }
        if (trimmed.endsWith("/send")) {
            return trimmed;
        }
        return trimmed.endsWith("/") ? trimmed + "send" : trimmed + "/send";
    }

    /**
     * Outcome returned by the Cloudflare Worker invocation.
     */
    public record WorkerResult(boolean success, String messageId, String errorMessage) {
        public static WorkerResult success(String messageId) {
            return new WorkerResult(true, messageId, null);
        }

        public static WorkerResult failure(String errorMessage) {
            return new WorkerResult(false, null, errorMessage);
        }
    }
}
