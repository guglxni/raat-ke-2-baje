// Checks signing in with a code, the list of players and speaking turns, with stand-ins for Sarvam and the mailbox.
//   npm run test:players
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { chromium } from 'playwright';
import { createListener } from '../tools/listen.mjs';
import { createPlayers } from '../tools/players.mjs';
import { serve } from '../tools/serve.mjs';
import { createSignIn } from '../tools/signin.mjs';

const dir = mkdtempSync(join(tmpdir(), 'players-'));
const mails = [];
let mailWorks = true;
// Just enough of a mail server to take one mail at a time from each connection.
const post = net.createServer((socket) => {
  let text = '',
    to = '',
    inMail = false;
  const say = (line) => socket.write(`${line}\r\n`);
  say('220 ready');
  socket.on('error', () => {});
  socket.on('data', (d) => {
    text += d;
    for (;;) {
      const end = inMail ? '\r\n.\r\n' : '\r\n';
      const at = text.indexOf(end);
      if (at < 0) return;
      const line = text.slice(0, at);
      text = text.slice(at + end.length);
      if (inMail) {
        const [top, body] = [
          line.slice(0, line.indexOf('\r\n\r\n')),
          line.slice(line.indexOf('\r\n\r\n') + 4),
        ];
        const coded = /encoding: base64/i.test(top)
          ? Buffer.from(body, 'base64')
          : Buffer.from(
              body
                .replace(/=\r\n/g, '')
                .replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))),
              'latin1',
            );
        mails.push({ to, text: coded.toString('utf8') });
        inMail = false;
        say('250 taken');
      } else if (/^EHLO/i.test(line)) socket.write('250-hello\r\n250 AUTH PLAIN\r\n');
      else if (/^AUTH/i.test(line)) say('235 fine');
      else if (/^RCPT/i.test(line)) {
        to = line.match(/<(.*)>/)[1];
        say(mailWorks ? '250 fine' : '550 no');
      } else if (/^DATA/i.test(line)) {
        inMail = true;
        say('354 go on');
      } else say('250 fine');
    }
  });
});
const stand = createServer((req, res) => {
  req.resume().on('end', () => res.end('{"transcript":"hello"}'));
});
await Promise.all([post, stand].map((s) => new Promise((r) => s.listen(0, '127.0.0.1', r))));
const standUrl = `http://127.0.0.1:${stand.address().port}`;
Object.assign(process.env, {
  SARVAM_API_KEY: 'test',
  BEHIND_PROXY: '1',
  TURNS_A_DAY: '2',
  LISTEN_MINUTES_A_DAY: '14',
  STATE_FILE: join(dir, 'today.json'),
  PLAYERS_FILE: join(dir, 'players.db'),
  BETTER_AUTH_SECRET: randomBytes(32).toString('base64'),
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: String(post.address().port),
  SMTP_USER: 'game@example.com',
  SMTP_PASSWORD: 'test',
  CODES_A_DAY: '12',
  NOTES_A_DAY: '3',
});

const PICTURE = { answers: { story: { choice: 'cat', probabilities: { cat: 0.9 } } } };
let clock = Date.now();
clock += 24 * 3_600_000 - (clock % (24 * 3_600_000)); // midnight, so the day does not end in the middle
const minutes = (n) => (clock += n * 60_000);
const start = async () => {
  const signIn = await createSignIn();
  const players = createPlayers({ signedIn: signIn.signedIn, now: () => clock });
  // Only the picture model answers.
  const call = async (to, { body }) =>
    body.includes('"images"') ? Response.json(PICTURE) : new Response('', { status: 503 });
  return serve(0, '127.0.0.1', createListener({ upstream: standUrl, players }), signIn, { call });
};
let { server, url } = await start();
const stop = () => {
  server.closeAllConnections();
  server.close();
};

// A browser of its own: it keeps cookies and has an address.
function person(ip) {
  const jar = {};
  const go = async (path, options = {}) => {
    const r = await fetch(url + path, {
      redirect: 'manual',
      ...options,
      headers: {
        origin: url,
        'x-forwarded-for': `${ip}:1234`,
        cookie: Object.entries(jar)
          .map(([k, v]) => `${k}=${v}`)
          .join('; '),
        ...options.headers,
      },
    });
    for (const c of r.headers.getSetCookie()) {
      const [, name, value] = c.match(/^([^=]+)=([^;]*)/);
      assert.match(c, /HttpOnly/i);
      assert.match(c, /Secure/i);
      if (value && !/max-age=0/i.test(c)) jar[name] = value;
      else delete jar[name];
    }
    return r;
  };
  const wav = (seconds) => {
    const b = Buffer.alloc(44 + 32_000 * seconds);
    b.write('01000100803e0000007d000002001000', 20, 'hex');
    return b;
  };
  const post = async (path, body) =>
    (await go(`/api/auth/${path}`, { method: 'POST', body: JSON.stringify(body) })).status;
  return {
    go,
    jar,
    status: async () => (await go('/speech.json')).json(),
    speak: async (seconds = 1) =>
      (await go('/listen?lang=hi', { method: 'POST', body: wav(seconds) })).status,
    ask: (email, lang = 'en') => post('email-otp/send-verification-otp', { email, lang }),
    enter: (email, otp) => post('sign-in/email-otp', { email, otp }),
    leave: () => post('sign-out', {}),
    note: async () => {
      const body = JSON.stringify({ image: 'data:image/jpeg;base64,AAAA', lang: 'hi', place: 'note' });
      const r = await go('/api/mummy', { method: 'POST', body });
      return r.ok ? (JSON.parse((await r.text()).trim().split('\n').at(-1)).story ?? null) : r.status;
    },
    post,
  };
}
const codeIn = (mail) => mail.text.match(/\d{6}/)[0];
const other = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');
const listed = () => {
  const db = new DatabaseSync(process.env.PLAYERS_FILE, { readOnly: true });
  const emails = db
    .prepare('SELECT email FROM user ORDER BY email')
    .all()
    .map((r) => r.email);
  db.close();
  return emails;
};

try {
  // ---------- signing in ----------
  const asha = person('1.1.1.1');
  assert.deepEqual(await asha.status(), { ready: false, signIn: true });
  assert.equal(await asha.speak(), 401, 'nobody speaks without signing in');
  assert.equal(await asha.note(), 401, 'and nobody has a note read');
  assert.equal(await asha.ask('not an email'), 400);
  assert.equal(await asha.ask('Asha@example.com', 'hi'), 200);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'asha@example.com');
  assert.match(mails[0].text, /10 मिनट/, 'in the language of the game');
  assert.deepEqual(listed(), [], 'asking for a code does not register anybody');
  const code = codeIn(mails[0]);
  assert.notEqual(await asha.enter('asha@example.com', other(code)), 200);
  assert.equal(await asha.enter('asha@example.com', code), 200);
  assert.deepEqual(listed(), ['asha@example.com'], 'registered');
  assert.deepEqual(await asha.status(), { ready: true, turns: 2, email: 'asha@example.com', signIn: true });
  assert.notEqual(await person('1.1.1.3').enter('asha@example.com', code), 200, 'a code works once');

  const thief = person('4.4.4.4');
  await thief.ask('ravi@example.com');
  const his = codeIn(mails.at(-1));
  for (let i = 0; i < 3; i++) assert.notEqual(await thief.enter('ravi@example.com', other(his)), 200);
  assert.notEqual(await thief.enter('ravi@example.com', his), 200, 'three wrong guesses end a code');
  for (let i = 0; i < 4; i++) assert.equal(await thief.ask('ravi@example.com'), 200);
  assert.equal(await thief.ask('ravi@example.com'), 429, 'nobody gets a pile of mails');
  assert.equal(await thief.post('sign-up/email', { email: 'a@b.co' }), 404, 'nothing else is open');
  const foreign = await thief.go('/api/auth/email-otp/send-verification-otp', {
    method: 'POST',
    headers: { origin: 'https://example.com' },
    body: '{"email":"a@b.co"}',
  });
  assert.equal(foreign.status, 403);
  mailWorks = false;
  assert.equal(await person('5.5.5.5').ask('lost@example.com'), 502, 'a mail that failed is not called sent');
  mailWorks = true;
  const loud = person('1.1.1.1'); // on the same Wi-Fi as Asha
  await loud.ask('loud@example.com');
  assert.equal(await loud.enter('loud@example.com', codeIn(mails.at(-1))), 200);
  console.log('ok   signing in');

  // ---------- turns ----------
  assert.equal(await asha.speak(), 200);
  minutes(14);
  assert.equal(await asha.speak(), 200, 'the same turn');
  assert.equal((await asha.status()).turns, 2);
  minutes(2);
  assert.equal((await asha.status()).turns, 1);
  assert.equal(await asha.speak(), 200);
  minutes(16);
  assert.deepEqual(await asha.status(), {
    ready: false,
    over: true,
    turns: 0,
    email: 'asha@example.com',
    signIn: true,
  });
  assert.equal(await asha.speak(), 200, 'the last game can be finished');
  minutes(3);
  assert.equal(await asha.speak(), 429, 'the turns are over');
  for (let i = 0; i < 15; i++) assert.equal(await loud.speak(24), 200);
  assert.equal((await loud.status()).turns, 1, 'one turn holds six minutes of sound');
  for (const p of [asha, loud, asha]) assert.equal(await p.note(), 'cat', 'notes need no turn');
  assert.equal(await loud.note(), null, 'the notes for today are used up');
  console.log('ok   speaking turns');

  // ---------- after a restart ----------
  await new Promise((r) => setTimeout(r, 2300)); // the count is saved after two seconds
  assert.doesNotMatch(readFileSync(process.env.STATE_FILE, 'utf8'), /example\.com|1\.1\.1\.1/);
  assert.ok(!existsSync(`${process.env.PLAYERS_FILE}.new`));
  stop();
  ({ server, url } = await start());
  assert.equal((await asha.status()).email, 'asha@example.com', 'still signed in');
  assert.equal(await asha.speak(), 429, 'used turns are remembered');
  assert.equal(await loud.speak(24), 200);
  await asha.ask('asha@example.com');
  const again = person('9.9.9.9');
  assert.equal(await again.enter('asha@example.com', codeIn(mails.at(-1))), 200, 'the same player elsewhere');
  assert.equal((await again.status()).turns, 0, 'with the same turns');
  assert.deepEqual(listed(), ['asha@example.com', 'loud@example.com'], 'listed once');
  const old = { ...asha.jar };
  await asha.leave();
  assert.equal((await asha.status()).email, undefined);
  Object.assign(asha.jar, old);
  assert.equal((await asha.status()).email, undefined, 'an old cookie is no use after signing out');
  for (let i = 0; i < 14; i++) await loud.speak(24);
  minutes(20);
  assert.equal(await loud.speak(24), 429, 'two turns, and no more');
  minutes(24 * 60);
  assert.equal((await loud.status()).turns, 2, 'a new day');
  console.log('ok   restarts');

  // ---------- on the page ----------
  stop();
  delete process.env.BEHIND_PROXY; // the browser has no proxy, and no https here
  process.env.CODES_A_DAY = '450';
  ({ server, url } = await start());
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  });
  try {
    await Promise.all(
      ['ta', 'en', 'ml'].map(async (lang) => {
        const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`${url}/?q=0&beat=82&level=4&lang=en`); // a friend's link
        await page.click(`[data-l=${lang}]`);
        const L = JSON.parse(readFileSync(new URL(`../web/lang/${lang}.json`, import.meta.url)));
        const text = (id) => page.textContent(`#${id}`);
        await page.waitForSelector('#codeForm:not([hidden])');
        assert.equal(await text('turns'), L.account.first);
        assert.ok(!(await page.isVisible('#go')), 'no game before signing in');
        const shot = async (name) => {
          const over = await page.evaluate(() => {
            const c = document.querySelector('#card');
            return c.scrollWidth > c.clientWidth;
          });
          assert.equal(over, false, `${lang} ${name} fits a small phone`);
          if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${lang}-${name}.png` });
        };
        await shot('menu');
        await page.fill('#codeInput', `wrong-${lang}@example.com`);
        await page.click('#codeSend');
        await page.click('#accountLink'); // the address was mistyped, so go back
        await page.waitForSelector('#codeInput[type=email]');
        await page.fill('#codeInput', `${lang}@example.com`);
        await page.click('#codeSend');
        await page.waitForSelector('#codeInput[inputmode=numeric]');
        assert.equal(await text('codeNote'), L.account.sent);
        const mail = mails.find((m) => m.to === `${lang}@example.com`);
        const right = codeIn(mail);
        await page.fill('#codeInput', other(right));
        await page.click('#codeSend');
        await page.waitForFunction(
          (w) => document.querySelector('#codeNote').textContent === w,
          L.account.wrong,
        );
        await shot('wrong');
        await page.fill('#codeInput', right);
        await page.click('#codeSend');
        await page.waitForFunction((w) => document.querySelector('#turns').textContent.endsWith(w), ': 2');
        assert.equal(await text('accountLink'), L.account.out);
        await shot('signed-in');
        assert.ok(await page.isVisible('#speak'));
        assert.equal(
          await page.textContent('#dare'),
          L.share.dare.replace('{score}', 82),
          'the dare is still there',
        );
        assert.equal(await page.getAttribute('#levels button:nth-child(4)', 'aria-pressed'), 'true');
        await page.click('#go');
        await page.waitForFunction(() => window.game.state === 'walk', null, { timeout: 60_000 });
        assert.deepEqual(errors, []);
        await page.close();
      }),
    );
  } finally {
    await browser.close();
  }
  console.log('ok   signing in on a small phone, in three languages');
} finally {
  stop();
  stand.close();
  post.close();
  rmSync(dir, { recursive: true, force: true });
}
