// The one place that holds the Sarvam key while people play. The browser sends the player's voice here, and
// this passes it to Sarvam speech to text. Nothing is written to disk or logged.
//   /listen?lang=hi as a WebSocket   live: words come back while the player talks
//   /listen?lang=hi as a POST (WAV)  one clip, for networks and hosts that do not pass WebSockets on
import http from 'node:http';
import https from 'node:https';
import { address, createPlayers } from './players.mjs';

const SARVAM = 'https://api.sarvam.ai';
const LONGEST_MS = 25_000; // one answer, with room to spare
const LARGEST = 44 + 32 * LONGEST_MS; // the same length as 16 kHz, 16-bit WAV
const PER_MINUTE = 150; // requests from one address: a clip every half second, and some slack
const BYTES_PER_SECOND = 32_000;
// The part of a WAV header that says 16 kHz, 16-bit, mono. Anything else could hide hours of sound in a small file.
const FORMAT = Buffer.from('01000100803e0000007d000002001000', 'hex');
const CODES = {
  hi: 'hi-IN',
  en: 'en-IN',
  kn: 'kn-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  ml: 'ml-IN',
  mr: 'mr-IN',
  gu: 'gu-IN',
  bn: 'bn-IN',
  pa: 'pa-IN',
  od: 'od-IN',
};

export function createListener({
  upstream = SARVAM,
  perMinute = PER_MINUTE,
  players = createPlayers(),
} = {}) {
  const key = () => process.env.SARVAM_API_KEY;
  const model = () => process.env.SARVAM_STT_MODEL;
  const seen = new Map();
  setInterval(() => seen.clear(), 60_000).unref();

  // Returns the language and the player, or the HTTP status that explains the refusal. Other sites must not spend this key.
  async function admit(req) {
    const url = new URL(req.url, 'http://localhost');
    const code =
      Object.hasOwn(CODES, url.searchParams.get('lang') ?? '') && CODES[url.searchParams.get('lang')];
    let from = '';
    try {
      from = new URL(req.headers.origin).host;
    } catch {}
    if (!key()) return { status: 503 };
    if (!from || from !== req.headers.host) return { status: 403 };
    if (!code) return { status: 400 };
    const who = address(req);
    const count = (seen.get(who) ?? 0) + 1;
    seen.set(who, count);
    if (count > perMinute) return { status: 429 };
    const player = await players.who(req);
    if (!player) return { status: 401 };
    return players.enter(player) ? { code, player } : { status: 429 };
  }

  async function clip(req, res) {
    const reply = (status, body = {}) =>
      res
        .writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        .end(JSON.stringify(body));
    const { status, code, player } = req.method === 'POST' ? await admit(req) : { status: 405 };
    if (status) return reply(status);
    const parts = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      if (size <= LARGEST) parts.push(part);
      else if (size > 4 * LARGEST) return req.destroy();
    }
    if (size > LARGEST) return reply(413);
    if (!Buffer.concat(parts).subarray(20, 36).equals(FORMAT)) return reply(415);
    players.spend(player, Math.max(1, Math.ceil((size - 44) / BYTES_PER_SECOND))); // Sarvam rounds up too
    const form = new FormData();
    form.set('file', new Blob(parts, { type: 'audio/wav' }), 'answer.wav');
    form.set('language_code', code);
    if (model()) form.set('model', model());
    try {
      const r = await fetch(`${upstream}/speech-to-text`, {
        method: 'POST',
        headers: { 'api-subscription-key': key() },
        body: form,
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) return reply(r.status === 429 ? 429 : 502);
      reply(200, { text: (await r.json()).transcript ?? '' });
    } catch {
      reply(502);
    }
  }

  // Joins the browser's socket to Sarvam's and adds the key on the way, so no WebSocket library is needed.
  async function live(req, socket, head) {
    const refuse = (status) =>
      socket.end(`HTTP/1.1 ${status} ${http.STATUS_CODES[status]}\r\nconnection: close\r\n\r\n`);
    socket.on('error', () => socket.destroy());
    if (new URL(req.url, 'http://localhost').pathname !== '/listen') return refuse(404);
    const { status, code, player } = await admit(req);
    if (status) return refuse(status);
    const query = new URLSearchParams({
      language_code: code === 'od-IN' ? 'or-IN' : code, // the live service has its own code for Odia
      stream_type: 'fast',
      sample_rate: '16000',
      silence_duration_ms: '600',
      ...(model() && { model: model() }),
    });
    const target = new URL(`/speech-to-text-realtime/ws?${query}`, upstream);
    const out = (target.protocol === 'http:' ? http : https).request(target, {
      headers: {
        connection: 'Upgrade',
        upgrade: 'websocket',
        'sec-websocket-version': '13',
        'sec-websocket-key': req.headers['sec-websocket-key'],
        'api-subscription-key': key(),
      },
      timeout: 5000,
    });
    out.on('timeout', () => out.destroy(new Error('slow')));
    out.on('error', () => refuse(502));
    out.on('response', (r) => {
      r.resume();
      refuse(502);
    });
    out.on('upgrade', (r, sarvam, first) => {
      sarvam.setTimeout(0);
      socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: Upgrade\r\n` +
          `sec-websocket-accept: ${r.headers['sec-websocket-accept']}\r\n\r\n`,
      );
      if (first.length) socket.write(first);
      if (head.length) sarvam.write(head);
      const stop = () => {
        clearTimeout(limit);
        socket.destroy();
        sarvam.destroy();
      };
      const limit = setTimeout(stop, LONGEST_MS);
      for (const s of [socket, sarvam]) s.on('close', stop).on('error', stop);
      let sent = 0;
      socket.on('data', (d) => {
        sent += d.length;
        const more = players.spend(player, d.length / BYTES_PER_SECOND);
        if (sent > 1.5 * LARGEST || !more) stop(); // faster than anybody can talk, or the turn or day is used up
      });
      socket.pipe(sarvam).pipe(socket);
    });
    socket.on('close', () => out.destroy());
    out.end();
  }

  // What the page needs to know about the player: can they speak now, and how many turns are left.
  async function status(req) {
    const player = await players.who(req);
    if (!player) return { ready: false };
    const left = players.left(player);
    const over = Boolean(key()) && (left <= 0 || players.dayOver());
    return {
      ready: Boolean(key()) && !over,
      ...(over && { over }),
      ...(Number.isFinite(left) && { turns: left }),
      ...(player.email && { email: player.email }),
    };
  }

  return { status, clip, live, players };
}
