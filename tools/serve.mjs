// A tiny static server for web/, so the game runs with nothing but Node. With a Sarvam key in .env it also
// reads the note on the fridge.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleNote } from './note.mjs';

const ROOT = fileURLToPath(new URL('../web', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

export function serve(port = 8000, host = '127.0.0.1', options = {}) {
  const server = createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/api/note') return handleNote(req, res, options.note);
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = normalize(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
      if (!file.startsWith(ROOT + sep)) throw new Error('outside web/');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve({ server, url: `http://localhost:${server.address().port}` }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(env)) process.loadEnvFile(env);
  // Set HOST=0.0.0.0 to open the game from a phone on the same Wi-Fi.
  const { url } = await serve(Number(process.env.PORT) || 8000, process.env.HOST || '127.0.0.1');
  console.log(`Raat Ke 2 Baje is running at ${url}`);
}
