// Checks speaking an excuse aloud, without calling Sarvam: the matching on words it really heard, the server
// that holds the key, then whole games with a stand-in for the service and tones for the player's voice.
//   npm run test:speak
//   npm run test:speak -- --real=folder hi ta    the real service. The folder holds hi-0-cat.wav and so on.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createListener } from '../tools/listen.mjs';
import { serve } from '../tools/serve.mjs';
import { languages, readPack } from '../tools/voice.mjs';
import { match } from '../web/js/match.js';

const real = process.argv.find((a) => a.startsWith('--real='))?.slice(7);

// ---------- which excuse was that? ----------
// data/heard.json is what Sarvam heard in a computer voice saying 40%, 70% and all of every excuse.
const heard = JSON.parse(readFileSync(new URL('data/heard.json', import.meta.url)));
let right = 0,
  whole = 0;
for (const lang of languages())
  for (const [id, texts] of Object.entries(heard[lang])) {
    const [round, story] = id.split('-');
    const excuses = readPack(lang).rounds[round].excuses;
    texts.forEach((text, i) => {
      const hit = match(
        excuses.map((e) => e.say),
        text,
      );
      if (hit) assert.equal(excuses[hit.index].story, story, `${lang} ${id}: "${text}"`);
      if (i === 2) whole++;
      if (i === 2 && hit?.sure) right++;
    });
  }
assert.equal(whole, 99);
assert.ok(right >= 98, `${right} of 99 whole excuses were understood`);
const english = readPack('en').rounds[0].excuses.map((e) => e.say);
for (const text of ['', 'Mummy', 'hello', 'okay fine']) assert.equal(match(english, text), null, text);
console.log(`ok   matching, ${right} of 99`);

// ---------- a stand-in for Sarvam ----------
let script = []; // what the player "says" next
const asked = [];
const frame = (o) => {
  const body = Buffer.from(JSON.stringify(o));
  const head = body.length < 126 ? [0x81, body.length] : [0x81, 126, body.length >> 8, body.length & 255];
  return Buffer.concat([Buffer.from(head), body]);
};
const parts = (text) => {
  const words = text.split(' ');
  return words.map((_, i) => words.slice(0, i + 1).join(' '));
};
function standIn(live) {
  const server = createServer(async (req, res) => {
    let size = 0;
    for await (const part of req) size += part.length;
    asked.push({ key: req.headers['api-subscription-key'], url: req.url });
    const seconds = (size - 400) / 32000; // the clip grows, and so does the sentence
    const all = parts(script[0] ?? '');
    const text = seconds > 1.6 ? all.at(-1) : all[Math.min(all.length - 1, Math.floor(seconds * 2))];
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ transcript: text }));
  });
  if (live)
    server.on('upgrade', (req, socket) => {
      asked.push({ key: req.headers['api-subscription-key'], url: req.url });
      const accept = createHash('sha1')
        .update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
        .digest('base64');
      socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
      );
      socket.write(frame({ event: 'session.begin' }));
      let bytes = 0,
        sent = 0;
      const all = parts(script[0] ?? '');
      socket.on('error', () => {});
      socket.on('data', (d) => {
        bytes += d.length;
        while (sent < all.length && bytes > (sent + 1) * 12000)
          socket.write(frame({ event: 'transcript.partial', text: all[sent++] }));
        if (sent === all.length) {
          sent++;
          socket.write(frame({ event: 'transcript.final', text: script[0] }));
        }
      });
    });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}
const at = (server) => `http://127.0.0.1:${server.address().port}`;

// ---------- the server that holds the key ----------
const saved = process.env.SARVAM_API_KEY;
if (!real) {
  const stand = await standIn(true);
  const { server, url } = await serve(0, '127.0.0.1', createListener({ upstream: at(stand), perMinute: 5 }));
  const wav = (seconds) => {
    const b = Buffer.alloc(44 + 32_000 * seconds);
    b.write('01000100803e0000007d000002001000', 20, 'hex');
    return b;
  };
  const post = (query, headers = { origin: url }, body = wav(1)) =>
    fetch(`${url}/listen${query}`, { method: 'POST', headers, body });
  delete process.env.SARVAM_API_KEY;
  assert.equal((await post('?lang=hi')).status, 503, 'no key, no listening');
  assert.deepEqual(await (await fetch(`${url}/speech.json`)).json(), { ready: false });
  process.env.SARVAM_API_KEY = 'test';
  assert.deepEqual(await (await fetch(`${url}/speech.json`)).json(), { ready: true });
  assert.equal((await post('?lang=hi', {})).status, 403, 'only our own page');
  assert.equal((await post('?lang=hi', { origin: 'https://example.com' })).status, 403);
  assert.equal((await post('?lang=constructor')).status, 400);
  assert.equal((await fetch(`${url}/listen?lang=hi`)).status, 405);
  assert.equal((await post('?lang=hi', { origin: url }, Buffer.alloc(900_000))).status, 413);
  assert.equal((await post('?lang=hi', { origin: url }, 'x')).status, 415, 'only the sound our page makes');
  assert.equal(asked.length, 0, 'none of that reached Sarvam');
  assert.equal((await post('?lang=hi')).status, 200);
  const foreign = await new Promise((done) =>
    request(`${url}/listen?lang=hi`, {
      headers: { connection: 'Upgrade', upgrade: 'websocket', origin: 'https://example.com' },
    })
      .on('response', (r) => done(r.statusCode))
      .on('upgrade', () => done(101))
      .end(),
  );
  assert.equal(foreign, 403, 'other sites cannot open the live connection');
  let last;
  for (let i = 0; i < 6; i++) last = (await post('?lang=hi')).status;
  assert.equal(last, 429, 'one address cannot use it without end');
  server.close();

  // Online: players are told apart by the address the proxy adds, and share one allowance a day.
  Object.assign(process.env, { BEHIND_PROXY: '1', LISTEN_MINUTES_A_DAY: '0.2' });
  const online = await serve(0, '127.0.0.1', createListener({ upstream: at(stand), perMinute: 3 }));
  const from = (ip, body) =>
    fetch(`${online.url}/listen?lang=hi`, {
      method: 'POST',
      headers: { origin: online.url, 'x-forwarded-for': ip },
      body,
    }).then((r) => r.status);
  for (let i = 0; i < 3; i++) assert.equal(await from(`6.6.6.${i}, 1.1.1.1:${i}`, wav(1)), 200);
  assert.equal(await from('6.6.6.9, 1.1.1.1:9', wav(1)), 429, 'made-up addresses do not help');
  assert.equal(await from('2.2.2.2:1', wav(9)), 200, 'another player is not held back');
  assert.equal(await from('3.3.3.3:1', wav(1)), 429, 'the allowance for today is used up');
  assert.deepEqual(await (await fetch(`${online.url}/speech.json`)).json(), { ready: false, over: true });
  delete process.env.BEHIND_PROXY;
  delete process.env.LISTEN_MINUTES_A_DAY;
  online.server.close();
  stand.close();
  console.log('ok   the server refuses strangers');
}

// ---------- the game ----------
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
// Mummy's own answers, from a stand-in: every excuse is an odd one, and gets the same line.
const REPLY = 'பேய்க்கு பசிக்குமா?';
const mind = async (url, { body }) => {
  const { questions, tools } = JSON.parse(body);
  if (questions)
    return Response.json({
      answers: Object.fromEntries(Object.keys(questions).map((q) => [q, { noul: 0.1 }])),
    });
  if (tools) {
    const speak = { line: REPLY, then: 'let_go' };
    const call = { id: 't', type: 'function', function: { name: 'speak', arguments: JSON.stringify(speak) } };
    return Response.json({ choices: [{ message: { tool_calls: [call] } }] });
  }
  return new Response('', { status: 503 }); // no voice: the bubble alone
};
// A pick is a story of the script, null for silence, or { own: words }.
async function game(name, { lang, picks, end, listener, live, ai }) {
  const { server, url } = await serve(0, '127.0.0.1', listener, null, ai);
  const page = await browser.newPage({ viewport: { width: 360, height: 700 } });
  try {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // Our own microphone: a stream that stays silent until the test makes the player talk.
    await page.addInitScript(() => {
      let ctx, out;
      window.lights = [];
      navigator.mediaDevices.getUserMedia = async () => {
        ctx = new AudioContext();
        out = ctx.createMediaStreamDestination();
        window.lights.push(out.stream.getTracks()[0]);
        return out.stream;
      };
      window.talk = async (bytes) => {
        const s = ctx.createBufferSource();
        if (bytes)
          s.buffer = await ctx.decodeAudioData(Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)).buffer);
        else {
          s.buffer = ctx.createBuffer(1, ctx.sampleRate * 1.8, ctx.sampleRate);
          const d = s.buffer.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.sin(i / 20) * 0.2;
        }
        s.connect(out);
        s.start();
      };
      window.colours = [];
      new MutationObserver(() => {
        const b = document.querySelector('#excuses:not([hidden]) .heard');
        // Kept, because it is on screen for less than half a second and a busy computer can miss it.
        if (b?.classList.contains('chosen')) window.chosen = b.dataset.s;
        if (b) window.colours.push([b.dataset.s, b.querySelectorAll('.said').length]);
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
    });
    // For pictures: hold the chosen excuse on screen for longer.
    if (process.env.SHOT)
      await page.addInitScript(() => {
        const later = window.setTimeout;
        window.setTimeout = (f, ms, ...a) => later(f, ms === 450 ? 3000 : ms, ...a);
      });
    await page.goto(`${url}/?q=0`);
    await page.waitForFunction(() => window.game?.state === 'menu', null, { timeout: 90_000 });
    await page.click(`[data-l=${lang}]`);
    await page.click('#speak');
    await page.waitForSelector('#speak[aria-pressed=true]');
    await page.click('#go');
    for (const [i, pick] of picks.entries()) {
      script = pick?.own
        ? [pick.own]
        : pick
          ? [readPack(lang).rounds[i].excuses.find((e) => e.story === pick).say]
          : [];
      await page.waitForFunction(() => window.game.state === 'walk', null, { timeout: 90_000 });
      await page.evaluate(async (n) => {
        const { STATIONS } = await import('./js/kitchen.js');
        window.colours = [];
        window.chosen = null;
        window.game.world.moveTo(STATIONS[n].x, STATIONS[n].z);
      }, i);
      await page.waitForSelector('#excuses.listening:not([hidden])', { timeout: 90_000 });
      const sound = real && pick && readFileSync(join(real, `${lang}-${i}-${pick}.wav`), 'base64');
      const began = Date.now();
      if (pick) await page.evaluate((b) => window.talk(b), sound || null);
      if (pick?.own) {
        await page.waitForFunction((t) => document.querySelector('#bubble.me')?.textContent === t, pick.own);
        await page.waitForFunction(
          (t) => document.querySelector('#bubble.mum')?.textContent.endsWith(t),
          REPLY,
        );
        continue;
      }
      if (pick)
        await page
          .waitForFunction((s) => window.chosen === s, pick, { timeout: 20_000 })
          .catch(async () => {
            const seen = await page.evaluate(() => [
              document.querySelector('#answerLabel').textContent,
              document.querySelector('#heard').textContent,
              window.colours,
            ]);
            assert.fail(`${lang} ${pick} was not chosen: ${JSON.stringify(seen)}`);
          });
      const took = Date.now() - began;
      if (process.env.SHOT && pick) await page.screenshot({ path: `${process.env.SHOT}/${name}-${i}.png` });
      await page.waitForSelector('#excuses[hidden]', { state: 'attached', timeout: 90_000 });
      const colours = await page.evaluate(() => window.colours);
      if (pick) {
        assert.equal(colours.at(-1)[0], pick);
        if (real)
          console.log(
            `     ${lang} ${pick}: chosen ${took} ms after the player began, ${JSON.stringify(colours)}`,
          );
        else
          assert.ok(
            new Set(colours.map((c) => c[1])).size > 1,
            `the words fill in one after another: ${JSON.stringify(colours)}`,
          );
      } else assert.deepEqual(colours, [], 'silence lights nothing up');
    }
    await page.waitForSelector('#card:not([hidden])', { timeout: 90_000 });
    assert.equal(await page.getAttribute('#card', 'class'), end);
    assert.ok(
      await page.evaluate(() => window.lights.every((t) => t.readyState === 'ended')),
      'the microphone is off again',
    );
    if (live) assert.ok(asked.some((a) => a.url.startsWith('/speech-to-text-realtime/')));
    assert.deepEqual(errors, []);
    console.log(`ok   ${name}`);
  } finally {
    await page.close();
    server.close();
  }
}
try {
  if (real) {
    process.env.SARVAM_API_KEY = saved;
    const langs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
    for (const lang of langs)
      await game(`real-${lang}`, {
        lang,
        picks: ['cat', 'water', 'truth'],
        end: 'truth',
        listener: createListener(),
      });
  } else {
    for (const live of [true, false]) {
      asked.length = 0;
      const stand = await standIn(live);
      const listener = createListener({ upstream: at(stand) });
      await game(live ? 'spoken game, live' : 'spoken game, clip by clip', {
        lang: live ? 'hi' : 'ta',
        picks: live ? ['cat', 'water', 'truth'] : ['water', null, 'truth'],
        end: 'truth',
        listener,
        live,
        ai: { call: async () => new Response('', { status: 503 }) }, // so her script is used
      });
      if (!live)
        await game('an excuse of your own', {
          lang: 'ta',
          picks: [{ own: 'பேய் வந்துச்சு' }, 'water', 'truth'],
          end: 'truth',
          listener,
          ai: { call: mind },
        });
      assert.ok(asked.every((a) => a.key === 'test'));
      stand.close();
    }
  }
} finally {
  await browser.close();
}
