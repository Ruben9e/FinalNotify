import assert from 'node:assert/strict';
import test from 'node:test';
import { handleRequest, parseSenderAddress } from '../src/index.ts';

test('parseSenderAddress handles display name and plain email', () => {
  assert.deepEqual(parseSenderAddress('FinalNotify <ruben9e@hotmail.com>'), {
    email: 'ruben9e@hotmail.com',
    name: 'FinalNotify',
  });
  assert.deepEqual(parseSenderAddress('ruben9e@hotmail.com'), {
    email: 'ruben9e@hotmail.com',
  });
});

test('GET /health returns 200 ok', async () => {
  const response = await handleRequest(new Request('http://localhost/health'), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('POST /send returns 200 with x-message-id when SendGrid succeeds', async () => {
  let capturedUrl = '';
  let capturedInit: RequestInit | undefined;

  const response = await handleRequest(
    new Request('http://localhost/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'destinatario@ejemplo.com',
        subject: 'Notas',
        html: '<p>Hola</p>',
      }),
    }),
    { SENDGRID_API_KEY: 'SG.test_key' },
    async (input, init) => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(null, {
        status: 202,
        headers: { 'x-message-id': 'sg_msg_123' },
      });
    },
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { id: 'sg_msg_123' });
  assert.equal(capturedUrl, 'https://api.sendgrid.com/v3/mail/send');
  const sentBody = JSON.parse(String(capturedInit?.body));
  assert.deepEqual(sentBody, {
    personalizations: [{ to: [{ email: 'destinatario@ejemplo.com' }] }],
    from: { email: 'ruben9e@hotmail.com', name: 'FinalNotify' },
    reply_to: { email: 'ruben9e@hotmail.com', name: 'FinalNotify' },
    subject: 'Notas',
    content: [{ type: 'text/html', value: '<p>Hola</p>' }],
  });
});

test('POST /send returns 502 when SendGrid returns an error', async () => {
  const response = await handleRequest(
    new Request('http://localhost/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'destinatario@ejemplo.com',
        html: '<p>Hola</p>',
      }),
    }),
    { SENDGRID_API_KEY: 'SG.test_key' },
    async () =>
      new Response(
        JSON.stringify({
          errors: [{ message: 'The from address does not match a verified Sender Identity.' }],
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      ),
  );

  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), {
    error: 'The from address does not match a verified Sender Identity.',
  });
});

test('POST /send returns 400 when recipient email is missing', async () => {
  const response = await handleRequest(
    new Request('http://localhost/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: '', html: '<p>Hola</p>' }),
    }),
    { SENDGRID_API_KEY: 'SG.test_key' },
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: 'El correo electrónico del destinatario es obligatorio',
  });
});

test('POST /send returns 500 when SENDGRID_API_KEY is missing', async () => {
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
    error: 'SENDGRID_API_KEY no está configurada en Cloudflare',
  });
});
