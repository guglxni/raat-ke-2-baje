// Checks Mummy's voice without calling Sarvam: the recorder with a stand-in for the service, then a whole
// game with plain tones in place of her lines. Every tone has its own length, which shows what was played.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { allLines, languages, mummyLines, readPack, record } from '../tools/voice.mjs';

// ---------- the recorder ----------
const dir = mkdtempSync(join(tmpdir(), 'mummy-'));
const asked = [];
const speak = async (line) => {
  if (asked.length === 20 && !speak.recovered) {
    speak.recovered = true;
    throw new Error('connection lost');
  }
  asked.push(line);
  return Buffer.from('sound');
};
const options = { dir, log: () => {} };
await assert.rejects(record(['hi', 'ta'], speak, options), /connection lost/);
const each = allLines(readPack('hi')).length;
assert.equal(await record(['hi', 'ta'], speak, options), 2 * each - 20, 'it carries on where it stopped');
assert.equal(await record(languages(), speak, options), 9 * each);
assert.equal(await record(languages(), speak, options), 0, 'nothing is recorded twice');
assert.equal(await record(['kn'], speak, { ...options, force: true }), each);
assert.ok(asked.every((l) => l.text && l.code === readPack(l.lang).code && l.pace >= 0.5 && l.pace <= 2));
const index = JSON.parse(readFileSync(join(dir, 'index.json')));
for (const lang of languages())
  for (const { text } of allLines(readPack(lang))) assert.ok(existsSync(join(dir, index[lang][text])));
rmSync(dir, { recursive: true });
console.log('ok   recorder');

// ---------- the game ----------
const tone = (seconds) => {
  const rate = 8000;
  const n = Math.round(rate * seconds);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i / 4) * 3000, 44 + i * 2);
  return b;
};
const lines = mummyLines(readPack('en'));
const seconds = (id) => 4 + lines.findIndex((l) => l.id === id) / 10;
const { server, url } = await serve(0);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/voice/index.json', (r) =>
    r.fulfill({ json: { en: Object.fromEntries(lines.map((l) => [l.text, `en/${l.id}.mp3`])) } }),
  );
  await page.route('**/voice/en/*.mp3', (r) =>
    r.fulfill({
      body: tone(
        seconds(
          r
            .request()
            .url()
            .match(/([\w-]+)\.mp3$/)[1],
        ),
      ),
    }),
  );
  await page.addInitScript(() => {
    window.heard = [];
    const { start, stop } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (at) {
      if (this.buffer.duration > 3) window.heard.push({ s: this.buffer.duration, at, clock: Date.now() });
      return start.call(this, at);
    };
    AudioBufferSourceNode.prototype.stop = function (at) {
      const line = window.heard.findLast((h) => Math.abs(h.s - this.buffer.duration) < 0.01);
      if (line) line.cut = true;
      return stop.call(this, at);
    };
  });
  await page.goto(`${url}/?q=0`);
  await page.waitForFunction(() => window.game?.state === 'menu', null, { timeout: 90_000 });
  await page.click('[data-l=en]');
  await page.click('#go');
  for (const [i, pick] of ['cat', 'water', null].entries()) {
    await page.waitForFunction(() => window.game.state === 'walk', null, { timeout: 90_000 });
    await page.evaluate(async (n) => {
      const { STATIONS } = await import('./js/kitchen.js');
      window.game.world.moveTo(STATIONS[n].x, STATIONS[n].z);
    }, i);
    await page.waitForSelector('#excuses:not([hidden])', { timeout: 90_000 });
    if (pick) await page.evaluate((s) => document.querySelector(`#buttons [data-s=${s}]`).click(), pick);
    await page.waitForSelector('#excuses[hidden]', { state: 'attached', timeout: 90_000 });
  }
  await page.waitForSelector('#card.lose:not([hidden])', { timeout: 90_000 });
  const cardAt = Date.now();
  const heard = await page.evaluate(() => window.heard);
  const names = heard.map((h) => lines.find((l) => Math.abs(seconds(l.id) - h.s) < 0.01)?.id);
  assert.deepEqual(names, ['1-ask', '1-cat', '2-ask', 'changed', '2-water', '3-ask', 'silent', 'caught']);
  assert.ok(heard[0].cut && heard[2].cut, 'an answer cuts the question off');
  assert.ok(![1, 3, 4, 6, 7].some((i) => heard[i].cut), 'her replies are never cut off');
  assert.ok(heard[4].at >= heard[3].at + heard[3].s, 'she finishes one line before the next');
  assert.ok(cardAt - heard[7].clock >= seconds('caught') * 1000, 'the ending waits for her last line');
  assert.deepEqual(errors, []);
  console.log("ok   Mummy's voice in the game");
} finally {
  await browser.close();
  server.close();
}
