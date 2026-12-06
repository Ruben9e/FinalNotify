import { Resend } from 'resend';

export interface Env {
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  RESEND_REPLY_TO?: string;
}

export interface SendEmailPayload {
  to?: string;
  subject?: string;
  html?: string;
}

export interface EmailSender {
  send(params: {
    from: string;
    to: string[];
    subject: string;
    html: string;
    replyTo?: string;
  }): Promise<{ data: { id: string } | null; error: { message?: string } | null }>;
}

const DEFAULT_FROM = 'FinalNotify <onboarding@resend.dev>';
const DEFAULT_REPLY_TO = 'ruben9e@gmail.com';
const DEFAULT_SUBJECT = 'Notificación de Fin de Trimestre';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

export async function handleRequest(
  request: Request,
  env: Env,
  createSender: (apiKey: string) => EmailSender = (apiKey) => new Resend(apiKey).emails,
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);

  if (request.method === 'GET' && url.pathname === '/health') {
    return jsonResponse({ status: 'ok' }, 200);
  }

  if (request.method === 'POST' && url.pathname === '/send') {
    let payload: SendEmailPayload;
    try {
      payload = (await request.json()) as SendEmailPayload;
    } catch {
      return jsonResponse({ error: 'Cuerpo JSON inválido' }, 400);
    }

    const to = typeof payload.to === 'string' ? payload.to.trim() : '';
    const html = typeof payload.html === 'string' ? payload.html.trim() : '';
    const subject =
      typeof payload.subject === 'string' && payload.subject.trim().length > 0
        ? payload.subject.trim()
        : DEFAULT_SUBJECT;

    if (!to) {
      return jsonResponse({ error: 'El correo electrónico del destinatario es obligatorio' }, 400);
    }

    if (!html) {
      return jsonResponse({ error: 'El contenido HTML del correo es obligatorio' }, 400);
    }

    if (!env.RESEND_API_KEY || env.RESEND_API_KEY.trim().length === 0) {
      return jsonResponse({ error: 'RESEND_API_KEY no está configurada en Cloudflare' }, 500);
    }

    try {
      const sender = createSender(env.RESEND_API_KEY.trim());
      const from = env.RESEND_FROM?.trim() || DEFAULT_FROM;
      const replyTo = env.RESEND_REPLY_TO?.trim() || DEFAULT_REPLY_TO;
      const { data, error } = await sender.send({
        from,
        to: [to],
        subject,
        html,
        replyTo,
      });

      if (error || !data?.id) {
        return jsonResponse(
          { error: error?.message || 'El servicio de correo no pudo procesar el envío' },
          502,
        );
      }

      return jsonResponse({ id: data.id }, 200);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'El servicio de correo no está disponible temporalmente';
      return jsonResponse({ error: message }, 502);
    }
  }

  return jsonResponse({ error: 'Ruta no encontrada' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
};
