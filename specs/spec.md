Documento de especificación del proyecto: Sistema de Notificaciones de Fin de Trimestre (versión sin inicio de sesión)

0. Metadatos
Campo	Valor
Nombre del proyecto	Sistema de Notificaciones de Fin de Trimestre (FinalNotify)

Versión	2.0 (se eliminó el inicio de sesión; el flujo se simplifica a "solo ingresar el correo para enviar")
Estado	Aprobado
Equipo	Pareja de dos (Desarrollador A / Desarrollador B)
Fecha límite	7 de diciembre (lunes), presentación en un único día

Requisito de despliegue	Backend, frontend y Serverless desplegados completamente por CLI y accesibles en línea

Metodología	SDD (Spec-Driven Development)
Cambio central en esta versión: se elimina por completo el registro y el inicio de sesión. El usuario solo necesita ingresar el correo electrónico del destinatario y el contenido del mensaje en la interfaz para enviar la notificación. El sistema no gestiona cuentas de usuario, no emite tokens y no valida sesiones.

1. Resumen (Summary)
Sistema de Notificaciones de Fin de Trimestre es una aplicación full-stack ligera: el usuario abre la página web, ingresa el correo electrónico del destinatario y el contenido del mensaje, hace clic en enviar, el backend registra la notificación y, mediante una función Serverless de Cloudflare, envía el correo de notificación a la dirección indicada. El sistema debe estar completamente desplegado en la nube (backend en Railway, frontend en Vercel, Serverless en Cloudflare Workers) y presentarse el día de la exposición en estado operativo en línea.

2. Historias de usuario (User Stories)
US-001: Enviar notificación ingresando el correo
Como visitante, quiero ingresar el correo electrónico del destinatario y el contenido del mensaje en la página y hacer clic en enviar, para que el sistema envíe el correo de notificación a esa dirección.

US-002: Ver el resultado del envío
Como visitante, tras enviar quiero ver si la notificación se envió correctamente (éxito/fallo y motivo), para saber si el correo llegó.

US-003: Ver el historial de notificaciones
Como visitante, quiero ver la lista de notificaciones enviadas recientemente (correo destinatario, resumen del contenido, estado, fecha), para confirmar el historial de envíos.

US-004: Verificación del despliegue
Como desarrollador, quiero que todos los componentes (backend/frontend/Serverless) desplegados por CLI sean accesibles desde Internet y permitan recorrer el flujo completo, para poder demostrarlo directamente el día de la presentación.

3. Criterios de aceptación (Acceptance Criteria)
Cada criterio debe ser observable y testeable. A continuación se define qué significa "terminado".

AC-001 Envío de notificación (solo correo + contenido)
□ El usuario ingresa el correo electrónico del destinatario y el contenido del mensaje en la página principal, hace clic en enviar, el backend devuelve 202 Accepted y registra la notificación con estado PENDING.
□ El backend llama al endpoint HTTP del Cloudflare Worker, y el Worker envía el correo usando el SDK de Resend.
□ Si el envío tiene éxito, el estado de la notificación se actualiza a SENT; si falla, se actualiza a FAILED y se registra el motivo del error.
□ Si el correo electrónico del destinatario tiene formato inválido, el backend lo rechaza directamente y devuelve un mensaje de error (sin llamar al Worker).
□ Si el campo de correo está vacío, el frontend y el backend deben rechazar el envío y mostrar "El correo electrónico del destinatario es obligatorio".
AC-002 Retroalimentación del resultado del envío
□ Tras un envío exitoso, la página muestra "Notificación enviada" y el estado es SENT.
□ Tras un envío fallido, la página muestra "Error al enviar" y el motivo (por ejemplo, "El servicio de correo no está disponible temporalmente").
AC-003 Lista de notificaciones
□ La página muestra la lista de notificaciones enviadas recientemente, ordenada por fecha descendente.
□ Cada registro muestra: correo electrónico del destinatario, resumen del contenido, estado (PENDING/SENT/FAILED) y fecha de creación.
AC-004 Despliegue (por CLI)
□ El backend se despliega con railway up, obtiene una URL pública y el endpoint /health devuelve 200 OK.
□ El frontend se despliega con vercel deploy --prod, obtiene una URL pública y la página es accesible.
□ El Cloudflare Worker se despliega con npx wrangler deploy y el endpoint puede ser invocado por el backend.
□ La URL del backend configurada en el frontend apunta a la dirección pública de Railway y el flujo extremo a extremo funciona.
AC-005 Conservación del proceso SDD
□ En el repositorio existen este documento (spec.md), la solución técnica (plan.md) y la lista de tareas (tasks.md).
□ Las tareas de tasks.md tienen correspondencia trazable con los números de AC.
4. Requisitos funcionales (Functional Requirements)
N.º	Requisito	Descripción
FR-001	Crear notificación	Recibir el correo electrónico del destinatario y el contenido, validar el formato del correo, escribir en la base de datos (estado PENDING)
FR-002	Disparar el correo	El backend llama de forma asíncrona al endpoint del Cloudflare Worker, pasando el correo del destinatario + el contenido
FR-003	Actualizar estado de la notificación	Tras la respuesta del Worker, actualizar a SENT/FAILED
FR-004	Consultar lista de notificaciones	Devolver las notificaciones recientes, en orden descendente
FR-005	Comprobación de salud	GET /health devuelve {"status":"ok"}
Nota: esta versión no incluye registro de usuario, inicio de sesión, emisión de JWT ni validación de sesión. Todos los endpoints son públicos.

5. Requisitos no funcionales
N.º	Requisito	Umbral
NFR-001	Tiempo de respuesta de la API del backend	P95 < 500 ms (sin contar el tiempo de envío del correo)
NFR-002	Cifrado de comunicaciones	Todos los endpoints públicos usan HTTPS
NFR-003	Gestión de secretos	La API Key de Resend y la contraseña de la base de datos se guardan en variables de entorno de la plataforma de despliegue, nunca en el código ni en repositorios públicos
NFR-004	Límite de frecuencia (simplificado)	El frontend limita a un envío cada 30 segundos por sesión de navegador, para evitar envíos accidentales repetidos
6. Casos límite (Edge Cases)
Escenario	Entrada	Comportamiento esperado
Campo de correo vacío	Sin correo	El frontend y el backend rechazan el envío, mensaje "El correo electrónico del destinatario es obligatorio"
Correo con formato inválido	abc	Devuelve 400, mensaje "Formato de correo incorrecto"
Worker con timeout o inaccesible	Fallo de red	Notificación marcada como FAILED, se registra el motivo y el usuario puede verlo
Envío repetido de la misma notificación	Mismo correo + contenido	El frontend limita a un envío cada 30 segundos; el backend no impone idempotencia (simplificación conocida)
Fallo de conexión a la base de datos	Railway reiniciándose	La API devuelve 503, el frontend muestra "Servicio temporalmente no disponible"
7. Resumen de la solución técnica (salida de la fase Plan)
El plan.md completo debe incluir el DDL del modelo de datos, el contrato de la API y la lista de comandos de despliegue. A continuación se recogen las decisiones centrales.

7.1 Stack tecnológico
Capa	Tecnología	Destino de despliegue	Comando CLI
Backend	Spring Boot 3.x (Java 17) + Spring Web + Spring Data JPA + H2/PostgreSQL	Railway	railway up
Frontend	HTML/CSS/JS estático (o Vite + cualquier framework ligero)	Vercel	vercel deploy --prod
Serverless	Cloudflare Worker (TypeScript) + SDK de Resend	Cloudflare	npx wrangler deploy
Base de datos	Plugin PostgreSQL de Railway (o modo archivo H2 como simplificación)	Railway	Crear desde la consola/CLI de Railway
7.2 Arquitectura y flujo de datos
text
Frontend (Vercel)
   │  HTTPS (sin autenticación)
   │  { to: "destinatario@xx.com", content: "..." }
   ▼
Backend (Railway / Spring Boot)
   │  1. Valida el formato del correo del destinatario
   │  2. Escribe el registro de notificación (PENDING)
   │  3. POST a la URL del Worker
   ▼
Cloudflare Worker ──► API de Resend ──► Correo del destinatario
   │
   └── Devuelve resultado → el backend actualiza el estado (SENT/FAILED)
7.3 Contrato de las interfaces clave
Método	Ruta	Descripción	Autenticación
POST	/api/notifications	Crear notificación (cuerpo: { "to": "...", "content": "..." }) y disparar el correo	No
GET	/api/notifications	Lista de notificaciones recientes	No
GET	/health	Comprobación de salud	No
Ya no existen /api/auth/register ni /api/auth/login.

7.4 Contrato del endpoint del Worker
POST https://<worker-name>.workers.dev/send
Cuerpo de la petición: { "to": "xxx@xx.com", "subject": "...", "html": "..." }
Éxito: 200 { "id": "..." }; fallo: 4xx/5xx { "error": "..." }

7.5 Modelo de datos simplificado
sql
CREATE TABLE notification (
  id BIGSERIAL PRIMARY KEY,
  recipient_email VARCHAR(255) NOT NULL,  -- correo electrónico del destinatario (campo central)
  content TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',  -- PENDING / SENT / FAILED
  error_message TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
Se elimina la tabla User y el campo userId.

8. Desglose de tareas (salida de la fase Tasks)
Cada tarea indica los números de AC correspondientes y el rol responsable (A/B). La granularidad se mantiene en tareas completables y verificables en 1–4 horas.

T1: Inicialización del proyecto y estructura del repositorio (A)
□ Crear el repositorio de GitHub e inicializar los directorios: backend/, frontend/, worker/, specs/
□ Colocar este documento en specs/spec.md
□ AC correspondientes: AC-005
T2: Esqueleto del backend + base de datos (A)
□ Generar el proyecto con Spring Initializr (Web, JPA, H2/PostgreSQL, Validation)
□ Configurar application.yml, arrancable en local
□ Definir la entidad Notification (campos: recipientEmail, content, status, errorMessage, createdAt)
□ AC correspondientes: AC-001, AC-003
T3: API de notificaciones + llamada al Worker (A)
□ Implementar POST /api/notifications: validar el formato de recipientEmail, escribir PENDING, llamar al Worker
□ Implementar GET /api/notifications: orden descendente
□ Configurar la URL del Worker como variable de entorno
□ Verificar en local con curl: correo válido → PENDING → SENT; correo inválido → 400
□ AC correspondientes: AC-001, AC-002, AC-003
T4: Cloudflare Worker + Resend (B)
□ Crear el Worker con npm create cloudflare
□ Instalar el SDK de Resend e implementar el endpoint /send
□ Probar el envío en local con wrangler dev
□ Configurar el secreto con npx wrangler secret put RESEND_API_KEY
□ Desplegar con npx wrangler deploy
□ AC correspondientes: AC-001, AC-004
T5: Páginas del frontend (B)
□ Página principal: formulario con campo de correo electrónico del destinatario + campo de contenido + botón de enviar
□ Lista de notificaciones (correo destinatario, resumen del contenido, estado, fecha)
□ Mensajes de éxito/fallo tras el envío (AC-002)
□ Límite de 30 segundos entre envíos (NFR-004)
□ Integrar con la API del backend (se puede probar primero con el backend local)
□ AC correspondientes: AC-001, AC-002, AC-003
T6: Despliegue del backend en Railway (A)
□ Instalar Railway CLI, railway login
□ railway init para crear el proyecto
□ Añadir el plugin PostgreSQL (o configurar H2)
□ Configurar variables de entorno (WORKER_URL, conexión de base de datos)
□ Desplegar con railway up y obtener la URL pública
□ Verificar que /health devuelve 200
□ AC correspondientes: AC-004
T7: Despliegue del frontend en Vercel (B)
□ Instalar Vercel CLI, vercel login
□ Cambiar en la configuración del frontend la URL del backend por la dirección pública de Railway
□ Desplegar con vercel deploy --prod
□ Verificar el acceso público
□ AC correspondientes: AC-004
T8: Integración extremo a extremo (A + B)
□ Desde el frontend en Vercel: ingresar el correo del destinatario + contenido → enviar → comprobar que el correo llega → ver que la lista muestra estado SENT
□ Verificar escenarios de fallo (correo inválido, correo vacío, estado cuando el Worker no está disponible)
□ AC correspondientes: AC-001, AC-002, AC-004
T9: Preparación de la presentación y cierre de documentación (A + B)
□ Completar en el repositorio plan.md y tasks.md
□ Registrar todos los comandos de despliegue por CLI y las URL en línea
□ Preparar el guion de la demostración (envío normal + un caso límite)
□ AC correspondientes: AC-005
9. Propuesta de reparto entre los dos integrantes
Rol	Responsabilidad principal	Colaboración
Desarrollador A	Backend (Spring Boot), despliegue en Railway, pruebas de API	Proporcionar a B la documentación de la API durante la integración
Desarrollador B	Cloudflare Worker, páginas del frontend, despliegue en Vercel	Reportar problemas de API a A durante la integración y confirmar la entrega del correo
Punto de sincronización diario: a las 17:00, 2 minutos cada uno para compartir: qué se completó ayer, qué se planea hoy y si hay bloqueos.

10. Simplificaciones y supuestos conocidos (Assumptions)
N.º	Supuesto/simplificación	Impacto
A-001	Sin inicio de sesión ni gestión de usuarios	Cualquiera que conozca la URL de la interfaz puede enviar correos; aceptable para la presentación, pero no para exposición pública prolongada
A-002	El envío del correo se hace con llamada síncrona al Worker (sin cola de mensajes)	Si el Worker tarda, la respuesta del backend se ralentiza; aceptable, porque el NFR solo exige P95 < 500 ms sin contar el tiempo de correo
A-003	Sin mecanismo de reintento de correos	Si el Worker falla, se marca FAILED y el usuario puede reenviar manualmente
A-004	El frontend usa una solución nativa/ligera	Reduce la complejidad del despliegue y garantiza que el despliegue por Vercel CLI funcione a la primera
A-005	La base de datos usa PostgreSQL de Railway o modo archivo H2	Si el tiempo aprieta, H2 reduce pasos de configuración
11. Definición de terminado (Definition of Done)
El proyecto se considera entregable si, antes de las 23:59 del 6 de diciembre, cumple todas las condiciones siguientes:

Todos los AC-001 a AC-005 de este documento están marcados como cumplidos.

Las tres URL públicas (backend /health, página principal del frontend, endpoint del Worker) son accesibles desde una red de punto de acceso móvil (para excluir restricciones de la red del campus).

El día de la presentación se puede recorrer el flujo completo "ingresar el correo del destinatario → enviar → recepción del correo → consulta de la lista" desde la página pública.

El repositorio contiene spec.md, plan.md y tasks.md, y todas las tareas de tasks.md están marcadas como completadas.

Siguiente paso: hacer commit de este documento en Git y comenzar la ejecución a partir de la lista de tareas de la sección 8. Se recomienda cerrar primero el ciclo mínimo de T4 (Worker) + T3 (API de notificaciones) y después hacer la integración.