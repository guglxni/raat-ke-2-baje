// Checks the score, its picture and the links that dare a friend.
//   npm run test:score              SHOT=folder keeps the pictures, SHOT_Q=2 with full light
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../tools/serve.mjs';
import { languages, readPack } from '../tools/voice.mjs';
import { lastWords, readDare, scoreOf } from '../web/js/score.js';

const langs = languages();
const packs = Object.fromEntries(langs.map((l) => [l, readPack(l)]));

// ---------- rules ----------
assert.deepEqual(readDare('?beat=82&level=4&lang=ta', 6, langs), { score: 82, level: 3, lang: 'ta' });
assert.deepEqual(readDare('?beat=0&level=1&lang=xx', 6, langs), { score: 0, level: 0, lang: null });
for (const bad of [
  '',
  '?beat=101&level=1',
  '?beat=82',
  '?beat=82&level=7',
  '?beat=82&level=0',
  '?beat=<b>&level=1',
])
  assert.equal(readDare(bad, 6, langs), null, bad);
assert.deepEqual(
  [scoreOf(40), scoreOf(-3), scoreOf(75, true), scoreOf(12, true), scoreOf(120, true)],
  [60, 100, 25, 25, 0],
);
assert.deepEqual(
  lastWords(
    [
      ['cat', 'a', 'b'],
      ['water', 'c', 'd'],
    ],
    'You',
  ),
  { me: 'c', her: 'd' },
);
const scene = {
  lines: [
    ['Aunty', 'x'],
    ['You', 'y'],
    ['Aunty', 'z'],
    ['Group', 'w'],
  ],
};
assert.deepEqual(lastWords([scene], 'You'), { me: 'y', her: 'z' });
assert.deepEqual(lastWords([{ lines: [['Aunty', 'x']] }], 'You'), { me: '', her: 'x' });
assert.equal(lastWords([], 'You'), null);
for (const l of langs)
  for (const k of ['dare', 'won', 'tie', 'lost'])
    assert.ok(packs[l].share[k].includes('{score}'), `${l}: share.${k} names the score`);
console.log('ok   scores and links');

// ---------- what a chat shows for a link ----------
const { server, url } = await serve(0);
const page = async (path) => (await fetch(url + path)).text();
const title = (html) => html.match(/property="og:title" content="([^"]*)"/)[1];
const plain = await page('/');
assert.equal(
  title(await page('/?beat=82&level=4&lang=ta')),
  `${packs.ta.ui.title} · ${packs.ta.share.dare.replace('{score}', 82)}`,
);
for (const bad of ['/?beat=<script>&lang=ta', '/?beat=999', '/?beat=8&lang=../x', '/?beat=8&lang=zz'])
  assert.ok(
    [title(plain), `${packs.hi.ui.title} · ${packs.hi.share.dare.replace('{score}', 8)}`].includes(
      title(await page(bad)),
    ),
    bad,
  );
assert.equal((await fetch(`${url}/share.jpg`)).headers.get('content-type'), 'image/jpeg');
console.log('ok   link previews');

// ---------- games ----------
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const slow = { timeout: 120_000 };
const Q = process.env.SHOT_Q || 0;
const STATIONS = [[0, 1, 2], [3], [4], [5], [6], [7]];

// Plays a level with a dare to its end. pick() chooses one of the answers on screen.
async function play({ lang, level, beat, pick, kind, says }) {
  const p = await browser.newPage({ viewport: { width: 360, height: 700 } });
  const L = packs[lang],
    errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // A phone that can share, and a clipboard that we can read.
  await p.addInitScript(() => {
    window.shared = [];
    navigator.canShare = () => true;
    navigator.share = async (d) =>
      shared.push({ text: d.text, name: d.files[0].name, size: d.files[0].size });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => (window.copied = t) } });
  });
  await p.goto(`${url}/?beat=${beat}&level=${level + 1}&lang=${lang}&q=${Q}`);
  await p.waitForFunction(() => window.game?.state === 'menu', null, slow);
  const put = (key) => L.share[key].replace('{score}', beat);
  assert.equal(await p.getAttribute('html', 'lang'), L.code, 'the friend gets the same language');
  assert.equal(await p.getAttribute(`#levels button:nth-child(${level + 1})`, 'aria-pressed'), 'true');
  assert.equal(await p.textContent('#dare'), put('dare'));
  await p.click(`#levels button:nth-child(${level ? 1 : 2})`);
  assert.ok(!(await p.isVisible('#dare')), 'the dare is for one level only');
  await p.click(`#levels button:nth-child(${level + 1})`);
  await p.click('#go');
  await p.waitForFunction(() => window.game.state === 'walk', null, slow);
  let stop = 0;
  for (;;) {
    await p.waitForFunction(
      () =>
        !document.querySelector('#card').hidden ||
        !document.querySelector('#chit').hidden ||
        !document.querySelector('#excuses').hidden ||
        !document.querySelector('#hoon').hidden ||
        window.game.state === 'walk',
      null,
      slow,
    );
    if (await p.isVisible('#card')) break;
    if (await p.isVisible('#hoon')) {
      await p.evaluate(() => document.querySelector('#hoon').click());
      await p.waitForTimeout(300);
    } else if (await p.isVisible('#chit')) {
      const b = await p.locator('#paper').boundingBox();
      await p.mouse.move(b.x + 40, b.y + 60);
      await p.mouse.down();
      for (let i = 1; i < 30; i++) await p.mouse.move(b.x + 40 + i * 7, b.y + 80 + Math.sin(i) * 35);
      await p.mouse.up();
      await p.click('#stick');
    } else if (await p.isVisible('#excuses')) {
      await p.evaluate((story) => {
        const all = [...document.querySelectorAll('#buttons button')];
        (all.find((b) => b.dataset.s === (story === 'her' ? window.game.her : story)) ?? all[0]).click();
      }, pick);
      await p.waitForSelector('#excuses[hidden]', { state: 'attached', ...slow });
    } else {
      await p.evaluate(
        async (n) => {
          const { STATIONS } = await import('./js/kitchen.js');
          window.game.world.moveTo(STATIONS[n].x, STATIONS[n].z);
        },
        STATIONS[level][Math.min(stop++, STATIONS[level].length - 1)],
      );
      await p.waitForFunction(() => window.game.state !== 'walk', null, slow);
    }
  }
  assert.equal(await p.getAttribute('#card', 'class'), kind);
  const score = Number(await p.textContent('#scoreNow'));
  assert.ok(kind === 'lose' ? score <= 25 : score > 25 && score <= 100, `${score} for ${kind}`);
  assert.equal(await p.textContent('#dare'), put(says));
  const fits = (id) => p.$eval(id, (el) => el.scrollWidth <= el.clientWidth);
  assert.ok((await fits('#card')) && (await fits('#score')), `${lang}: the score fits`);
  await p.waitForTimeout(800);
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/card-${lang}.png` });

  // The picture, in both shapes.
  const size = () => p.$eval('#scene', (c) => [c.width, c.height]);
  const before = await size();
  await p.click('#shareOpen');
  for (const [shape, height] of [
    ['post', 1350],
    ['story', 1920],
  ]) {
    await p.click(`#shape-${shape}`);
    await p.waitForSelector(`#shape-${shape}[aria-pressed=true]`);
    await p.waitForSelector('#shareSend:not([disabled])', slow);
    const [w, h, bytes, light] = await p.$eval('#sharePicture', async (img) => {
      await img.decode();
      const blob = await (await fetch(img.src)).blob(),
        c = new OffscreenCanvas(60, 60).getContext('2d');
      c.drawImage(img, 0, img.naturalHeight * 0.3, img.naturalWidth, img.naturalHeight * 0.15, 0, 0, 60, 60);
      const px = c.getImageData(0, 0, 60, 60).data;
      return [
        img.naturalWidth,
        img.naturalHeight,
        [...new Uint8Array(await blob.arrayBuffer())],
        px.reduce((a, b) => a + b, 0) / px.length - 64, // without the alpha
      ];
    });
    assert.deepEqual([w, h], [1080, height]);
    assert.ok(light > 12, `the room is in the picture (${light})`);
    if (process.env.SHOT) writeFileSync(`${process.env.SHOT}/${lang}-${shape}.jpg`, Buffer.from(bytes));
  }
  assert.deepEqual(await size(), before, 'the game has its own size again');
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/panel-${lang}.png` });
  assert.ok(await fits('#brag'), `${lang}: the panel fits`);
  const link = `${url}/?beat=${score}&level=${level + 1}&lang=${lang}`;
  await p.click('#shareSend');
  await p.click('#shareCopy');
  assert.equal(await p.textContent('#shareNote'), L.share.copied);
  const [sent, copied] = await p.evaluate(() => [window.shared[0], window.copied]);
  assert.equal(copied, link);
  assert.ok(sent.text.endsWith(link) && sent.name.endsWith('story.jpg') && sent.size > 50_000);
  const x = new URL(await p.getAttribute('#shareX', 'href')).searchParams;
  assert.equal(x.get('url'), link);
  assert.ok(x.get('text').includes(`${score}/100`) && x.get('text').includes(L.share.beat));
  assert.ok(new URL(await p.getAttribute('#shareWhatsApp', 'href')).searchParams.get('text').includes(link));
  await p.click('#shareClose');
  assert.ok(!(await p.isVisible('#brag')));
  assert.deepEqual(errors, []);
  await p.close();
  console.log(`ok   ${lang}, level ${level + 1}, ${kind}: ${score}`);
}
const GAMES = [
  { lang: 'hi', level: 0, beat: 90, pick: 'water', kind: 'win', says: 'lost' },
  { lang: 'en', level: 2, beat: 82, pick: 'cat', kind: 'lose', says: 'lost' },
  { lang: 'ml', level: 1, beat: 40, pick: 'her', kind: 'win', says: 'won' },
  { lang: 'ta', level: 3, beat: 100, pick: 'study', kind: 'win', says: 'tie' },
];
let failed = 0;
try {
  await Promise.all(
    GAMES.map((game) =>
      play(game).catch((e) => {
        failed++;
        console.log(`FAIL ${game.lang}  ${e.message}`);
      }),
    ),
  );
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
