// Checks the tone judge on real speech: one of Mummy's recorded lines in every language, played to it plain,
// from far away, whispered, shouted and full of gaps. The last three are made from the plain line by code.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { languages, readPack } from '../tools/voice.mjs';

// Plain: a buzz with a voice's pitch. Whisper: noise. Shout: the buzz, far too loud. Each after a silence.
const MIC = `
  export const openMic = async () => {}, closeMic = () => {};
  export function onAudio(callback) {
    const rate = 48000, x = new Float32Array(rate * 2);
    for (let i = rate / 2; i < x.length; i++) {
      const buzz = Math.sin(i * 0.029) + Math.sin(i * 0.058) / 2;
      x[i] = window.answer === 'whisper' ? Math.random() * 0.1 - 0.05 : buzz * (window.answer === 'shout' ? 0.6 : 0.1);
    }
    callback(x, rate);
    return () => {};
  }`;

const { server, url } = await serve(0);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage();
  await page.goto(`${url}/lang/en.json`); // any page from the server will do
  const got = await page.evaluate(async (langs) => {
    const { createTone, judge } = await import('/js/tone.js');
    const rate = 48000;
    const ctx = new OfflineAudioContext(1, 1, rate);
    const noise = () => Math.random() * 2 - 1;
    const mic = (x, gain) =>
      x.map((v) => Math.max(-1, Math.min(1, v * gain + noise() * Math.min(0.0015, gain / 100))));
    const whisper = (x) => {
      let loud = 0,
        last = 0;
      return x.map((v) => {
        loud += (Math.abs(v) - loud) * 0.003;
        const n = noise(),
          hiss = n - last;
        last = n;
        return hiss * loud;
      });
    };
    const gaps = (x) => {
      const word = rate * 0.45,
        gap = rate * 0.45,
        n = Math.ceil(x.length / word),
        out = new Float32Array(x.length + n * gap);
      for (let i = 0; i < n; i++) out.set(x.subarray(i * word, (i + 1) * word), i * (word + gap));
      return out;
    };
    const click = (x) => {
      const out = new Float32Array(x.length + rate * 2); // a key press, then two seconds of thinking
      out.fill(0.4, 100, 300);
      out.set(x, rate * 2);
      return out;
    };
    const hear = (x, usual) => {
      const t = createTone(rate);
      for (let i = 0; i < x.length; i += 2048) t.push(x.subarray(i, i + 2048));
      return judge(t.finish(), usual);
    };
    const all = {};
    for (const l of langs) {
      const bytes = await (await fetch(`/voice/${l}/1-water.mp3`)).arrayBuffer();
      const x = (await ctx.decodeAudioData(bytes)).getChannelData(0);
      all[l] = {
        plain: hear(mic(x, 0.5)),
        far: hear(mic(x, 0.08)),
        afterClick: hear(mic(click(x), 0.5)),
        whisper: hear(mic(whisper(x), 0.5)),
        gaps: hear(mic(gaps(x), 0.5)),
        overdriven: hear(mic(x, 5)),
        louderThanUsual: hear(mic(x, 0.5), -36),
        silence: hear(mic(new Float32Array(rate * 2), 1)),
      };
    }
    return all;
  }, languages());
  for (const lang of languages())
    assert.deepEqual(
      got[lang],
      {
        plain: 'steady',
        far: 'steady',
        afterClick: 'steady',
        whisper: 'whisper',
        gaps: 'shaky',
        overdriven: 'shout',
        louderThanUsual: 'shout',
        silence: null,
      },
      lang,
    );
  console.log(`ok   tone of voice in ${languages().length} languages`);

  // A whole game with a stand-in microphone. Every answer counts as spoken, and `answer` is what it heard.
  const game = await browser.newPage({ viewport: { width: 360, height: 700 } });
  const errors = [];
  game.on('pageerror', (e) => errors.push(e.message));
  const pack = readPack('en');
  for (const r of pack.rounds) for (const e of r.excuses) e.spoken = true;
  await game.route('**/lang/en.json', (r) => r.fulfill({ json: pack }));
  await game.route('**/js/mic.js', (r) => r.fulfill({ contentType: 'text/javascript', body: MIC }));
  await game.goto(`${url}/?q=0`);
  await game.waitForFunction(() => window.game?.state === 'menu', null, { timeout: 90_000 });
  await game.click('[data-l=en]');
  await game.click('#go');
  const shak = [];
  for (const [i, [story, voice]] of [
    ['water', 'plain'],
    ['water', 'whisper'],
    ['water', 'shout'],
  ].entries()) {
    await game.waitForFunction(() => window.game.state === 'walk', null, { timeout: 90_000 });
    await game.evaluate(
      async ([n, voice]) => {
        window.answer = voice;
        const { STATIONS } = await import('./js/kitchen.js');
        window.game.world.moveTo(STATIONS[n].x, STATIONS[n].z);
      },
      [i, voice],
    );
    await game.waitForSelector('#excuses:not([hidden])', { timeout: 90_000 });
    const before = await game.evaluate(() => window.game.shak);
    await game.evaluate((s) => document.querySelector(`#buttons [data-s=${s}]`).click(), story);
    await game.waitForFunction((b) => window.game.shak !== b, before, { timeout: 90_000 });
    shak.push((await game.evaluate(() => window.game.shak)) - before);
  }
  await game.waitForSelector('#card:not([hidden])', { timeout: 90_000 });
  assert.deepEqual(shak, [10 - 4, 8 + 4, 10 + 12], 'the tone moves her suspicion');
  const recap = await game.locator('#recap i').allTextContents();
  for (const [i, tone] of ['steady', 'whisper', 'shout'].entries())
    assert.ok(recap[i].startsWith(pack.tone[tone]), `she remarks on it: ${recap[i]}`);
  assert.deepEqual(errors, []);
  console.log('ok   tone of voice in the game');
} finally {
  await browser.close();
  server.close();
}
