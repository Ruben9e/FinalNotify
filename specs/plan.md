# Plan Técnico (SDD) — Sistema de Notificaciones de Fin de Trimestre (`FinalNotify`)

**Versión:** 2.0 (sin inicio de sesión)  
**Estado:** Aprobado  
**Relación con especificación:** [spec.md](./spec.md)

---

## 1. Arquitectura General

```text
Frontend (Vercel o Railway / HTML+CSS+JS + Node static wrapper)
   │  HTTPS (sin autenticación)
   │  POST /api/notifications { "to": "destinatario@xx.com", "content": "..." }
   ▼
Backend (Railway / Spring Boot 3.x + Java 17)
   │  1. Valida formato de correo y contenido obligatorio
   │  2. Inserta notificación en PostgreSQL/H2 con estado PENDING
   │  3. Envía petición síncrona POST al Cloudflare Worker
   ▼
Cloudflare Worker (TypeScript + SendGrid API) ──► API de SendGrid ──► Destinatario
   │
   └── Devuelve 200 { "id": "..." } o 4xx/5xx { "error": "..." }
       → Backend actualiza estado a SENT o FAILED (+ error_message)
       → Backend responde 202 Accepted con el estado final
```

---

## 2. Stack Tecnológico

| Capa | Tecnología | Destino de despliegue | CLI |
| :--- | :--- | :--- | :--- |
| **Backend** | Spring Boot 3.5.x (Java 17), Spring Web, Spring Data JPA, Validation | Railway | `railway up` |
| **Base de datos** | PostgreSQL (Railway Plugin) / H2 en modo PostgreSQL (desarrollo local) | Railway | `railway add -d postgres` |
| **Serverless** | Cloudflare Worker (TypeScript) + SendGrid API v3 | Cloudflare | `npx wrangler deploy` |
| **Frontend** | HTML5 / CSS3 / JavaScript Vanilla + wrapper ligero Node (`server.js`) | Vercel o Railway | `vercel deploy --prod` / `railway up` |

---

## 3. Modelo de Datos (DDL PostgreSQL)

Archivo de esquema: `backend/src/main/resources/schema.sql`

```sql
CREATE TABLE IF NOT EXISTS notification (
  id BIGSERIAL PRIMARY KEY,
  recipient_email VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  error_message TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_created_at
  ON notification (created_at DESC);
```

### Entidad JPA (`Notification`)
- `id`: `Long` (`@GeneratedValue(strategy = GenerationType.IDENTITY)`)
- `recipientEmail`: `String` (columna `recipient_email`, `nullable = false`, max 255)
- `content`: `String` (columna `content`, `TEXT`, `nullable = false`)
- `status`: `NotificationStatus` (`PENDING`, `SENT`, `FAILED`, columna `status`, `nullable = false`)
- `errorMessage`: `String` (columna `error_message`, `TEXT`)
- `createdAt`: `LocalDateTime` / `Instant` (columna `created_at`, `nullable = false`)

---

## 4. Contrato de la API

### 4.1 Backend (`Spring Boot`)

#### `GET /health`
- **Auth:** Ninguna
- **Respuesta `200 OK`:**
  ```json
  { "status": "ok" }
  ```

#### `POST /api/notifications`
- **Auth:** Ninguna
- **Request Body:**
  ```json
  {
    "to": "destinatario@ejemplo.com",
    "content": "Tu calificación final del trimestre ya está disponible."
  }
  ```
- **Validaciones:**
  - `to` vacío o nulo → `400 Bad Request`:
    ```json
    { "error": "El correo electrónico del destinatario es obligatorio" }
    ```
  - `to` con formato inválido → `400 Bad Request` (sin llamar al Worker):
    ```json
    { "error": "Formato de correo incorrecto" }
    ```
  - `content` vacío o nulo → `400 Bad Request`:
    ```json
    { "error": "El contenido del mensaje es obligatorio" }
    ```
  - Fallo de conexión a base de datos → `503 Service Unavailable`:
    ```json
    { "error": "Servicio temporalmente no disponible" }
    ```
- **Respuesta `202 Accepted`:**
  ```json
  {
    "id": 1,
    "to": "destinatario@ejemplo.com",
    "recipientEmail": "destinatario@ejemplo.com",
    "content": "Tu calificación final del trimestre ya está disponible.",
    "status": "SENT",
    "errorMessage": null,
    "createdAt": "2026-11-30T19:00:00Z"
  }
  ```
  Si el Worker falla o no responde, igualmente se persiste `status: "FAILED"` con `errorMessage` descriptivo y se responde `202 Accepted` con el registro actualizado para que la interfaz muestre `"Error al enviar"` y el motivo.

#### `GET /api/notifications`
- **Auth:** Ninguna
- **Respuesta `200 OK`:** Lista de notificaciones ordenadas por `created_at DESC, id DESC`:
  ```json
  [
    {
      "id": 1,
      "to": "destinatario@ejemplo.com",
      "recipientEmail": "destinatario@ejemplo.com",
      "content": "Tu calificación final del trimestre ya está disponible.",
      "status": "SENT",
      "errorMessage": null,
      "createdAt": "2026-11-30T19:00:00Z"
    }
  ]
  ```

---

### 4.2 Cloudflare Worker (`/send`)

#### `POST /send`
- **Request Body:**
  ```json
  {
    "to": "destinatario@ejemplo.com",
    "subject": "Notificación de Fin de Trimestre",
    "html": "<p>Contenido del mensaje</p>"
  }
  ```
- **Respuesta éxito `200 OK`:**
  ```json
  { "id": "re_xxxxxxxxx" }
  ```
- **Respuesta error `400` / `500` / `502`:**
  ```json
  { "error": "Descripción del error de SendGrid o validación" }
  ```

#### `GET /health`
- **Respuesta `200 OK`:**
  ```json
  { "status": "ok" }
  ```

---

## 5. Variables de Entorno

| Componente | Variable | Descripción |
| :--- | :--- | :--- |
| **Worker** | `SENDGRID_API_KEY` | Secreto de API Key de SendGrid (`wrangler secret put SENDGRID_API_KEY`) |
| **Worker** | `SENDGRID_FROM` | Remitente estático verificado (`FinalNotify <ruben9e@hotmail.com>`) |
| **Backend** | `DATABASE_URL` | JDBC o URI PostgreSQL de Railway (`jdbc:postgresql://...` o `DATABASE_URL` nativa) |
| **Backend** | `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Variables estándar inyectadas por Railway PostgreSQL |
| **Backend** | `WORKER_URL` | URL pública del Worker (`https://<worker>.workers.dev`) |
| **Backend** | `CORS_ALLOWED_ORIGINS` | Orígenes permitidos (por defecto `*`) |
| **Frontend** | `BACKEND_URL` | URL pública del backend en Railway |

---

## 6. Comandos de Despliegue por CLI

1. **Cloudflare Worker (`worker/`):**
   ```bash
   npm install
   npx wrangler login
   npx wrangler secret put SENDGRID_API_KEY
   npx wrangler deploy
   ```
2. **Backend (`backend/`):**
   ```bash
   railway login
   railway init
   railway add -d postgres
   railway variables set WORKER_URL="https://<tu-worker>.workers.dev/send"
   railway up
   ```
3. **Frontend (`frontend/`):**
   - En Vercel:
     ```bash
     vercel login
     vercel deploy --prod
     ```
   - O en Railway (ver [README-DEPLOY.md](../README-DEPLOY.md)):
     ```bash
     railway up
     ```
