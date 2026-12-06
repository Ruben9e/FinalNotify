const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function normalizeBackendUrl(rawUrl) {
  let value = (rawUrl || 'http://localhost:8080').trim();
  if (!/^https?:\/\//i.test(value)) {
    value = `https://${value}`;
  }
  return value.replace(/\/+$/, '');
}

function createServer(options = {}) {
  const rootDir = options.rootDir || __dirname;
  const backendUrl = normalizeBackendUrl(
    options.backendUrl || process.env.BACKEND_URL || process.env.API_URL,
  );

  return http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];

    if (reqPath === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ status: 'ok' }));
      return;
    }

    if (reqPath === '/config.js') {
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(
        `window.FINALNOTIFY_CONFIG = { BACKEND_URL: ${JSON.stringify(backendUrl)} };\n`,
      );
      return;
    }

    const safeRelative = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    const resolvedPath = path.resolve(rootDir, safeRelative);

    if (!resolvedPath.startsWith(path.resolve(rootDir))) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    fs.readFile(resolvedPath, (err, content) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }

      const ext = path.extname(resolvedPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      });
      res.end(content);
    });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const server = createServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`FinalNotify frontend listening on http://0.0.0.0:${port}`);
  });
}

module.exports = { createServer, normalizeBackendUrl };
