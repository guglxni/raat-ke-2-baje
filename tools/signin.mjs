// Optional sign-in with a code sent by email. Better Auth makes and checks the codes and the session, and Azure
// Communication Services sends the mail. There is no database: the session lives in an encrypted cookie, so the
// server keeps no list of players. See docs/HOSTING.md.
import { readFileSync } from 'node:fs';
import { address } from './players.mjs';

const MINUTES = 10; // that a code works. The mail says so too, in web/lang
const HOUR = 3_600_000;
const PATHS = ['/email-otp/send-verification-otp', '/sign-in/email-otp', '/sign-out'];

export const canSignIn = () =>
  Boolean(process.env.EMAIL_ENDPOINT && process.env.EMAIL_FROM && process.env.BETTER_AUTH_SECRET);

// App Service gives the app an identity, so there is no mail password to keep.
async function send(to, subject, plainText) {
  const { IDENTITY_ENDPOINT, IDENTITY_HEADER, EMAIL_ENDPOINT, EMAIL_FROM } = process.env;
  const signal = AbortSignal.timeout(10_000);
  const asked = await fetch(
    `${IDENTITY_ENDPOINT}?resource=https://communication.azure.com&api-version=2019-08-01`,
    { headers: { 'x-identity-header': IDENTITY_HEADER }, signal },
  );
  if (!asked.ok) throw new Error(`no identity, ${asked.status}`);
  const r = await fetch(new URL('/emails:send?api-version=2023-03-31', EMAIL_ENDPOINT), {
    method: 'POST',
    headers: {
      authorization: `Bearer ${(await asked.json()).access_token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      senderAddress: EMAIL_FROM,
      recipients: { to: [{ address: to }] },
      content: { subject, plainText },
    }),
    signal,
  });
  if (!r.ok) throw new Error(`the mail service said ${r.status}`);
}

export async function createSignIn() {
  if (!canSignIn()) return null;
  const [{ betterAuth }, { emailOTP }] = await Promise.all([
    import('better-auth'),
    import('better-auth/plugins'),
  ]);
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
    session: { expiresIn: 30 * 86_400 },
    advanced: { useSecureCookies: Boolean(process.env.BEHIND_PROXY) },
    rateLimit: { enabled: false }, // the counts below also cover the mail service's own limit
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
            await send(email, `${otp} · ${L.ui.title}`, `${otp}\n\n${L.account.mail}`);
          } catch (e) {
            console.warn('A code was not sent:', e.message);
            problems.add(email);
          }
        },
      }),
    ],
  });

  const seen = new Map(); // what was counted, and when
  const tooMany = (name, most, ms) => {
    const recent = (seen.get(name) ?? []).filter((t) => t > Date.now() - ms);
    seen.set(name, recent);
    return recent.length >= most;
  };
  const count = (name) => seen.get(name).push(Date.now());
  setInterval(() => {
    for (const [name, times] of seen) if (!(times.at(-1) > Date.now() - HOUR)) seen.delete(name);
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
        ['mails', Number(process.env.CODES_AN_HOUR || 10)],
        [`mail to ${email}`, 3],
        [`mail from ${address(req)}`, 5],
      ];
      if (counts.map(([name, most]) => tooMany(name, most, HOUR)).some(Boolean)) return reply(429);
      counts.forEach(([name]) => count(name));
      Object.assign(body, { email, type: 'sign-in' });
    }
    if (path === PATHS[1]) {
      const name = `guess from ${address(req)}`;
      if (tooMany(name, 20, HOUR)) return reply(429);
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
