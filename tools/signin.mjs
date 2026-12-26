// Signing in with a code sent by email. Once it is set up, everybody signs in before they play. Better Auth makes
// and checks the codes and sessions, a mailbox sends the mail, and SQLite keeps the players. See docs/HOSTING.md.
import { copyFileSync, existsSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createTransport } from 'nodemailer';
import { address } from './players.mjs';

const MINUTES = 10; // that a code works. The mail says so too, in web/lang
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const PATHS = ['/email-otp/send-verification-otp', '/sign-in/email-otp', '/sign-out'];

export const canSignIn = () =>
  Boolean(process.env.SMTP_USER && process.env.SMTP_PASSWORD && process.env.BETTER_AUTH_SECRET);

// App Service only keeps /home, which is a network drive where SQLite cannot lock its file. So we work on a
// local copy, and put a whole new copy on the drive after each change that has to last.
async function openPlayers() {
  const { DatabaseSync } = await import('node:sqlite'); // needs Node 22.13
  const kept = process.env.PLAYERS_FILE;
  if (!kept) throw new Error('Set PLAYERS_FILE to the file that keeps the registered emails.');
  const dir = mkdtempSync(join(tmpdir(), 'raat-'));
  const file = join(dir, 'players.db');
  if (existsSync(kept)) copyFileSync(kept, file);
  const db = new DatabaseSync(file);
  const save = () => {
    const copy = join(dir, 'copy.db');
    rmSync(copy, { force: true });
    db.prepare('VACUUM INTO ?').run(copy);
    copyFileSync(copy, `${kept}.new`);
    renameSync(`${kept}.new`, kept);
  };
  return { db, save };
}

export async function createSignIn() {
  if (!canSignIn()) return null;
  const [{ betterAuth }, { emailOTP }, { getMigrations }] = await Promise.all([
    import('better-auth'),
    import('better-auth/plugins'),
    import('better-auth/db/migration'),
  ]);
  const { db, save } = await openPlayers();
  const mailbox = createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: (process.env.SMTP_PORT || '465') === '465',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD.replaceAll(' ', '') }, // Google shows spaces
    requireTLS: process.env.SMTP_HOST !== '127.0.0.1', // the tests have no certificate
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  const problems = new Set(); // emails whose code did not go out. Better Auth only logs that
  const packs = new Map();
  const words = (lang) => {
    if (!/^[a-z]{2}$/.test(lang)) lang = 'en';
    if (!packs.has(lang))
      packs.set(lang, JSON.parse(readFileSync(new URL(`../web/lang/${lang}.json`, import.meta.url), 'utf8')));
    return packs.get(lang);
  };
  const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:8000',
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: (request) => [request?.headers.get('origin')].filter(Boolean), // handle() has checked it
    database: db,
    session: { expiresIn: 30 * 86_400, disableSessionRefresh: true },
    advanced: {
      useSecureCookies: Boolean(process.env.BEHIND_PROXY),
      ipAddress: { disableIpTracking: true },
    },
    rateLimit: { enabled: false }, // the counts below also cover the mailbox's own limit
    telemetry: { enabled: false },
    logger: { disabled: true }, // its messages can hold emails
    plugins: [
      emailOTP({
        expiresIn: MINUTES * 60,
        allowedAttempts: 3,
        storeOTP: 'hashed',
        async sendVerificationOTP({ email, otp }, ctx) {
          try {
            const L = words(ctx?.request?.headers.get('x-lang') ?? 'en');
            await mailbox.sendMail({
              from: { name: L.ui.title, address: process.env.SMTP_USER },
              to: { name: '', address: email },
              subject: `${otp} · ${L.ui.title}`,
              text: `${otp}\n\n${L.account.mail}`,
            });
          } catch (e) {
            console.warn('A code was not sent:', e.code, e.responseCode ?? ''); // the message can hold the email
            problems.add(email);
          }
        },
      }),
    ],
  });

  await (await getMigrations(auth.options)).runMigrations(); // makes the tables the first time
  save();

  const seen = new Map(); // what was counted, and when
  const tooMany = (name, most, ms) => {
    const recent = (seen.get(name) ?? []).filter((t) => t > Date.now() - ms);
    seen.set(name, recent);
    return recent.length >= most;
  };
  const count = (name) => seen.get(name).push(Date.now());
  setInterval(() => {
    for (const [name, times] of seen) if (!(times.at(-1) > Date.now() - DAY)) seen.delete(name);
  }, HOUR).unref();

  async function handle(req, res) {
    const reply = (status) =>
      res
        .writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        .end(JSON.stringify({}));
    const { pathname } = new URL(req.url, 'http://localhost');
    const path = PATHS.find((p) => pathname === `/api/auth${p}`);
    let from = '';
    try {
      from = new URL(req.headers.origin).host;
    } catch {}
    if (!path) return reply(404);
    if (req.method !== 'POST') return reply(405);
    if (!from || from !== req.headers.host) return reply(403);
    let text = '';
    for await (const part of req) if ((text += part).length > 2000) return reply(413);
    let asked;
    try {
      asked = JSON.parse(text);
    } catch {}
    if (!asked || typeof asked !== 'object') return reply(400);
    const email = String(asked.email ?? '')
      .trim()
      .toLowerCase();
    const body = {};
    if (path === PATHS[0]) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400);
      const counts = [
        ['mails', Number(process.env.CODES_A_DAY || 450), DAY],
        [`mail to ${email}`, 5, HOUR],
        [`mail from ${address(req)}`, 60, HOUR], // a whole class can be on one Wi-Fi
      ];
      if (counts.map((c) => tooMany(...c)).some(Boolean)) return reply(429);
      counts.forEach(([name]) => count(name));
      Object.assign(body, { email, type: 'sign-in' });
    }
    if (path === PATHS[1]) {
      const name = `guess from ${address(req)}`;
      if (tooMany(name, 200, HOUR)) return reply(429);
      count(name);
      Object.assign(body, { email, otp: String(asked.otp ?? '') });
    }
    const answer = await auth.handler(
      new Request(new URL(`/api/auth${path}`, auth.options.baseURL), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: req.headers.origin,
          cookie: req.headers.cookie ?? '',
          'x-lang': String(asked.lang ?? 'en'),
        },
        body: JSON.stringify(body),
      }),
    );
    if (problems.delete(email)) return reply(502);
    if (answer.ok && path !== PATHS[0])
      try {
        save();
      } catch (e) {
        console.error('The players were not saved:', e.message);
      }
    const set = answer.headers.getSetCookie();
    if (set.length) res.setHeader('set-cookie', set);
    reply(answer.status);
  }

  async function signedIn(req) {
    if (!req.headers.cookie) return null;
    try {
      const s = await auth.api.getSession({ headers: new Headers({ cookie: req.headers.cookie }) });
      return s?.user.email ?? null;
    } catch {
      return null;
    }
  }
  return { handle, signedIn };
}
