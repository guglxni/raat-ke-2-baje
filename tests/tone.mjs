// Checks the tone judge on real speech: one of Mummy's recorded lines in every language, played to it plain,
// from far away, whispered, shouted and full of gaps. The last three are made from the plain line by code.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { languages } from '../tools/voice.mjs';

const { server, url } = await serve(0);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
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
} finally {
  await browser.close();
  server.close();
}
