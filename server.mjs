// Minimal static server for the built PentAGI SPA (dist/).
// Serves real files, falls back to index.html for client-side routes.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// ESM has no __dirname, so derive the directory holding this file.
const HERE = dirname(fileURLToPath(import.meta.url));

// DIST_DIR points at the built SPA folder; defaults to ./dist next to this file.
const ROOT = resolve(process.env.DIST_DIR ?? join(HERE, 'dist'));
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

async function fileAt(path) {
  const info = await stat(path).catch(() => null);
  return info?.isFile() ? info : null;
}

const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }

  const { pathname } = new URL(req.url ?? '/', 'http://localhost');

  if (pathname === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  let target = resolve(join(ROOT, decoded.endsWith('/') ? `${decoded}index.html` : decoded));
  let info = target.startsWith(ROOT) ? await fileAt(target) : null;

  if (!info) {
    target = join(ROOT, 'index.html');
    info = await fileAt(target);
    if (!info) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
  }

  const headers = {
    'content-type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
    'content-length': info.size,
    'cache-control': target.includes(`${ROOT}/assets/`)
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  };

  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(target)
    .on('error', () => res.destroy())
    .pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`PentAGI UI listening on 0.0.0.0:${PORT}`);
});
