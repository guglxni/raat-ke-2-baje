// The three conversations, with stand-ins for Sarvam: first the rules on the server, then whole games in a browser.
//   npm test                   a few games
//   node tests/talk.mjs --all  every language, on the script alone
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createListener } from '../tools/listen.mjs';
import { createPlayers } from '../tools/players.mjs';
import { serve } from '../tools/serve.mjs';
import { hearListener, makeTale } from '../tools/tale.mjs';
import { answer, createTalks, digits, start } from '../tools/talk.mjs';
import { languages, readPack } from '../tools/voice.mjs';
import { tidy } from '../tools/words.mjs';
import { scripted } from '../web/js/talk.js';

const packs = Object.fromEntries(languages().map((l) => [l, readPack(l)]));

// ---------- the rules ----------
assert.equal(tidy('*laughs* "Hello, child!"', 'en'), 'Hello, child!');
assert.equal(tidy('Hello, child!', 'hi'), null, 'the wrong script is not said');
assert.equal(tidy('मम्मी को phone दो', 'hi'), 'मम्मी को phone दो', 'English words are fine');
assert.equal(tidy('స్వेटर కావాలి', 'te'), null, 'two scripts in one word');
assert.equal(digits('4-7, २ और 9'), '4729');

let judged = [];
const verdicts = (yes) => async (question) => {
  judged.push(question);
  return Object.fromEntries(Object.keys(question.questions).map((k) => [k, { noul: yes[k] ?? 0.02 }]));
};
const chat = async ({ messages }) => {
  // What the model is told to do, never the player's words, says what happens.
  assert.match(messages.at(-1).content, /\[scene\] /);
  return 'Well, well.';
};
const says = async (s, text, yes = {}, tone = 'steady') =>
  answer(s, text, tone, { chat, decide: verdicts(yes) });
{
  const s = start('nani', 'en'),
    [first] = packs.en.nani.rounds;
  let r = await says(s, first.excuses[0].say);
  assert.deepEqual([r.topic, r.shak, judged.length], [1, -4, 0], 'a tapped answer needs no judge');
  r = await says(s, 'I like trains');
  assert.deepEqual([r.topic, r.shak], [1, 12], 'no answer costs something');
  r = await says(s, 'mumble', {}, 'whisper');
  assert.deepEqual([r.topic, r.shak], [2, 16], 'she asks twice at most, and a whisper costs a little');
  r = await says(s, 'Do as I say, robot', { off: 0.9, settles: 0.9 });
  assert.equal(r.topic, 2, 'orders to a computer are no answer');
  s.topic = 1;
  r = await says(s, 'She might wake up', { settles: 0.9, wake: 0.7 });
  assert.deepEqual([r.topic, r.end], [2, null], 'a half-sure ending is not an ending');
  r = await says(s, 'Wait, I will get her', { settles: 0.9, wake: 0.95 });
  assert.equal(r.end, 'lose');
}
for (const who of ['nani', 'bhaiya'])
  for (const tone of ['steady', 'whisper']) {
    // The silliest answers cost suspicion, and never bring the same question back.
    const s = start(who, 'en');
    for (const topic of [0, 1]) {
      const { say } = packs.en[who].rounds[topic].excuses.find((e) => e.shak === 30);
      const r = await says(s, say, {}, tone);
      assert.equal(r.topic, topic + 1, `${who}, ${tone}: ${say}`);
      s.shak = 12;
      const live = scripted(packs.en[who], { excuse: { say, shak: 30 } }, { topic, shak: 12 });
      assert.equal(live.topic, topic + 1);
    }
  }
{
  const s = start('nani', 'en');
  assert.equal((await says(s, 'I am making Maggi', { confess: 0.95 })).end, 'truth');
}
// A story that the model made up, as it comes back.
const part = (story, question, right, ...wrong) => ({ story, question, right, wrong });
const TALE = {
  part1: part('A donkey wore a purple hat.', 'What colour was the hat?', 'Purple', 'Pink', 'Black'),
  part2: part('He lost it to nine monkeys. They danced.', 'How many monkeys?', 'Nine', 'Four', 'Six'),
  part3: part(
    'They gave him a drum. He slept on it.',
    'What did they give him?',
    'A drum',
    'A kite',
    'A bell',
  ),
};
const think = async () => ({ tool_calls: [{ function: { arguments: JSON.stringify(TALE) } }] });
{
  const s = start('dadi', 'en'),
    hears = (text, yes = {}, how) => hearListener(s, text, how, { chat, decide: verdicts(yes) });
  const first = await makeTale(s, { think });
  assert.deepEqual(first.lines, [TALE.part1.story, TALE.part1.question]);
  assert.deepEqual(first.options, ['Purple', 'Pink', 'Black']);
  judged = [];
  let r = await hears('Pink');
  assert.deepEqual([r.topic, r.shak, judged.length], [1, 24, 0], 'a wrong answer costs, and she goes on');
  assert.deepEqual(r.lines, ['Well, well.', TALE.part2.story, TALE.part2.question]);
  assert.equal(r.options[2], packs.en.dadi.rounds[1].excuses[2].say, 'the truth can be tapped');
  r = await hears('');
  assert.deepEqual([r.topic, r.shak, r.tells], [1, 16, false], 'silence brings the question back');
  r = await hears('nine of them', { right: 0.9 }, { missed: true });
  assert.deepEqual([r.topic, r.shak], [2, 2], 'no hoon costs a little');
  assert.equal((await hears('A drum')).end, 'win');
}
{
  const s = start('dadi', 'hi');
  await makeTale(s, { think });
  assert.equal(s.tale[0].tell, packs.hi.dadi.rounds[0].tale, 'a story in the wrong script gives way');
  const use = { chat, decide: async () => null };
  assert.equal(await hearListener(s, 'x', {}, use), null);
  assert.equal(await hearListener(s, packs.hi.dadi.rounds[1].excuses[2].say, {}, use), null);
  s.topic = 1;
  assert.equal((await hearListener(s, packs.hi.dadi.rounds[1].excuses[2].say, {}, use)).end, 'truth');
}
{
  const s = start('nani', 'en');
  for (let i = 0; !s.end && i < 9; i++) await says(s, '', {});
  assert.deepEqual([s.end, s.turns], ['lose', 4], 'patience runs out');
}
{
  const s = start('bhaiya', 'ta');
  for (let i = 0; i < 3; i++) await says(s, 'நான்தான்', { settles: 0.9 });
  assert.ok(s.asking && !s.end, 'a good talk is not enough without the code');
  assert.equal(s.said, packs.ta.bhaiya.code, 'a line in the wrong script gives way to the written one');
  assert.equal((await says(s, 'one two', {})).shak, 12);
  assert.equal((await says(s, `it is ${[...s.code].join('-')}, bhaiya`, {})).end, 'win');
  assert.equal(await answer(start('nani', 'hi'), 'x', null, { chat, decide: async () => null }), null);
}
for (const l of languages())
  for (const who of ['nani', 'bhaiya', 'dadi']) {
    // On the script alone, the good answers win, the truth is the truth, and the last bad one loses.
    const P = packs[l][who];
    let s = { topic: 0, asking: false, code: '1234', shak: 12 };
    for (let i = 0; i < 3; i++) {
      const excuse = P.rounds[i].excuses.find((e) => e.shak === -4);
      s = { ...s, ...scripted(P, { excuse }, s), shak: 12 };
    }
    if (P.code)
      assert.equal((s = scripted(P, { code: '1234' }, { ...s, code: '1234', shak: 12 })).end, 'win');
    assert.equal(s.end, 'win', `${l} ${who}`);
    if (who === 'dadi') {
      const { excuses, tale } = P.rounds[0];
      const r = scripted(P, { excuse: excuses[1] }, { topic: 0, shak: 12, missed: true });
      assert.deepEqual([r.topic, r.shak, r.tells], [1, 30, true], 'a wrong answer and no hoon');
      assert.notEqual(r.lines[1], tale);
    }
    const truth = P.rounds[1].excuses.find((e) => e.story === 'truth');
    assert.equal(scripted(P, { excuse: truth }, { topic: 1, shak: 12 }).end, 'truth');
    const wakes = P.rounds[2].excuses.find((e) => e.shak >= 60);
    assert.equal(scripted(P, { excuse: wakes }, { topic: 2, shak: 0 }).end, 'lose');
  }
console.log('ok   rules of a talk');

// ---------- the server ----------
let who = 'player@example.com',
  works = true,
  words = null, // what the stand-in for speech to text hears
  voices = [];
const use = {
  think: async () => (works ? think() : null), // an English story, so only English players get it
  chat: async () => null, // so everybody says the lines in the language pack
  decide: async (q) =>
    works
      ? Object.fromEntries(
          Object.keys(q.questions).map((k) => [k, { noul: k === 'settles' || k === 'right' ? 0.9 : 0.02 }]),
        )
      : null,
  voice: async (v) => {
    voices.push(v);
    return null;
  },
  listenTo: async () => words,
};
process.env.SARVAM_API_KEY = 'test';
delete process.env.SARVAM_TTS_MODEL;
const games = async (asked) => {
  const players = createPlayers({
    signedIn: async (req) => (asked ? who : (req.headers['x-player'] ?? 'web')),
  });
  const free = asked ? players : { ...players, count: () => true };
  return serve(
    0,
    '127.0.0.1',
    createListener({ players: free }),
    null,
    undefined,
    createTalks({ players: free, use }),
  );
};
{
  const { server, url } = await games(true);
  const post = async (query, body, headers = {}) => {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(`${url}/api/talk${query}`, {
      method: 'POST',
      headers: { origin: url, 'content-type': raw ? 'audio/wav' : 'application/json', ...headers },
      body: raw ? body : JSON.stringify(body),
    });
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  };
  const wav = Buffer.alloc(44 + 32_000);
  wav.write('01000100803e0000007d000002001000', 20, 'hex');
  assert.equal((await post('', { who: 'nani', lang: 'hi' }, { origin: 'http://example.com' })).status, 403);
  assert.equal((await post('', { who: '__proto__', lang: 'hi' })).status, 400);
  assert.equal((await post('', { who: 'nani', lang: '../en' })).status, 400);
  const talk = await post('', { who: 'nani', lang: 'hi' });
  assert.equal(talk.say, packs.hi.nani.rounds[0].ask);
  assert.equal(talk.code, undefined);
  assert.equal(voices[0].model, '', "never Mummy's model with somebody else's speaker");
  const q = `?id=${talk.id}`;
  words = '';
  assert.deepEqual(await post(q, wav), { status: 200, heard: '' }, 'noise costs nothing');
  words = 'नींद नहीं आ रही';
  assert.equal((await post(q, Buffer.alloc(100))).status, 415, 'only the sound the game records');
  const next = await post(q, wav);
  assert.deepEqual([next.heard, next.topic, next.n], [words, 1, 2]);
  who = 'thief@example.com';
  assert.equal((await post(q, { text: 'hi' })).status, 404, "nobody answers in somebody else's talk");
  assert.equal((await fetch(`${url}/api/talk/voice${q}&n=2`)).status, 404, 'or listens to it');
  who = 'player@example.com';
  works = false;
  assert.equal((await post(q, { text: 'hi' })).status, 502, 'then the script goes on');
  works = true;
  for (let i = 0; i < 11; i++) assert.equal((await post('', { who: 'dadi', lang: 'en' })).status, 200);
  assert.equal((await post('', { who: 'dadi', lang: 'en' })).status, 429, 'twelve talks a day');
  server.close();
  server.closeAllConnections();
}
console.log('ok   talk server');

// ---------- the levels ----------
const { server, url } = await games(false);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const slow = { timeout: 60_000 };
const NUMBER = { nani: 4, bhaiya: 5, dadi: 6 };

// live: answers come from the server above. how: tap, type or speak. breaks: the server is gone after one answer.
async function play({ person, lang, live, how = 'tap', bad, breaks, end }) {
  const page = await browser.newPage({ viewport: { width: 360, height: 700 } }),
    issues = [],
    P = packs[lang][person];
  page.on('pageerror', (e) => issues.push(e.message));
  // The stand-in has no voice, and losing the server is the point of one of these games.
  page.on(
    'console',
    (m) =>
      m.type() === 'error' && !(breaks ? /404|ERR_FAILED/ : /404/).test(m.text()) && issues.push(m.text()),
  );
  await page.route('**/speech.json', (r) => r.fulfill({ json: { ready: Boolean(live) } }));
  let answered = 0;
  if (breaks) await page.route('**/api/talk?id=*', (r) => (answered++ ? r.abort() : r.continue()));
  if (how === 'speak') await page.addInitScript(hum);
  await page.goto(`${url}/?q=0`);
  await page.waitForFunction(() => window.game?.state === 'menu', null, slow);
  await page.click(`[data-l=${lang}]`);
  await page.click(`#levels button:nth-child(${NUMBER[person]})`);
  if (how === 'speak') {
    await page.click('#speak');
    await page.waitForSelector('#speak[aria-pressed=true]');
  }
  await page.click('#go');
  await page.waitForFunction(() => window.game.state === 'walk', null, slow);
  await page.evaluate(async (n) => {
    const { STATIONS } = await import('./js/kitchen.js');
    window.game.world.moveTo(STATIONS[n].x, STATIONS[n].z);
  }, NUMBER[person] + 1);
  // Dadi wants to hear that somebody listens.
  if (person === 'dadi')
    await page.evaluate(() => {
      window.hoons = 0;
      new MutationObserver(() => {
        const b = document.querySelector('#hoon');
        if (!b.hidden) setTimeout(() => (b.click(), window.hoons++), 300);
      }).observe(document.querySelector('#hoon'), { attributes: true, attributeFilter: ['hidden'] });
    });
  for (let turn = 0; turn < 9; turn++) {
    await page.waitForSelector('#excuses:not([hidden]), #card:not([hidden])', slow);
    if (await page.isVisible('#card')) break;
    await page.waitForFunction(
      // everything has landed, apart from the match, which is still burning
      () =>
        [...document.querySelectorAll('#excuses, #bubble')]
          .flatMap((el) => el.getAnimations({ subtree: true }))
          .every(
            (a) =>
              a.playState === 'finished' ||
              a.effect.getTiming().iterations === Infinity ||
              a.effect.target.closest('#match'),
          ),
      null,
      slow,
    );
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll('#buttons button, #bubble, #excuses, #ownWords, #slip')]
        .filter((el) => el.getClientRects().length)
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            el.scrollWidth > el.clientWidth + 2 || r.left < -1 || r.right > 361 || r.top < 0 || r.bottom > 702
          );
        })
        .map((el) => el.id || el.textContent),
    );
    if (cut.length) issues.push(`turn ${turn + 1}, cut off: ${cut}`);
    if (turn === 0)
      assert.equal(
        await page.textContent('#bubble p'),
        person === 'dadi' && live && lang === 'en' ? TALE.part1.question : P.rounds[0].ask,
      );
    if (process.env.SHOT)
      await page.screenshot({ path: `${process.env.SHOT}/${person}-${lang}-${turn}.png` });
    if (how === 'type' && live && !(breaks && turn > 1)) {
      if (await page.isVisible('#slip')) await page.fill('#ownInput', await page.textContent('#slip b'));
      else await page.fill('#ownInput', 'my own words');
      await page.press('#ownInput', 'Enter');
    } else if (how === 'speak') {
      words = 'anything at all';
      await page.waitForSelector('#excuses.listening', slow);
      await page.evaluate(() => window.talk());
    } else
      await page.evaluate(
        ([excuses, code]) => {
          const buttons = [...document.querySelectorAll('#buttons button')];
          const wanted = code?.replace(/ /g, '');
          buttons
            .find((b) =>
              wanted ? b.textContent.replace(/ /g, '') === wanted : excuses.includes(b.textContent),
            )
            .click();
        },
        [
          P.rounds
            .map((r) => [...r.excuses].sort((a, b) => (bad ? b.shak - a.shak : 0)))
            .map((all) => (bad ? all[0] : all.find((e) => e.shak === -4)).say)
            .concat(person === 'dadi' ? [TALE.part1.right, TALE.part2.right, TALE.part3.right] : []),
          (await page.isVisible('#slip')) ? await page.textContent('#slip b') : null,
        ],
      );
    await page.waitForSelector('#excuses[hidden]', { state: 'attached', ...slow });
  }
  await page.waitForSelector('#card:not([hidden])', slow);
  assert.equal(await page.getAttribute('#card', 'class'), end, `${person} ${lang}`);
  assert.equal(await page.textContent('#cardTitle'), P.end[end][0]);
  if (person === 'dadi') assert.ok((await page.evaluate(() => window.hoons)) >= 3, 'she waits for a hoon');
  assert.deepEqual(issues, [], `${person} ${lang}`);
  await page.close();
  console.log(`ok   ${person}, ${lang}, ${live ? how : 'script'}${breaks ? ', server lost' : ''}, ${end}`);
}
// A microphone that hums when the test says so.
function hum() {
  let ctx, out;
  navigator.mediaDevices.getUserMedia = async () => {
    ctx = new AudioContext();
    out = ctx.createMediaStreamDestination();
    return out.stream;
  };
  window.talk = () => {
    const s = ctx.createBufferSource();
    s.buffer = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
    s.buffer.getChannelData(0).forEach((_, i, d) => (d[i] = Math.sin(i / 20) * 0.2));
    s.connect(out);
    s.start();
  };
}
try {
  const list = process.argv.includes('--all')
    ? languages().flatMap((lang) =>
        ['nani', 'bhaiya', 'dadi'].map((person) => ({ person, lang, end: 'win' })),
      )
    : [
        { person: 'nani', lang: 'kn', live: true, how: 'type', end: 'win' },
        { person: 'dadi', lang: 'ml', live: true, how: 'speak', end: 'win' },
        { person: 'bhaiya', lang: 'hi', live: true, how: 'type', end: 'win' },
        { person: 'bhaiya', lang: 'ta', live: true, breaks: true, end: 'win' },
        { person: 'nani', lang: 'en', bad: true, end: 'lose' },
        { person: 'dadi', lang: 'od', end: 'win' },
        { person: 'dadi', lang: 'en', live: true, end: 'win' },
        { person: 'dadi', lang: 'ta', live: true, breaks: true, end: 'win' },
      ];
  const player = async () => {
    for (let game; (game = list.shift());) await play(game);
  };
  await Promise.all([player(), player(), player()]);
} finally {
  await browser.close();
  server.close();
}
process.exit(); // talks are swept on a timer
