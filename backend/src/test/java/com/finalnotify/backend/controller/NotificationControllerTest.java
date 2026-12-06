package com.finalnotify.backend.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.finalnotify.backend.repository.NotificationRepository;
import com.finalnotify.backend.service.WorkerClient;
import com.finalnotify.backend.service.WorkerClient.WorkerResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest
class NotificationControllerTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private NotificationRepository notificationRepository;

    @MockitoBean
    private WorkerClient workerClient;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
        notificationRepository.deleteAll();
    }

    @Test
    void healthEndpointReturnsOk() throws Exception {
        mockMvc.perform(get("/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ok")));
    }

    @Test
    void createNotificationSuccessMarksAsSentAndPersists() throws Exception {
        when(workerClient.sendEmail(anyString(), anyString(), anyString()))
                .thenReturn(WorkerResult.success("re_123"));

        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"student@example.com","content":"Notas del trimestre disponibles"}
                                """))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.to", is("student@example.com")))
                .andExpect(jsonPath("$.status", is("SENT")))
                .andExpect(jsonPath("$.content", is("Notas del trimestre disponibles")));

        mockMvc.perform(get("/api/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].status", is("SENT")))
                .andExpect(jsonPath("$[0].recipientEmail", is("student@example.com")));
    }

    @Test
    void createNotificationWorkerFailureMarksAsFailedWithReason() throws Exception {
        when(workerClient.sendEmail(anyString(), anyString(), anyString()))
                .thenReturn(WorkerResult.failure("El servicio de correo no está disponible temporalmente"));

        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"student@example.com","content":"Aviso importante"}
                                """))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.status", is("FAILED")))
                .andExpect(jsonPath("$.errorMessage", is("El servicio de correo no está disponible temporalmente")));
    }

    @Test
    void createNotificationEmptyEmailReturns400AndSkipsWorker() throws Exception {
        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"","content":"Mensaje"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", is("El correo electrónico del destinatario es obligatorio")));

        verifyNoInteractions(workerClient);
    }

    @Test
    void createNotificationInvalidEmailReturns400AndSkipsWorker() throws Exception {
        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"abc","content":"Mensaje"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", is("Formato de correo incorrecto")));

        verifyNoInteractions(workerClient);
    }

    @Test
    void createNotificationEmptyContentReturns400AndSkipsWorker() throws Exception {
        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"valid@example.com","content":"   "}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", is("El contenido del mensaje es obligatorio")));

        verifyNoInteractions(workerClient);
    }

    @Test
    void listNotificationsOrdersDescendingByNewest() throws Exception {
        when(workerClient.sendEmail(anyString(), anyString(), anyString()))
                .thenReturn(WorkerResult.success("re_1"));

        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"first@example.com","content":"Primero"}
                                """))
                .andExpect(status().isAccepted());

        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"second@example.com","content":"Segundo"}
                                """))
                .andExpect(status().isAccepted());

        mockMvc.perform(get("/api/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].recipientEmail", is("second@example.com")))
                .andExpect(jsonPath("$[1].recipientEmail", is("first@example.com")));
    }

    @Test
    void listNotificationsFiltersBySentAndFailedStatus() throws Exception {
        when(workerClient.sendEmail(anyString(), anyString(), anyString()))
                .thenReturn(WorkerResult.success("sg_1"))
                .thenReturn(WorkerResult.failure("SendGrid error"));

        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"ok@example.com","content":"Exitoso"}
                                """))
                .andExpect(status().isAccepted());

        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"fail@example.com","content":"Fallido"}
                                """))
                .andExpect(status().isAccepted());

        mockMvc.perform(get("/api/notifications").param("status", "SENT"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].recipientEmail", is("ok@example.com")))
                .andExpect(jsonPath("$[0].status", is("SENT")));

        mockMvc.perform(get("/api/notifications").param("status", "FAILED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].recipientEmail", is("fail@example.com")))
                .andExpect(jsonPath("$[0].status", is("FAILED")));
    }

    @Test
    void deleteNotificationsClearsHistory() throws Exception {
        when(workerClient.sendEmail(anyString(), anyString(), anyString()))
                .thenReturn(WorkerResult.success("sg_1"));

        mockMvc.perform(post("/api/notifications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"to":"student@example.com","content":"Aviso"}
                                """))
                .andExpect(status().isAccepted());

        mockMvc.perform(delete("/api/notifications"))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/notifications"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }
}
