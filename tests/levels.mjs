// Plays the two later levels in a real browser, with a stand-in for Sarvam. No key, no network calls.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { makeClues } from '../tools/clues.mjs';
import { createListener } from '../tools/listen.mjs';
import { readNote } from '../tools/note.mjs';
import { createPlayers } from '../tools/players.mjs';
import { respell } from '../tools/script.mjs';
import { serve } from '../tools/serve.mjs';
import { match } from '../web/js/match.js';
import { languages, readPack } from '../tools/voice.mjs';

// ---------- the clue maker ----------
let calls = 0;
const spell = async (text, from, to) => {
  assert.ok(from === 'en-IN' || to === 'en-IN', 'Sarvam only goes to and from English');
  calls++;
  return `${to}<${text}>`;
};
const clues = await makeClues(spell);
assert.equal(clues.hi.mr, undefined, 'one script needs no clue');
assert.equal(clues.hi.en.text, `hi-IN<${readPack('en').rounds[1].ask}>`);
assert.equal(clues.en.ta.text, `en-IN<${readPack('ta').rounds[1].ask}>`);
assert.equal(respell('இந்த', 'ta', 'hi'), 'इंदा');
assert.equal(respell('क्या', 'hi', 'pa'), 'ਕਿਆ');
assert.equal(respell('रात', 'hi', 'kn'), 'ರಾತ್');
// Every respelled clue uses the player's letters and nobody else's.
const LETTERS = {
  hi: 'Devanagari',
  mr: 'Devanagari',
  bn: 'Bengali',
  pa: 'Gurmukhi',
  gu: 'Gujarati',
  od: 'Oriya',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
};
for (const [you, name] of Object.entries(LETTERS))
  for (const her of Object.keys(LETTERS))
    if (clues[you][her])
      assert.match(
        clues[you][her].text,
        new RegExp(`^(?:[\\p{Script=${name}} ?.,!]|\\p{M})+$`, 'u'),
        `${her} for ${you}`,
      );
assert.ok(languages().every((l) => Object.keys(clues[l]).length >= 9));
calls = 0;
await makeClues(spell, clues);
assert.equal(calls, 0, 'nothing is made twice');
console.log('ok   clues');

// ---------- saying a language's name ----------
for (const l of languages()) {
  const names = Object.values(readPack(l).langs);
  for (const name of names)
    for (const [j, a] of names.entries())
      for (const b of names.slice(j + 1))
        if (a !== name && b !== name) {
          const hit = match([a, name, b], name);
          assert.ok(hit?.sure && hit.index === 1, `${l}: "${name}" is not told apart from ${a} and ${b}`);
        }
}
console.log('ok   spoken language names');

// ---------- the note reader ----------
const answers = {}; // language name -> what the stand-in reads, so games can run side by side
let answer = { choice: 'truth', probabilities: { truth: 0.9 } };
const sent = [];
const call = async (url, { headers, body }) => {
  sent.push({ url, headers, body: JSON.parse(body) });
  const { state } = JSON.parse(body);
  const known = Object.keys(answers).find((name) => state.includes(`in ${name},`));
  return { ok: true, json: async () => ({ answers: { story: answers[known] ?? answer } }) };
};
const note = { key: 'stand-in', call };
assert.equal(await readNote({ image: 'x', lang: 'od' }, note), 'truth');
answer = { choice: 'cat', probabilities: { cat: 0.4 } };
assert.equal(await readNote({ image: 'x', lang: 'hi' }, note), null, 'a guess does not count');
assert.equal(await readNote({ image: 'x', lang: 'hi' }, { key: '', call }), null, 'no key, no call');
assert.equal(sent.length, 2);

const { server, url } = await serve(
  0,
  '127.0.0.1',
  createListener({ players: createPlayers({ signedIn: async () => 'player@example.com' }) }),
  { handle: () => assert.fail('nobody signs in here') }, // signed in already, as online
  note,
);
const post = (origin, body) =>
  fetch(`${url}/api/note`, { method: 'POST', headers: { origin }, body: JSON.stringify(body) });
assert.equal((await post('http://example.com', {})).status, 403, 'other sites are refused');
assert.equal((await post(url, { image: 'http://example.com/a.jpg', lang: 'hi' })).status, 400);
assert.equal(sent.length, 2);
console.log('ok   note reader');

// ---------- the levels ----------
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const slow = { timeout: 40_000 };
async function open(lang, level, spoken) {
  const page = await browser.newPage({ viewport: { width: 360, height: 700 } });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.route('**/clues.json', (r) => r.fulfill({ json: clues }));
  if (spoken) await microphone(page);
  await page.goto(`${url}/?q=0`);
  await page.waitForFunction(() => window.game?.state === 'menu', null, slow);
  await page.click(`[data-l=${lang}]`);
  await page.click(`#levels button:nth-child(${level})`);
  if (spoken) {
    await page.click('#speak');
    await page.waitForSelector('#speak[aria-pressed=true]');
  }
  await fits(page, 'menu');
  await page.click('#go');
  await page.waitForFunction(() => window.game.state === 'walk', null, slow);
  await page.evaluate(async (n) => {
    const { STATIONS } = await import('./js/kitchen.js');
    window.game.world.moveTo(STATIONS[n].x, STATIONS[n].z);
  }, level + 1);
  return page;
}
// A silent microphone that hums when the test says so, and a server that hears page.words in it.
async function microphone(page) {
  await page.addInitScript(() => {
    // The live connection fails, so the game goes clip by clip.
    window.WebSocket = class {
      static OPEN = 1;
      constructor() {
        setTimeout(() => this.onclose?.());
      }
      close() {}
    };
    let ctx, out;
    navigator.mediaDevices.getUserMedia = async () => {
      ctx = new AudioContext();
      out = ctx.createMediaStreamDestination();
      return out.stream;
    };
    window.talk = () => {
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
      const d = s.buffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.sin(i / 20) * 0.2;
      s.connect(out);
      s.start();
    };
  });
  await page.route('**/speech.json', (r) => r.fulfill({ json: { ready: true } }));
  await page.route('**/listen?*', (r) => r.fulfill({ json: { text: page.words } }));
}
async function fits(page, when) {
  await page.waitForFunction(
    // everything has landed, apart from the match, which is still burning
    () =>
      document
        .getAnimations()
        .every(
          (a) =>
            a.playState === 'finished' ||
            a.effect.getTiming().iterations === Infinity ||
            !a.effect.target?.closest('#excuses, #chit, #card, #bubble') ||
            a.effect.target.closest('#match'),
        ),
    null,
    slow,
  );
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll('#levels button, #buttons button, #chit, #chit button, #bubble')]
      .filter((el) => !el.closest('[hidden]'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const outside = !el.closest('#card') && r.bottom > innerHeight + 2;
        return el.scrollWidth > el.clientWidth + 2 || r.left < -1 || r.right > innerWidth + 1 || outside;
      })
      .map((el) => el.id || el.textContent),
  );
  assert.deepEqual(bad, [], `${when}: cut off`);
}
const ending = async (page, kind) => {
  await page.waitForSelector('#card:not([hidden])', slow);
  assert.equal(await page.getAttribute('#card', 'class'), kind);
  assert.deepEqual(page.errors, []);
};
const packs = Object.fromEntries(languages().map((l) => [l, readPack(l)]));

async function neighbours(lang, right, spoken = false) {
  const page = await open(lang, 2, spoken);
  // Whose voice is asked for tells the test which languages are calling.
  await page.waitForSelector('#excuses:not([hidden])', slow);
  let shown = null;
  for (let i = 0; i < (right ? 3 : 2); i++) {
    await page.waitForSelector('#excuses:not([hidden])', slow);
    if (i === 0) shown = await page.textContent('#bubble p');
    await fits(page, `neighbour ${i + 1}`);
    const options = await page.$$eval('#buttons button', (b) => b.map((x) => x.dataset.s));
    assert.equal(options.length, 3);
    assert.ok(!options.includes(lang), 'your own language is never the question');
    const her = await page.evaluate(() => window.game.her);
    assert.ok(options.includes(her));
    if (i === 0) assert.equal(shown, packs[her].rounds[0].ask, 'first she speaks in her own script');
    if (i === 1)
      assert.equal(await page.textContent('#bubble p'), clues[lang][her]?.text ?? packs[her].rounds[1].ask);
    const pick = right ? her : options.find((o) => o !== her);
    if (spoken) {
      page.words = packs[lang].langs[pick];
      await page.waitForSelector('#excuses.listening', slow);
      await page.evaluate(() => window.talk()); // a miss shows up as the wrong ending
    } else await page.evaluate((s) => document.querySelector(`#buttons [data-s=${s}]`).click(), pick);
    await page.waitForSelector('#excuses[hidden]', { state: 'attached', ...slow });
    await fits(page, 'your answer');
  }
  await ending(page, right ? 'win' : 'lose');
  if (right) assert.equal(await page.textContent('#go'), packs[lang].levels.next);
  await page.close();
  console.log(`ok   neighbours, ${lang}, ${spoken ? 'spoken, ' : ''}${right ? 'win' : 'lose'}`);
}
async function fridge(lang, reads, pick, kind) {
  const name = packs.en.langs[lang];
  answers[name] = reads
    ? { choice: reads, probabilities: { [reads]: 0.9 } }
    : { choice: 'unclear', probabilities: {} };
  const page = await open(lang, 3);
  await page.waitForSelector('#chit:not([hidden])', slow);
  await fits(page, 'paper');
  await page.click('#stick');
  assert.ok(await page.isVisible('#chit'), 'a blank note stays on the table');
  const box = await page.locator('#paper').boundingBox();
  await page.mouse.move(box.x + 40, box.y + 60);
  await page.mouse.down();
  for (let i = 1; i < 12; i++) await page.mouse.move(box.x + 40 + i * 20, box.y + 60 + (i % 2) * 50);
  await page.mouse.up();
  await page.click('#stick');
  if (pick) {
    await page.waitForSelector('#excuses:not([hidden])', slow);
    await fits(page, 'she cannot read it');
    await page.evaluate((s) => document.querySelector(`#buttons [data-s=${s}]`).click(), pick);
  }
  await ending(page, kind);
  assert.ok(await page.isVisible('#picture'), 'the ending shows your note');
  const mine = sent.findLast((c) => c.body.state.includes(`in ${name},`));
  assert.match(mine.body.images[0], /^data:image\/jpeg;base64,/);
  await page.close();
  console.log(`ok   note, ${lang}, ${reads ?? 'unreadable'}, ${kind}`);
}
try {
  const games = process.argv.includes('--all')
    ? languages().flatMap((l) => [() => neighbours(l, true), () => fridge(l, null, 'water', 'win')])
    : [
        () => neighbours('hi', true),
        () => neighbours('en', false),
        () => neighbours('kn', true, true),
        () => fridge('ta', 'truth', null, 'truth'),
        () => fridge('ml', null, 'cat', 'lose'),
      ];
  const player = async () => {
    for (let play; (play = games.shift());) await play();
  };
  await Promise.all([player(), player(), player(), player()]);
} finally {
  await browser.close();
  server.close();
}
