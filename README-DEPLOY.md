# Guía de Despliegue Post-Código — FinalNotify

Sigue estos pasos **en orden** una vez que todo el código esté en el repositorio para desplegar:
1. **Cloudflare Worker** (incluyendo cómo subir las variables/secretos desde la terminal de Cloudflare `wrangler`).
2. **Backend + Base de Datos PostgreSQL en Railway**.
3. **Frontend en Railway** (y alternativa en Vercel si deseas usar Vercel).
4. **Verificación extremo a extremo**.

---

## 1. Desplegar el Worker y subir variables en la terminal de Cloudflare

Necesitas una cuenta en [Cloudflare](https://dash.cloudflare.com) y una cuenta en [SendGrid](https://app.sendgrid.com) con una API Key y el remitente único `ruben9e@hotmail.com` verificado.

### Paso 1.0: Verificar `ruben9e@hotmail.com` y crear API Key en SendGrid
1. Inicia sesión en [SendGrid](https://app.sendgrid.com).
2. Ve a **Settings → Sender Authentication → Single Sender Verification** y haz clic en **Create New Sender** usando `ruben9e@hotmail.com` (luego abre tu bandeja y haz clic en el enlace de verificación que envía SendGrid).
3. Ve a **Settings → API Keys → Create API Key** (permisos *Full Access* o *Mail Send*), copia la clave (`SG....`).

### Paso 1.1: Entrar al directorio del Worker e instalar dependencias
```bash
cd worker
npm install
```

### Paso 1.2: Iniciar sesión en Cloudflare desde la terminal
```bash
npx wrangler login
```
Se abrirá tu navegador para autorizar Wrangler en tu cuenta de Cloudflare.

### Paso 1.3: Subir las variables/secretos en la terminal de Cloudflare
El secreto obligatorio es `SENDGRID_API_KEY` (nunca se guarda en el código ni en GitHub):
```bash
npx wrangler secret put SENDGRID_API_KEY
```
Cuando la terminal te pida el valor, pega tu API Key de SendGrid (`SG....`) y presiona **Enter**.

El remitente estático ya queda configurado en `worker/wrangler.toml`:
```toml
[vars]
SENDGRID_FROM = "FinalNotify <ruben9e@hotmail.com>"
```
*(Si en algún momento quieres sobrescribir el remitente sin editar `wrangler.toml`, puedes usar `npx wrangler secret put SENDGRID_FROM`)*.

Para comprobar qué secretos quedaron cargados en Cloudflare:
```bash
npx wrangler secret list
```

### Paso 1.4: Desplegar el Worker
```bash
npx wrangler deploy
```
Al terminar, la terminal mostrará la URL pública de tu Worker, por ejemplo:
`https://finalnotify-worker.<tu-subdominio>.workers.dev`

### Paso 1.5: Verificar el Worker desde la terminal
```bash
curl https://finalnotify-worker.<tu-subdominio>.workers.dev/health
# Esperado: {"status":"ok"}
```

---

## 2. Desplegar el Backend y Base de Datos PostgreSQL en Railway

### Paso 2.1: Instalar Railway CLI e iniciar sesión
```bash
npm install -g @railway/cli
railway login
```

### Paso 2.2: Crear proyecto y añadir PostgreSQL en Railway
Desde la raíz del proyecto (o desde `backend/`):
```bash
cd backend
railway init
```
Añade la base de datos PostgreSQL al proyecto:
```bash
railway add -d postgres
```
*(Si Railway CLI pregunta qué servicio vincular, asegúrate de tener vinculado el servicio del backend con `railway service`).*

### Paso 2.3: Configurar las variables de entorno del Backend en Railway
Ejecuta el siguiente comando reemplazando `<tu-subdominio>` por la URL real de tu Worker:
```bash
railway variables set SPRING_PROFILES_ACTIVE=prod WORKER_URL="https://finalnotify-worker.<tu-subdominio>.workers.dev/send" CORS_ALLOWED_ORIGINS="*"
```
> **Nota sobre la Base de Datos:** Al usar `SPRING_PROFILES_ACTIVE=prod`, `application-prod.yml` toma automáticamente las variables `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` y `PGPASSWORD` que Railway inyecta del plugin PostgreSQL, y crea la tabla `notification` automáticamente con `schema.sql`. Si en tu proyecto de Railway las variables Postgres no están referenciadas en el servicio backend, enlázalas desde el dashboard de Railway (`Add Reference -> Postgres`) o define `JDBC_DATABASE_URL`, `PGUSER`, `PGPASSWORD`.

### Paso 2.4: Desplegar el Backend y obtener URL pública
```bash
railway up
railway domain
```
Verifica que responde correctamente:
```bash
curl https://<tu-backend>.up.railway.app/health
# Esperado: {"status":"ok"}
```

---

## 3. Desplegar el Frontend en Railway

El directorio `frontend/` incluye `server.js` y `Dockerfile`, por lo que puede desplegarse directamente en Railway y leer la URL del backend desde la variable de entorno `BACKEND_URL` (inyectada dinámicamente en `/config.js`).

### Paso 3.1: Crear un servicio separado para el Frontend en el mismo proyecto Railway
Desde el directorio `frontend/`:
```bash
cd ../frontend
railway link
```
Selecciona el mismo proyecto de Railway donde desplegaste el backend, y crea/selecciona un **nuevo servicio** para el frontend (desde la terminal con `railway add` -> Empty Service, o desde el dashboard de Railway haciendo clic en **+ New -> Empty Service** y luego seleccionándolo con `railway service`).

### Paso 3.2: Configurar la variable `BACKEND_URL` en el servicio Frontend de Railway
Reemplaza la URL con el dominio público de tu backend en Railway (sin `/` al final):
```bash
railway variables set BACKEND_URL="https://<tu-backend>.up.railway.app"
```
*(Opcional)* Una vez tengas también el dominio público del frontend, puedes restringir `CORS_ALLOWED_ORIGINS` en el servicio del backend a esa URL exacta.

### Paso 3.3: Desplegar el Frontend en Railway y generar su dominio público
```bash
railway up
railway domain
```
Al abrir `https://<tu-frontend>.up.railway.app`:
- Puedes comprobar que tomó la URL del backend abriendo `https://<tu-frontend>.up.railway.app/config.js` en el navegador.

---

### Alternativa: Desplegar el Frontend en Vercel (según `spec.md`)
Si prefieres desplegar el frontend en Vercel con `vercel deploy --prod`:
1. Edita `frontend/config.js` cambiando `BACKEND_URL` por la URL pública de Railway:
   ```js
   window.FINALNOTIFY_CONFIG = {
     BACKEND_URL: "https://<tu-backend>.up.railway.app"
   };
   ```
2. Ejecuta:
   ```bash
   cd frontend
   npm install -g vercel
   vercel login
   vercel deploy --prod
   ```

---

## 4. Verificación Extremo a Extremo (Checklist de Presentación)

Ejecuta estas pruebas desde la URL pública del frontend (idealmente también desde datos móviles para validar `DoD`):

1. **Comprobación de salud:**
   - Worker `/health` → `{"status":"ok"}`
   - Backend `/health` → `{"status":"ok"}`
   - Frontend `/health` (si está en Railway) → `{"status":"ok"}`
2. **Envío exitoso (`AC-001`, `AC-002`, `AC-003`):**
   - Ingresa cualquier correo destinatario válido y un mensaje (el correo saldrá con remitente estático `FinalNotify <ruben9e@hotmail.com>` vía SendGrid).
   - Haz clic en **Enviar notificación**.
   - Debe mostrar `"Notificación enviada"`, estado `SENT`, aparecer en el historial ordenado por fecha descendente y llegar a la bandeja de entrada.
3. **Límite de 30 segundos (`NFR-004`):**
   - El botón debe quedar deshabilitado con cuenta regresiva durante 30 segundos tras enviar.
4. **Casos límite:**
   - Correo vacío → `"El correo electrónico del destinatario es obligatorio"`.
   - Correo inválido (`abc`) → `"Formato de correo incorrecto"`.
   - Worker sin `SENDGRID_API_KEY` o remitente `ruben9e@hotmail.com` no verificado en SendGrid → estado `FAILED` con el motivo visible en pantalla y en el historial.
