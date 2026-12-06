# Lista de Tareas (SDD) — FinalNotify

Trazabilidad completa respecto a los Criterios de Aceptación (`AC-001` a `AC-005`) definidos en [spec.md](./spec.md).

## Estado de Tareas

### T1: Inicialización del proyecto y estructura del repositorio (A)
- [x] Inicializar los directorios: `backend/`, `frontend/`, `worker/`, `specs/`
- [x] Colocar el documento de especificación en `specs/spec.md`
- [x] Configurar `.gitignore`
- **AC correspondientes:** `AC-005`

### T2: Esqueleto del backend + base de datos (A)
- [x] Proyecto Spring Boot (Web, Data JPA, Validation, H2, PostgreSQL) en `backend/`
- [x] Configurar `application.yml` (perfil local H2 + perfil producción PostgreSQL/Railway)
- [x] Definir esquema SQL (`schema.sql`) y entidad `Notification` (`id`, `recipientEmail`, `content`, `status`, `errorMessage`, `createdAt`)
- **AC correspondientes:** `AC-001`, `AC-003`

### T3: API de notificaciones + llamada al Worker (A)
- [x] Implementar `GET /health` → `{"status":"ok"}`
- [x] Implementar `POST /api/notifications`: validar `to` y `content`, guardar `PENDING`, llamar a `WORKER_URL`, actualizar a `SENT`/`FAILED`, responder `202 Accepted`
- [x] Implementar `GET /api/notifications`: orden descendente por fecha
- [x] Manejar errores `400` (correo vacío o inválido) y `503` (fallo de BD)
- [x] Pruebas unitarias e integración (`MockMvc`)
- **AC correspondientes:** `AC-001`, `AC-002`, `AC-003`

### T4: Cloudflare Worker + SendGrid (B)
- [x] Proyecto TypeScript en `worker/` con `wrangler.toml` y API v3 de SendGrid (`SENDGRID_FROM` estático `FinalNotify <ruben9e@hotmail.com>`)
- [x] Implementar `POST /send` y `GET /health`
- [x] Configurar manejo de errores y CORS
- [x] Pruebas unitarias con `node --test` y `tsc --noEmit`
- **AC correspondientes:** `AC-001`, `AC-004`

### T5: Páginas del frontend (B)
- [x] Página principal con formulario (`to`, `content`, botón enviar)
- [x] Validación en cliente (`El correo electrónico del destinatario es obligatorio`, `Formato de correo incorrecto`)
- [x] Límite de frecuencia de 30 segundos por sesión (`NFR-004`)
- [x] Mensajes de estado (`Notificación enviada` / `Error al enviar` + motivo)
- [x] Lista de notificaciones recientes ordenadas por fecha descendente (`AC-003`)
- [x] Wrapper ligero `server.js` para inyectar `BACKEND_URL` en Railway + `vercel.json` para Vercel
- **AC correspondientes:** `AC-001`, `AC-002`, `AC-003`

### T6: Despliegue del backend en Railway (A)
- [ ] Documentar comandos CLI (`railway login`, `railway init`, `railway add -d postgres`, `railway variables set`, `railway up`) en `README-DEPLOY.md`
- **AC correspondientes:** `AC-004` (requiere credenciales del usuario en entorno real)

### T7: Despliegue del frontend en Vercel / Railway (B)
- [ ] Documentar despliegue en Railway y Vercel en `README-DEPLOY.md`
- **AC correspondientes:** `AC-004` (requiere credenciales del usuario en entorno real)

### T8: Integración extremo a extremo (A + B)
- [x] Validar pruebas locales automatizadas (backend + worker + frontend)
- [x] Documentar checklist de verificación E2E en línea en `README-DEPLOY.md`
- **AC correspondientes:** `AC-001`, `AC-002`, `AC-004`

### T9: Preparación de la presentación y cierre de documentación (A + B)
- [x] Completar `README.md` principal con arquitectura, BD, endpoints y pruebas
- [x] Completar `README-DEPLOY.md` con guía paso a paso para Railway y terminal de Cloudflare
- [x] Actualizar `specs/plan.md` y `specs/tasks.md`
- **AC correspondientes:** `AC-005`
