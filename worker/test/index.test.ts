import assert from 'node:assert/strict';
import test from 'node:test';
import { handleRequest } from '../src/index.ts';

test('GET /health returns 200 ok', async () => {
  const response = await handleRequest(new Request('http://localhost/health'), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('POST /send returns 200 with id when Resend succeeds', async () => {
  let capturedParams: unknown = null;
  const response = await handleRequest(
    new Request('http://localhost/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'student@example.com',
        subject: 'Notas',
        html: '<p>Hola</p>',
      }),
    }),
    { RESEND_API_KEY: 're_test_key', RESEND_FROM: 'FinalNotify <noreply@example.com>' },
    () => ({
      async send(params) {
        capturedParams = params;
        return { data: { id: 're_msg_99' }, error: null };
      },
    }),
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { id: 're_msg_99' });
  assert.deepEqual(capturedParams, {
    from: 'FinalNotify <noreply@example.com>',
    to: ['student@example.com'],
    subject: 'Notas',
    html: '<p>Hola</p>',
    replyTo: 'ruben9e@gmail.com',
  });
});

test('POST /send allows overriding RESEND_REPLY_TO', async () => {
  let capturedParams: unknown = null;
  const response = await handleRequest(
    new Request('http://localhost/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'student@example.com',
        html: '<p>Hola</p>',
      }),
    }),
    {
      RESEND_API_KEY: 're_test_key',
      RESEND_FROM: 'FinalNotify <noreply@example.com>',
      RESEND_REPLY_TO: 'soporte@example.com',
    },
    () => ({
      async send(params) {
        capturedParams = params;
        return { data: { id: 're_msg_100' }, error: null };
      },
    }),
  );

  assert.equal(response.status, 200);
  assert.deepEqual(capturedParams, {
    from: 'FinalNotify <noreply@example.com>',
    to: ['student@example.com'],
    subject: 'Notificación de Fin de Trimestre',
    html: '<p>Hola</p>',
    replyTo: 'soporte@example.com',
  });
});

test('POST /send returns 502 when Resend returns an error', async () => {
  const response = await handleRequest(
    new Request('http://localhost/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'student@example.com',
        html: '<p>Hola</p>',
      }),
    }),
    { RESEND_API_KEY: 're_test_key' },
    () => ({
      async send() {
        return { data: null, error: { message: 'Invalid domain' } };
      },
    }),
  );

  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: 'Invalid domain' });
});

test('POST /send returns 400 when recipient email is missing', async () => {
  const response = await handleRequest(
    new Request('http://localhost/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: '', html: '<p>Hola</p>' }),
    }),
    { RESEND_API_KEY: 're_test_key' },
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: 'El correo electrónico del destinatario es obligatorio',
  });
});

test('POST /send returns 500 when RESEND_API_KEY is missing', async () => {
  const response = await handleRequest(
    new Request('http://localhost/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: 'student@example.com', html: '<p>Hola</p>' }),
    }),
    {},
  );

  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    error: 'RESEND_API_KEY no está configurada en Cloudflare',
  });
});
