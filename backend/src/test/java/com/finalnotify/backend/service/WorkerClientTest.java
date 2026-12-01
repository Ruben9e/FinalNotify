package com.finalnotify.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class WorkerClientTest {

    @Test
    void normalizeWorkerUrlAppendsSendPathWhenMissing() {
        assertEquals("https://demo.workers.dev/send", WorkerClient.normalizeWorkerUrl("https://demo.workers.dev"));
        assertEquals("https://demo.workers.dev/send", WorkerClient.normalizeWorkerUrl("https://demo.workers.dev/"));
        assertEquals("https://demo.workers.dev/send", WorkerClient.normalizeWorkerUrl("https://demo.workers.dev/send"));
    }

    @Test
    void sendEmailHandlesSuccessAndFailureResponses() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/send", exchange -> {
            byte[] bodyBytes = exchange.getRequestBody().readAllBytes();
            String body = new String(bodyBytes, StandardCharsets.UTF_8);
            byte[] response;
            int status;
            if (body.contains("fail@example.com")) {
                status = 502;
                response = "{\"error\":\"Resend error\"}".getBytes(StandardCharsets.UTF_8);
            } else {
                status = 200;
                response = "{\"id\":\"re_ok_42\"}".getBytes(StandardCharsets.UTF_8);
            }
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, response.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(response);
            }
        });
        server.start();

        try {
            String url = "http://localhost:" + server.getAddress().getPort();
            WorkerClient client = new WorkerClient(url, 3000);

            WorkerClient.WorkerResult ok = client.sendEmail("ok@example.com", "Asunto", "<p>Hola</p>");
            assertTrue(ok.success());
            assertEquals("re_ok_42", ok.messageId());

            WorkerClient.WorkerResult failed = client.sendEmail("fail@example.com", "Asunto", "<p>Hola</p>");
            assertFalse(failed.success());
            assertEquals("Resend error", failed.errorMessage());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void sendEmailReturnsFriendlyMessageWhenUnreachable() {
        WorkerClient client = new WorkerClient("http://127.0.0.1:1/send", 500);
        WorkerClient.WorkerResult result = client.sendEmail("ok@example.com", "Asunto", "<p>Hola</p>");

        assertFalse(result.success());
        assertEquals("El servicio de correo no está disponible temporalmente", result.errorMessage());
    }
}
