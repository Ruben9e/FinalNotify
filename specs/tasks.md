# Lista de Tareas (SDD) — FinalNotify

Trazabilidad completa respecto a los Criterios de Aceptación (`AC-001` a `AC-005`) definidos en [spec.md](./spec.md).

## Estado de Tareas

### T1: Inicialización del proyecto y estructura del repositorio (A)
- [x] Inicializar los directorios: `backend/`, `frontend/`, `worker/`, `specs/`
- [x] Colocar el documento de especificación en `specs/spec.md`
- [x] Configurar `.gitignore`
- **AC correspondientes:** `AC-005`

### T2: Esqueleto del backend + base de datos (A)
- [ ] Proyecto Spring Boot 3.5.x (Web, Data JPA, Validation, H2, PostgreSQL) en `backend/`
- [ ] Configurar `application.yml` (perfil local H2 + perfil producción PostgreSQL/Railway)
- [ ] Definir esquema SQL (`schema.sql`) y entidad `Notification` (`id`, `recipientEmail`, `content`, `status`, `errorMessage`, `createdAt`)
- **AC correspondientes:** `AC-001`, `AC-003`

### T3: API de notificaciones + llamada al Worker (A)
- [ ] Implementar `GET /health` → `{"status":"ok"}`
- [ ] Implementar `POST /api/notifications`: validar `to` y `content`, guardar `PENDING`, llamar a `WORKER_URL`, actualizar a `SENT`/`FAILED`, responder `202 Accepted`
- [ ] Implementar `GET /api/notifications`: orden descendente por fecha
- [ ] Manejar errores `400` (correo vacío o inválido) y `503` (fallo de BD)
- [ ] Pruebas unitarias e integración (`MockMvc`)
- **AC correspondientes:** `AC-001`, `AC-002`, `AC-003`

### T4: Cloudflare Worker + Resend (B)
- [ ] Proyecto TypeScript en `worker/` con `wrangler.toml` y SDK `resend`
- [ ] Implementar `POST /send` y `GET /health`
- [ ] Configurar manejo de errores y CORS
- [ ] Pruebas unitarias con Node/Vitest o test runner nativo
- **AC correspondientes:** `AC-001`, `AC-004`

### T5: Páginas del frontend (B)
- [ ] Página principal con formulario (`to`, `content`, botón enviar)
- [ ] Validación en cliente (`El correo electrónico del destinatario es obligatorio`, `Formato de correo incorrecto`)
- [ ] Límite de frecuencia de 30 segundos por sesión (`NFR-004`)
- [ ] Mensajes de estado (`Notificación enviada` / `Error al enviar` + motivo)
- [ ] Lista de notificaciones recientes ordenadas por fecha descendente (`AC-003`)
- [ ] Wrapper ligero `server.js` para inyectar `BACKEND_URL` en Railway + `vercel.json` para Vercel
- **AC correspondientes:** `AC-001`, `AC-002`, `AC-003`

### T6: Despliegue del backend en Railway (A)
- [ ] Documentar comandos CLI (`railway login`, `railway init`, `railway add -d postgres`, `railway variables set`, `railway up`) en `README-DEPLOY.md`
- **AC correspondientes:** `AC-004` (requiere credenciales del usuario en entorno real)

### T7: Despliegue del frontend en Vercel / Railway (B)
- [ ] Documentar despliegue en Railway y Vercel en `README-DEPLOY.md`
- **AC correspondientes:** `AC-004` (requiere credenciales del usuario en entorno real)

### T8: Integración extremo a extremo (A + B)
- [ ] Validar pruebas locales automatizadas (backend + worker + frontend)
- [ ] Documentar checklist de verificación E2E en línea
- **AC correspondientes:** `AC-001`, `AC-002`, `AC-004`

### T9: Preparación de la presentación y cierre de documentación (A + B)
- [ ] Completar `README.md` principal con arquitectura, BD, endpoints y pruebas
- [ ] Completar `README-DEPLOY.md` con guía paso a paso para Railway y terminal de Cloudflare
- [ ] Actualizar `specs/plan.md` y `specs/tasks.md`
- **AC correspondientes:** `AC-005`
