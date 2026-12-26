// Plays the two later levels in a real browser, with a stand-in for Sarvam. No key, no network calls.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { makeClues } from '../tools/clues.mjs';
import { createListener } from '../tools/listen.mjs';
import { answer, investigate, judge } from '../tools/mummy.mjs';
import { AUNTIES, respond, wake, weigh } from '../tools/neighbours.mjs';
import { readNote, written } from '../tools/note.mjs';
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

// ---------- Mummy's understanding ----------
// The stand-in for Sarvam. Every language has its own answers, so games can run side by side.
process.env.SARVAM_API_KEY = 'test';
const minds = {}; // language name -> { reads, looks, is, says }
const sent = [];
const call = async (to, { headers, body }) => {
  const asked = JSON.parse(body);
  sent.push({ to, headers, body: asked });
  const mind = minds[Object.keys(minds).find((name) => body.includes(`${name}`))] ?? {};
  if (asked.images) return Response.json({ answers: { story: mind.looks } });
  if (asked.questions)
    return Response.json({
      answers: Object.fromEntries(
        Object.keys(asked.questions).map((q) => [q, { noul: mind.is?.includes(q) ? 0.9 : 0.1 }]),
      ),
    });
  // The agent looks at whatever is offered first, and then says her line.
  if (asked.tools && mind.says) {
    const looks = asked.tools.find((t) => t.function.name === 'look_at');
    const seen = asked.messages.at(-1).role === 'tool';
    return tools(
      looks && !seen
        ? ['look_at', { thing: looks.function.parameters.properties.thing.enum[0] }]
        : ['speak', { line: mind.says, headline: mind.headline }],
    );
  }
  const text = asked.messages?.[0].content[0].type === 'image_url' ? mind.reads : mind.says;
  if (asked.messages && text) return Response.json({ choices: [{ message: { content: text } }] });
  return new Response('', { status: 503 });
};
const tools = (...uses) =>
  Response.json({
    choices: [
      {
        message: {
          tool_calls: uses.map(([name, args], i) => ({
            id: `t${i}`,
            type: 'function',
            function: { name, arguments: JSON.stringify(args) },
          })),
        },
      },
    ],
  });
const ai = { call };
const looks = (story, sure) => ({ choice: story, probabilities: { [story]: sure } });
minds.Hindi = { reads: 'मोदी', looks: looks('unclear', 0.8), says: '"किसने खाया?"' };
assert.deepEqual(await readNote({ image: 'x', lang: 'hi' }, ai), { text: 'मोदी', looks: null });
const said = { text: 'मोदी', lang: 'hi', place: 'note' };
const verdict = await judge(said, ai);
assert.deepEqual([verdict.story, verdict.shak], ['own', 45], 'no story of the script, so not water');
assert.equal(await answer({ ...said, verdict }, ai), 'किसने खाया?', 'without the quotation marks');
minds.Hindi.is = ['cat'];
assert.equal((await judge(said, ai)).shak, 70, 'a cat costs what the language pack says');
assert.equal((await judge({ ...said, place: 'door' }, ai)).shak, 25);
minds.Hindi.is = ['holy'];
sent.length = 0;
await answer({ ...said, verdict: await judge(said, ai) }, ai);
assert.ok(!JSON.stringify(sent.at(-1).body).includes('मोदी'), 'a holy name does not reach her');
minds.Hindi.says = 'Who ate it?';
assert.equal(await answer({ ...said, verdict }, ai), null, 'an answer in English letters is not shown');
// The agent: her next moves come from a list, and we look at what she was told.
{
  const plays = [
    // Speaking and looking at once: she has to read what she found first.
    [
      ['look_at', { thing: 'cat' }],
      ['speak', { line: 'बिल्ली?', then: 'let_go' }],
    ],
    [['look_at', { thing: 'roof' }]],
    [['speak', { line: 'Which cat?' }]], // the wrong script
    [
      [
        'speak',
        {
          line: 'बिल्ली तो सो रही है, फिर कौन था?',
          then: 'ask_more',
          excuses: ['मैं भूखा था', 'चूहा था', 'भूत था'],
        },
      ],
    ],
  ];
  const seen = [];
  const plan = async (to, { body }) => {
    seen.push(JSON.parse(body));
    return tools(...plays.shift());
  };
  const steps = [];
  const turn = {
    game: 'g',
    text: 'बिल्ली थी',
    lang: 'hi',
    place: 'door',
    last: false,
    verdict: { story: 'cat' },
  };
  const end = await investigate(turn, (s) => steps.push(s), { call: plan });
  assert.deepEqual(end, {
    reply: 'बिल्ली तो सो रही है, फिर कौन था?',
    excuses: ['मैं भूखा था', 'चूहा था', 'भूत था'],
  });
  assert.deepEqual(steps, [{ look: 'cat' }], 'only things that are there');
  const things = (r) =>
    r.tools.find((t) => t.function.name === 'look_at').function.parameters.properties.thing.enum;
  assert.ok(
    things(seen[0]).includes('cat') && !things(seen[1]).includes('cat'),
    'never the same thing twice',
  );
  assert.equal(seen[3].tool_choice.function.name, 'speak', 'she has to come to an end');
  plays.push([['speak', { line: 'अच्छा?', then: 'ask_more', excuses: ['क', 'ख', 'ग'] }]]);
  const next = await investigate({ ...turn, last: true }, () => {}, { call: plan });
  assert.deepEqual(next, { reply: 'अच्छा?' }, 'no more questions when it is enough');
  assert.ok(seen.at(-1).messages.length > 6, 'she remembers the turn before');
  assert.equal(
    await investigate(turn, () => {}, { call: async () => new Response('', { status: 503 }) }),
    null,
  );
}
// The neighbours. This stand-in writes whatever script it is asked for.
{
  const asked = [];
  let yes = [];
  const say = { Tamil: 'என்ன சத்தம்?', Hindi: 'ये आवाज़ कैसी?' };
  const call = async (to, { body }) => {
    const q = JSON.parse(body);
    asked.push(q);
    if (q.questions)
      return Response.json({
        answers: Object.fromEntries(
          Object.keys(q.questions).map((k) => [k, { noul: yes.includes(k) ? 0.9 : 0.1 }]),
        ),
      });
    if (q.tools) {
      const { name, parameters } = q.tools[0].function;
      const text = name === 'child_says' ? say.Hindi : say.Tamil;
      const keys = Object.keys(parameters.properties);
      return tools([name, Object.fromEntries(keys.map((k, i) => [k, text + '!'.repeat(i)]))]);
    }
    const content = q.messages[0].content.startsWith('Translate') ? say.Hindi : say.Tamil;
    return Response.json({ choices: [{ message: { content } }] });
  };
  const g = { lang: 'hi', group: [], told: [], aunties: {}, cast: AUNTIES };
  const up = await wake(g, 'ta', { call });
  assert.deepEqual([up.line, up.meaning, up.answers.length], [say.Tamil, say.Hindi, 3]);
  const costs = async (...what) => {
    yes = what;
    const { kind, changed, shak } = await weigh(g, 'ta', 'हाँ', { call });
    return [kind, changed, shak];
  };
  assert.deepEqual(await costs('fine', 'sweet'), ['sweet', false, -10], 'what she loves is best');
  assert.deepEqual(await costs('fine', 'changed'), ['fine', false, -4], 'nobody has gossiped yet');
  assert.deepEqual(await costs(), ['poor', false, 12]);
  assert.deepEqual(await costs('fine', 'sweet', 'wake'), ['wake', false, 45]);
  const hers = await respond(g, 'ta', 'भूत था', { kind: 'fine' }, { call });
  assert.deepEqual([hers.line, await hers.yours], [say.Tamil, [say.Hindi, say.Hindi]]);
  assert.equal(g.group.length, 1);
  g.told.push('भूत था');
  assert.deepEqual(
    await costs('fine', 'excuse', 'changed'),
    ['fine', true, 8],
    'the group knows another story',
  );
  await wake(g, 'ta', { call });
  await respond(g, 'ta', 'बिल्ली थी', { kind: 'fine', changed: true }, { call });
  assert.ok(
    asked.some((q) => q.messages?.at(-1).content.includes(g.group[0])),
    'the next aunty reads the group',
  );
  assert.equal(await wake(g, 'ta', { call: async () => new Response('', { status: 503 }) }), null);
}
assert.ok(written('noodles ਖਾਧੇ', 'pa'));
assert.ok(!written('నోటిలో', 'kn'), 'the script of a neighbour');

const { server, url } = await serve(
  0,
  '127.0.0.1',
  createListener({ players: createPlayers({ signedIn: async () => 'player@example.com' }) }),
  { handle: () => assert.fail('nobody signs in here') }, // signed in already, as online
  ai,
);
const post = (origin, body) =>
  fetch(`${url}/api/mummy`, { method: 'POST', headers: { origin }, body: JSON.stringify(body) });
for (const body of [{ her: 'constructor' }, { lang: 'hi', her: 'hi' }, { her: 'ta', text: 'no game' }])
  assert.equal(
    (
      await fetch(`${url}/api/neighbour`, {
        method: 'POST',
        headers: { origin: url },
        body: JSON.stringify(body),
      })
    ).status,
    400,
  );
sent.length = 0;
assert.equal((await post('http://example.com', {})).status, 403, 'other sites are refused');
assert.equal((await post(url, { image: 'http://example.com/a.jpg', lang: 'hi' })).status, 400);
assert.equal((await post(url, { text: 'x', lang: 'constructor' })).status, 400);
assert.equal((await post(url, { lang: 'hi' })).status, 400, 'nothing was said');
assert.equal((await post(url, 'x'.repeat(500_000))).status, 413);
assert.equal(sent.length, 0);
delete minds.Hindi;
console.log('ok   what Mummy understands');

// ---------- the levels ----------
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const slow = { timeout: 40_000 };
async function open(lang, level, spoken, live) {
  const page = await browser.newPage({ viewport: { width: 360, height: 700 } });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.route('**/clues.json', (r) => r.fulfill({ json: clues }));
  if (spoken) await microphone(page);
  if (live) await page.route('**/api/neighbour', live);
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
  // Each neighbour's scene says who she was, what she meant and how it went.
  const scenes = await page.$$eval('#recap .scene', (s) => s.map((x) => x.textContent));
  assert.equal(scenes.length, right ? 3 : 2);
  assert.ok(scenes[1].includes(packs[lang].rounds[1].ask) && !/[{}]|undefined/.test(scenes.join()));
  if (right) assert.equal(await page.textContent('#go'), packs[lang].levels.next);
  await page.close();
  console.log(`ok   neighbours, ${lang}, ${spoken ? 'spoken, ' : ''}${right ? 'win' : 'lose'}`);
}
// With a server that has a key the aunties are live. One gets a tapped answer, one a typed one, and one says nothing back.
async function gossip(lang) {
  let answered = 0;
  const page = await open(lang, 2, false, (r) => {
    const { text, nth } = r.request().postDataJSON();
    if (text === undefined)
      return r.fulfill({
        json: {
          id: 'cook',
          line: `LINE ${nth}`,
          meaning: `MEANING ${nth}`,
          answers: ['One', 'Two', 'Three'],
        },
      });
    if (answered === 2) return r.fulfill({ json: { kind: 'fine', shak: -4 } }); // she has lost her tongue
    return r.fulfill({ json: { shak: -4, line: 'REPLY', meaning: 'BACK', post: `POST ${answered++}` } });
  });
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector('#excuses:not([hidden])', slow);
    const her = await page.evaluate(() => window.game.her);
    await page.evaluate((s) => document.querySelector(`#buttons [data-s=${s}]`).click(), her);
    await page.waitForSelector('#buttons [data-s=own]', slow);
    await fits(page, 'her question');
    assert.match(await page.textContent('#bubble p'), /MEANING/, 'now you understand her');
    if (i === 1) {
      await page.fill('#ownInput', 'A ghost did it');
      await page.press('#ownInput', 'Enter');
    } else await page.evaluate(() => document.querySelector('#buttons button').click());
    if (i < 2)
      await page.waitForFunction(
        (words) => words.every((w) => document.querySelector('#mind:not([hidden])')?.textContent.includes(w)),
        [packs[lang].building.group, `POST ${i}`],
        slow,
      );
  }
  await ending(page, 'win');
  const recap = await page.textContent('#recap');
  assert.ok(recap.includes('A ghost did it') && recap.includes('POST 0') && recap.includes('MEANING 1'));
  const kept = await page.evaluate(() => localStorage.getItem('mummyNotebook'));
  assert.ok(kept.includes('POST 1'), 'Mummy reads the group as well');
  await page.close();
  console.log(`ok   neighbours, ${lang}, live`);
}
// `mind` is what the stand-in reads and says. `recap` is what the ending must then show.
async function fridge(lang, mind, pick, kind, recap) {
  const name = packs.en.langs[lang];
  minds[name] = { looks: looks('unclear', 0.8), ...mind };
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
  if (recap) assert.equal(await page.textContent('#recap li'), recap);
  if (mind.headline) assert.equal(await page.textContent('#card h1'), mind.headline);
  const mine = sent.findLast((c) => c.body.images && c.body.state.includes(`in ${name},`));
  assert.match(mine.body.images[0], /^data:image\/jpeg;base64,/);
  await page.close();
  console.log(`ok   note, ${lang}, ${mind.reads ?? mind.looks?.choice ?? 'unreadable'}, ${kind}`);
}
try {
  const games = process.argv.includes('--all')
    ? languages().flatMap((l) => [() => neighbours(l, true), () => fridge(l, {}, 'water', 'win')])
    : [
        () => neighbours('hi', true),
        () => neighbours('en', false),
        () => neighbours('kn', true, true),
        () => gossip('hi'),
        () => fridge('ta', { looks: looks('truth', 0.9) }, null, 'truth'),
        () => fridge('ml', {}, 'cat', 'lose'),
        () =>
          fridge(
            'hi',
            {
              reads: 'Modi',
              looks: looks('cat', 0.9),
              says: 'अच्छा, बर्तन कौन धोएगा?',
              headline: 'नूडल्स लापता!',
            },
            null,
            'win',
            'Modiअच्छा, बर्तन कौन धोएगा?',
          ),
        () => fridge('bn', { reads: 'বেড়াল', is: ['cat'] }, null, 'lose'),
      ];
  const player = async () => {
    for (let play; (play = games.shift());) await play();
  };
  await Promise.all([player(), player(), player(), player()]);
} finally {
  await browser.close();
  server.close();
}
