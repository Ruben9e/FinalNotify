# FinalNotify — Sistema de Notificaciones de Fin de Trimestre (v2.0)

Aplicación full-stack ligera bajo metodología **SDD (Spec-Driven Development)** para el envío de notificaciones de fin de trimestre por correo electrónico **sin registro ni inicio de sesión**.

> Para los pasos detallados de despliegue después de completar el código (Cloudflare terminal + Railway para Backend/BD y Frontend + Vercel opcional), consulta **[README-DEPLOY.md](./README-DEPLOY.md)**.

---

## 1. Arquitectura y Flujo de Datos

```text
Frontend (HTML/CSS/JS + server.js)
   │  HTTPS (sin autenticación, límite de 30s por sesión)
   │  POST /api/notifications { "to": "destinatario@xx.com", "content": "..." }
   ▼
Backend (Spring Boot 4.2 / Java 17+)
   │  1. Valida correo obligatorio y formato válido
   │  2. Registra en BD con estado PENDING
   │  3. Envía petición POST síncrona a WORKER_URL
   ▼
Cloudflare Worker (TypeScript + SendGrid API) ──► API de SendGrid ──► Destinatario
   │
   └── Responde { "id": "..." } o { "error": "..." }
       → Backend actualiza la notificación a SENT o FAILED (+ error_message)
       → Backend responde 202 Accepted con el estado final
```

---

## 2. Estructura del Repositorio

```text
.
├── spec.md                   # Especificación original del proyecto
├── README.md                 # Documentación técnica general (este archivo)
├── README-DEPLOY.md          # Guía paso a paso de despliegue (Cloudflare + Railway + Vercel)
├── specs/
│   ├── spec.md               # Copia oficial SDD de la especificación
│   ├── plan.md               # Solución técnica, DDL, contratos y variables
│   └── tasks.md              # Desglose de tareas T1-T9 trazables a AC-001..AC-005
├── backend/                  # API REST en Spring Boot + JPA + PostgreSQL/H2
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/finalnotify/backend/
│       │   ├── config/CorsConfig.java
│       │   ├── controller/{HealthController,NotificationController}.java
│       │   ├── dto/{CreateNotificationRequest,NotificationResponse,ErrorResponse}.java
│       │   ├── exception/{GlobalExceptionHandler,InvalidNotificationException}.java
│       │   ├── model/{Notification,NotificationStatus}.java
│       │   ├── repository/NotificationRepository.java
│       │   └── service/{NotificationService,WorkerClient}.java
│       └── resources/
│           ├── application.yml       # Perfil local (H2 en modo PostgreSQL)
│           ├── application-prod.yml  # Perfil producción (PostgreSQL Railway)
│           └── schema.sql            # DDL oficial de la base de datos
├── worker/                   # Cloudflare Worker en TypeScript con API de SendGrid
│   ├── package.json
│   ├── tsconfig.json
│   ├── wrangler.toml
│   ├── .dev.vars.example
│   ├── src/index.ts
│   └── test/index.test.ts
└── frontend/                 # Interfaz web ligera + servidor Node para Railway
    ├── Dockerfile
    ├── package.json
    ├── server.js             # Sirve estáticos e inyecta BACKEND_URL en /config.js
    ├── vercel.json
    ├── config.js
    ├── index.html
    ├── styles.css
    ├── app.js
    └── test/frontend.test.js
```

---

## 3. Especificación de la Base de Datos

El esquema SQL se encuentra en [`backend/src/main/resources/schema.sql`](./backend/src/main/resources/schema.sql) y se aplica automáticamente al iniciar el backend (`spring.sql.init.mode=always`).

### DDL (`notification`)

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

### Descripción de Columnas

| Columna | Tipo | Restricción | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | `PRIMARY KEY` | Identificador autoincremental de la notificación |
| `recipient_email` | `VARCHAR(255)` | `NOT NULL` | Correo electrónico del destinatario |
| `content` | `TEXT` | `NOT NULL` | Contenido del mensaje enviado |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'PENDING'` | Estado: `PENDING`, `SENT` o `FAILED` |
| `error_message` | `TEXT` | Nullable | Motivo del fallo si `status = 'FAILED'` |
| `created_at` | `TIMESTAMP` | `NOT NULL DEFAULT NOW()` | Fecha y hora de creación (UTC) |

### Modos de Base de Datos

- **Desarrollo local (perfil por defecto):** H2 en archivo (`./data/finalnotify`) configurado con `MODE=PostgreSQL` y consola H2 habilitada en `/h2-console`.
- **Producción en Railway (`SPRING_PROFILES_ACTIVE=prod`):** PostgreSQL de Railway mediante las variables automáticas `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` (o `JDBC_DATABASE_URL` si se especifica explícitamente).

---

## 4. Contratos de API

### Backend (`Spring Boot`)

| Método | Ruta | Descripción | Respuesta |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Comprobación de salud | `200 OK` `{"status":"ok"}` |
| `POST` | `/api/notifications` | Crea y dispara notificación | `202 Accepted` con objeto `NotificationResponse` |
| `GET` | `/api/notifications` | Lista ordenada por `created_at DESC` (soporta `?status=SENT\|FAILED\|PENDING`) | `200 OK` con array JSON |
| `DELETE` | `/api/notifications` | Borra todo el historial de notificaciones | `204 No Content` |

#### Ejemplo `POST /api/notifications`
```json
{
  "to": "estudiante@ejemplo.com",
  "content": "Tus calificaciones del trimestre ya están disponibles."
}
```

#### Validaciones y Casos Límite

| Caso | Código HTTP | Respuesta JSON |
| :--- | :---: | :--- |
| Correo vacío | `400` | `{"error":"El correo electrónico del destinatario es obligatorio"}` |
| Formato de correo inválido | `400` | `{"error":"Formato de correo incorrecto"}` |
| Contenido vacío | `400` | `{"error":"El contenido del mensaje es obligatorio"}` |
| Fallo en Worker / SendGrid | `202` | Objeto con `status: "FAILED"` y `errorMessage` |
| Base de datos inaccesible | `503` | `{"error":"Servicio temporalmente no disponible"}` |

### Cloudflare Worker

| Método | Ruta | Descripción | Respuesta |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Comprobación de salud del Worker | `200 OK` `{"status":"ok"}` |
| `POST` | `/send` | Envía el correo usando la API v3 de SendGrid | `200 {"id":"..."}` / `4xx-5xx {"error":"..."}` |

---

## 5. Variables de Entorno

| Servicio | Variable | Valor por defecto / Ejemplo |
| :--- | :--- | :--- |
| **Worker** | `SENDGRID_API_KEY` | Secreto de SendGrid (`npx wrangler secret put SENDGRID_API_KEY`) |
| **Worker** | `SENDGRID_FROM` | `FinalNotify <ruben9e@hotmail.com>` |
| **Backend** | `PORT` | `8080` (asignado automáticamente en Railway) |
| **Backend** | `SPRING_PROFILES_ACTIVE` | `prod` en Railway (`default` en local) |
| **Backend** | `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Inyectadas automáticamente por PostgreSQL en Railway |
| **Backend** | `WORKER_URL` | `https://<tu-worker>.workers.dev/send` |
| **Backend** | `WORKER_TIMEOUT_MS` | `10000` |
| **Backend** | `CORS_ALLOWED_ORIGINS` | `*` (o la URL pública de tu frontend) |
| **Frontend** | `PORT` | `3000` (asignado automáticamente en Railway) |
| **Frontend** | `BACKEND_URL` | `https://<tu-backend>.up.railway.app` |

---

## 6. Ejecución y Pruebas Locales

### 1. Cloudflare Worker (`worker/`)
```bash
cd worker
npm install
npm run typecheck
npm test
# Para ejecutar en local con Wrangler (crea .dev.vars a partir de .dev.vars.example):
npx wrangler dev
```

### 2. Backend (`backend/`)
```bash
cd backend
.\mvnw.cmd test        # En Windows
# ./mvnw test          # En Linux/macOS
.\mvnw.cmd spring-boot:run
```
Endpoints locales:
- Salud: `http://localhost:8080/health`
- API: `http://localhost:8080/api/notifications`
- Consola H2: `http://localhost:8080/h2-console`

### 3. Frontend (`frontend/`)
```bash
cd frontend
npm test
npm start
```
Abre `http://localhost:3000` en tu navegador.
