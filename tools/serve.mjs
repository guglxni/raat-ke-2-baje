// A tiny server for web/, so the game runs with nothing but Node. With a Sarvam key it also listens to the player,
// and lets Mummy and the others answer in their own words.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createListener } from './listen.mjs';
import { createPlayers } from './players.mjs';
import { createSignIn } from './signin.mjs';
import { handleMummy } from './mummy.mjs';
import { handleNeighbour } from './neighbours.mjs';
import { createTalks } from './talk.mjs';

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
  '.jpg': 'image/jpeg',
};

// A link that dares a friend shows the score in chats and on X, where nothing runs our scripts.
async function withDare(page, search) {
  const lang = /^[a-z]{2}$/.test(search.get('lang') ?? '') ? search.get('lang') : 'hi',
    score = search.get('beat') ?? '';
  if (!/^\d{1,3}$/.test(score) || +score > 100) return page;
  const L = JSON.parse(await readFile(join(ROOT, 'lang', `${lang}.json`), 'utf8').catch(() => 'null'));
  if (!L) return page;
  const clean = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  const title = `${L.ui.title} · ${L.share.dare.replace('{score}', Number(score))}`;
  return page
    .toString()
    .replace(/(property="og:title" content=")[^"]*/, (_, start) => start + clean(title))
    .replace(/(property="og:description"\s+content=")[^"]*/, (_, start) => start + clean(L.ui.intro));
}

export function serve(
  port = 8000,
  host = '127.0.0.1',
  listener = createListener(),
  signIn = null,
  ai = undefined, // stand-ins for Sarvam, in the tests
  talks = createTalks({ players: listener.players }),
) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = decodeURIComponent(url.pathname);
      if (path.startsWith('/api/auth/') && signIn) return await signIn.handle(req, res);
      if (path === '/api/mummy') return await handleMummy(req, res, listener.players, ai);
      if (path === '/api/neighbour') return await handleNeighbour(req, res, listener.players, ai);
      if (path === '/api/talk' || path === '/api/talk/voice') return await talks.handle(req, res, url);
      if (path === '/listen') return await listener.clip(req, res);
      if (path === '/speech.json')
        return res
          .writeHead(200, {
            'content-type': TYPES['.json'],
            'cache-control': 'no-store',
          })
          .end(JSON.stringify({ ...(await listener.status(req)), ...(signIn && { signIn: true }) }));
      const file = normalize(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
      if (!file.startsWith(ROOT + sep)) throw new Error('outside web/');
      let body = await readFile(file);
      if (file === join(ROOT, 'index.html')) body = await withDare(body, url.searchParams);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      if (!res.headersSent) res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    }
  });
  server.on('upgrade', listener.live);
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve({ server, url: `http://localhost:${server.address().port}` }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(env)) process.loadEnvFile(env);
  // Set HOST=0.0.0.0 to open the game from a phone on the same Wi-Fi.
  const signIn = await createSignIn();
  const listener = createListener({ players: createPlayers({ signedIn: signIn?.signedIn }) });
  const { url } = await serve(
    Number(process.env.PORT) || 8000,
    process.env.HOST || '127.0.0.1',
    listener,
    signIn,
  );
  console.log(`Raat Ke 2 Baje is running at ${url}`);
  console.log(
    process.env.SARVAM_API_KEY
      ? 'Players can speak their excuses.'
      : 'Players tap their excuses. To let them speak, put SARVAM_API_KEY in .env.',
  );
}
