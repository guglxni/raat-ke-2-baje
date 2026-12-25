// Checks speaking turns, the judges' pass and signing in with a code, with stand-ins for Sarvam and Azure's mail.
//   npm run test:players
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { chromium } from 'playwright';
import { createListener } from '../tools/listen.mjs';
import { createPlayers } from '../tools/players.mjs';
import { serve } from '../tools/serve.mjs';
import { createSignIn } from '../tools/signin.mjs';

const dir = mkdtempSync(join(tmpdir(), 'players-'));
const mails = [];
let mailWorks = true;
const stand = createServer(async (req, res) => {
  let body = '';
  for await (const part of req) body += part;
  const json = (status, o) =>
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(o));
  if (req.url.startsWith('/identity')) {
    assert.equal(req.headers['x-identity-header'], 'me');
    return json(200, { access_token: 'token' });
  }
  if (req.url.startsWith('/emails:send')) {
    assert.equal(req.headers.authorization, 'Bearer token');
    if (!mailWorks) return json(429, {});
    mails.push(JSON.parse(body));
    return json(202, {});
  }
  json(200, { transcript: 'hello' });
});
await new Promise((r) => stand.listen(0, '127.0.0.1', r));
const standUrl = `http://127.0.0.1:${stand.address().port}`;
const pass = randomBytes(12).toString('hex');
Object.assign(process.env, {
  SARVAM_API_KEY: 'test',
  BEHIND_PROXY: '1',
  TURNS_A_DAY: '1',
  TURNS_SIGNED_IN: '3',
  TURNS_PER_ADDRESS: '3',
  LISTEN_MINUTES_A_DAY: '10',
  STATE_FILE: join(dir, 'today.json'),
  JUDGE_PASS: pass,
  BETTER_AUTH_SECRET: randomBytes(32).toString('base64'),
  EMAIL_ENDPOINT: standUrl,
  EMAIL_FROM: 'game@example.com',
  IDENTITY_ENDPOINT: `${standUrl}/identity`,
  IDENTITY_HEADER: 'me',
  CODES_AN_HOUR: '8',
});

let clock = Date.UTC(2026, 11, 26, 10);
const minutes = (n) => (clock += n * 60_000);
const start = async (signIn) => {
  const players = createPlayers({ signedIn: signIn?.signedIn, now: () => clock });
  return serve(0, '127.0.0.1', createListener({ upstream: standUrl, players }), signIn);
};
let { server, url } = await start(await createSignIn());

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
    post,
  };
}
const codeIn = (mail) => mail.content.plainText.match(/\d{6}/)[0];
const other = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

try {
  // ---------- turns ----------
  const guest = person('1.1.1.1');
  assert.deepEqual(await guest.status(), { ready: true, turns: 1, signIn: true });
  assert.equal(await guest.speak(), 200);
  minutes(14);
  assert.equal(await guest.speak(), 200, 'the same turn');
  assert.equal((await guest.status()).turns, 1);
  minutes(2);
  assert.deepEqual(await guest.status(), { ready: false, over: true, turns: 0, signIn: true });
  assert.equal(await guest.speak(), 200, 'the last game can be finished');
  minutes(3);
  assert.equal(await guest.speak(), 429, 'the turn is over');
  const loud = person('1.1.1.2');
  await loud.status();
  for (let i = 0; i < 15; i++) assert.equal(await loud.speak(24), 200);
  assert.equal(await loud.speak(), 429, 'one turn holds six minutes of sound');
  for (const n of [2, 3]) {
    const friend = person('1.1.1.1');
    await friend.status();
    assert.equal(await friend.speak(), 200, `player ${n} on the same Wi-Fi`);
  }
  const fourth = person('1.1.1.1');
  await fourth.status();
  assert.equal(await fourth.speak(), 429, 'new cookies from one address run out too');
  console.log('ok   speaking turns');

  // ---------- signing in ----------
  assert.equal(await guest.ask('not an email'), 400);
  assert.equal(await guest.ask('Asha@example.com', 'hi'), 200);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].recipients.to[0].address, 'asha@example.com');
  assert.match(mails[0].content.plainText, /10 मिनट/, 'in the language of the game');
  const code = codeIn(mails[0]);
  assert.notEqual(await guest.enter('asha@example.com', other(code)), 200);
  assert.equal(await guest.enter('asha@example.com', code), 200);
  const signed = await guest.status();
  assert.equal(signed.email, 'asha@example.com');
  assert.equal(signed.turns, 3);
  assert.equal(await guest.speak(), 200);
  assert.notEqual(await person('1.1.1.3').enter('asha@example.com', code), 200, 'a code works once');

  const thief = person('4.4.4.4');
  await thief.ask('ravi@example.com');
  const his = codeIn(mails.at(-1));
  for (let i = 0; i < 3; i++) assert.notEqual(await thief.enter('ravi@example.com', other(his)), 200);
  assert.notEqual(await thief.enter('ravi@example.com', his), 200, 'three wrong guesses end a code');
  assert.equal(await thief.ask('ravi@example.com'), 200);
  assert.equal(await thief.ask('ravi@example.com'), 200);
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
  for (const n of [1, 2, 3]) assert.equal(await person(`6.6.6.${n}`).ask(`p${n}@example.com`), 200);
  assert.equal(await person('6.6.6.9').ask('p9@example.com'), 429, 'the mail limit for the hour');
  console.log('ok   signing in');

  // ---------- after a restart ----------
  await new Promise((r) => setTimeout(r, 2300)); // the count is saved after two seconds
  const file = readFileSync(process.env.STATE_FILE, 'utf8');
  assert.doesNotMatch(file, /example\.com|1\.1\.1\.1/, 'no emails or addresses on disk');
  server.closeAllConnections();
  server.close();
  ({ server, url } = await start(await createSignIn()));
  assert.equal((await guest.status()).email, 'asha@example.com', 'still signed in');
  assert.equal((await guest.status()).turns, 3, 'the running turn is remembered');
  assert.equal(await loud.speak(), 429, 'and so are used ones');
  await guest.leave();
  assert.equal((await guest.status()).email, undefined);

  // ---------- judges ----------
  const wrong = person('7.7.7.7');
  assert.equal((await wrong.go('/?pass=nope')).status, 303);
  assert.equal(wrong.jar.pass, undefined);
  const judge = person('1.1.1.1');
  const door = await judge.go(`/?pass=${pass}`);
  assert.equal(door.headers.get('location'), '/', 'the pass leaves the address bar');
  assert.deepEqual(await judge.status(), { ready: true, signIn: true });
  for (let i = 0; i < 6; i++) assert.equal(await judge.speak(24), 200);
  const late = person('8.8.8.8');
  assert.equal(await late.speak(), 429, 'the last part of the day is kept for judges');
  assert.equal(await judge.speak(), 200);
  minutes(24 * 60);
  assert.equal((await late.status()).turns, 1, 'a new day');
  console.log('ok   judges and restarts');

  // ---------- on the page ----------
  server.closeAllConnections();
  server.close();
  delete process.env.BEHIND_PROXY; // the browser has no proxy, and no https here
  process.env.TURNS_A_DAY = '2';
  ({ server, url } = await start(await createSignIn()));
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
        await page.goto(`${url}/?q=0`);
        await page.click(`[data-l=${lang}]`);
        const L = JSON.parse(readFileSync(new URL(`../web/lang/${lang}.json`, import.meta.url)));
        const text = (id) => page.textContent(`#${id}`);
        await page.waitForSelector('#signIn:not([hidden])');
        assert.equal(await text('turns'), `${L.account.turns}: 2`);
        const shot = async (name) => {
          const over = await page.evaluate(() => {
            const c = document.querySelector('#card');
            return c.scrollWidth > c.clientWidth;
          });
          assert.equal(over, false, `${lang} ${name} fits a small phone`);
          if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${lang}-${name}.png` });
        };
        await shot('menu');
        await page.click('#signIn');
        await page.fill('#codeInput', `${lang}@example.com`);
        await shot('email');
        await page.click('#codeSend');
        await page.waitForSelector('#codeInput[inputmode=numeric]');
        assert.equal(await text('codeNote'), L.account.sent);
        const mail = mails.find((m) => m.recipients.to[0].address === `${lang}@example.com`);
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
        await page.waitForFunction((w) => document.querySelector('#turns').textContent.endsWith(w), ': 3');
        assert.equal(await text('signIn'), L.account.out);
        await shot('signed-in');
        assert.ok(await page.isVisible('#speak'));
        assert.deepEqual(errors, []);
        await page.close();
      }),
    );
  } finally {
    await browser.close();
  }
  console.log('ok   signing in on a small phone, in three languages');
} finally {
  server.closeAllConnections();
  server.close();
  stand.close();
  rmSync(dir, { recursive: true, force: true });
}
