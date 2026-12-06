const assert = require('node:assert/strict');
const test = require('node:test');
const {
  validateInput,
  summarizeContent,
  getRemainingCooldownSeconds,
  filterNotifications,
} = require('../app.js');
const { createServer, normalizeBackendUrl } = require('../server.js');

test('validateInput enforces required email, valid format, and required content', () => {
  assert.equal(
    validateInput('', 'Hola'),
    'El correo electrónico del destinatario es obligatorio',
  );
  assert.equal(validateInput('abc', 'Hola'), 'Formato de correo incorrecto');
  assert.equal(
    validateInput('ok@example.com', '   '),
    'El contenido del mensaje es obligatorio',
  );
  assert.equal(validateInput('ok@example.com', 'Notas finales'), null);
});

test('summarizeContent truncates long text cleanly', () => {
  const shortText = 'Mensaje corto';
  assert.equal(summarizeContent(shortText, 140), shortText);

  const longText = 'A'.repeat(160);
  const summary = summarizeContent(longText, 140);
  assert.equal(summary.length, 140);
  assert.ok(summary.endsWith('…'));
});

test('getRemainingCooldownSeconds enforces 30 second limit', () => {
  const now = 1_000_000;
  assert.equal(getRemainingCooldownSeconds(now - 5_000, now), 25);
  assert.equal(getRemainingCooldownSeconds(now - 30_000, now), 0);
  assert.equal(getRemainingCooldownSeconds(null, now), 0);
});

test('filterNotifications filters ALL, SENT, and FAILED records', () => {
  const items = [
    { id: 1, status: 'SENT' },
    { id: 2, status: 'FAILED' },
    { id: 3, status: 'SENT' },
  ];
  assert.equal(filterNotifications(items, 'ALL').length, 3);
  assert.deepEqual(filterNotifications(items, 'SENT'), [
    { id: 1, status: 'SENT' },
    { id: 3, status: 'SENT' },
  ]);
  assert.deepEqual(filterNotifications(items, 'FAILED'), [
    { id: 2, status: 'FAILED' },
  ]);
});

test('normalizeBackendUrl strips trailing slashes and adds https when missing', () => {
  assert.equal(
    normalizeBackendUrl('https://api.railway.app///'),
    'https://api.railway.app',
  );
  assert.equal(
    normalizeBackendUrl('backend-production.up.railway.app'),
    'https://backend-production.up.railway.app',
  );
});

test('server serves index.html, health, and dynamic config.js', async () => {
  const server = createServer({ backendUrl: 'https://finalnotify-api.up.railway.app/' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const port = server.address().port;
    const base = `http://127.0.0.1:${port}`;

    const healthRes = await fetch(`${base}/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: 'ok' });

    const configRes = await fetch(`${base}/config.js`);
    assert.equal(configRes.status, 200);
    const configBody = await configRes.text();
    assert.match(configBody, /https:\/\/finalnotify-api\.up\.railway\.app/);

    const indexRes = await fetch(`${base}/`);
    assert.equal(indexRes.status, 200);
    const html = await indexRes.text();
    assert.match(html, /Notificaciones de Fin de Trimestre/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
