export interface Env {
  SENDGRID_API_KEY?: string;
  SENDGRID_FROM?: string;
}

export interface SendEmailPayload {
  to?: string;
  subject?: string;
  html?: string;
}

export interface SendGridAddress {
  email: string;
  name?: string;
}

export interface SendGridMessage {
  personalizations: Array<{ to: SendGridAddress[] }>;
  from: SendGridAddress;
  reply_to: SendGridAddress;
  subject: string;
  content: Array<{ type: string; value: string }>;
}

const SENDGRID_API_URL = 'https://api.sendgrid.com/v3/mail/send';
const DEFAULT_FROM = 'FinalNotify <ruben9e@hotmail.com>';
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

export function parseSenderAddress(rawFrom: string): SendGridAddress {
  const trimmed = rawFrom.trim();
  const match = trimmed.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    const name = match[1].replace(/^["']|["']$/g, '').trim();
    const email = match[2].trim();
    return name ? { email, name } : { email };
  }
  return { email: trimmed };
}

export async function handleRequest(
  request: Request,
  env: Env,
  fetchImpl: typeof fetch = fetch,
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

    const apiKey = env.SENDGRID_API_KEY?.trim();
    if (!apiKey) {
      return jsonResponse({ error: 'SENDGRID_API_KEY no está configurada en Cloudflare' }, 500);
    }

    const from = parseSenderAddress(env.SENDGRID_FROM?.trim() || DEFAULT_FROM);
    const body: SendGridMessage = {
      personalizations: [{ to: [{ email: to }] }],
      from,
      reply_to: from,
      subject,
      content: [{ type: 'text/html', value: html }],
    };

    try {
      const sgResponse = await fetchImpl(SENDGRID_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!sgResponse.ok) {
        const errJson = (await sgResponse.json().catch(() => null)) as {
          errors?: Array<{ message?: string }>;
        } | null;
        const message =
          errJson?.errors?.[0]?.message ||
          `SendGrid respondió con estado ${sgResponse.status}`;
        return jsonResponse({ error: message }, 502);
      }

      const messageId = sgResponse.headers.get('x-message-id') || 'sg_accepted';
      return jsonResponse({ id: messageId }, 200);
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
