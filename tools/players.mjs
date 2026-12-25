// Shares the speaking out between players. A turn is 15 minutes of speaking, enough for a few games, and each
// player gets so many a day. Without a turn the game is tapped, so nobody is ever locked out.
// Addresses and emails are only kept as hashes, with a key that changes every day.
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';

const TURN_MS = 15 * 60_000;
const GRACE_MS = 3 * 60_000; // to finish the last game of the last turn
const TURN_SECONDS = 360; // of sound. Sending clips instead of a live connection uses more, so there is slack
const JUDGES_SHARE = 0.2; // of the day's sound, kept for people with the pass
const limit = (name) => Number(process.env[name] || Infinity);

export const cookies = (req) =>
  Object.fromEntries(
    (req.headers.cookie ?? '').split(/;\s*/).map((c) => [c.split('=')[0], c.slice(c.indexOf('=') + 1)]),
  );
// Behind a proxy every player seems to have the proxy's address. The proxy adds the real one last.
export const address = (req) =>
  process.env.BEHIND_PROXY
    ? (req.headers['x-forwarded-for'] ?? '')
        .split(',')
        .at(-1)
        .trim()
        .replace(/^(\d+\.\d+\.\d+\.\d+|\[.*\]):\d+$/, '$1')
    : req.socket.remoteAddress;
const cookie = (name, value, days) =>
  `${name}=${value}; Path=/; Max-Age=${days * 86_400}; HttpOnly; SameSite=Lax${process.env.BEHIND_PROXY ? '; Secure' : ''}`;
const digest = (s) => createHash('sha256').update(s).digest();
const isPass = (word) =>
  Boolean(process.env.JUDGE_PASS && word) && timingSafeEqual(digest(word), digest(process.env.JUDGE_PASS));

// signedIn(req) gives the email of a signed-in player, or nothing.
export function createPlayers({ signedIn = async () => null, now = Date.now } = {}) {
  let day = { date: '' };
  try {
    day = JSON.parse(readFileSync(process.env.STATE_FILE, 'utf8'));
  } catch {} // no file yet, or none wanted
  const today = () => {
    const date = new Date(now()).toISOString().slice(0, 10);
    if (day.date !== date)
      day = { date, key: randomBytes(16).toString('hex'), used: 0, turns: {}, addresses: {} };
    return day;
  };
  let saving;
  const save = () => {
    if (!process.env.STATE_FILE || saving) return;
    saving = setTimeout(() => {
      saving = null;
      try {
        writeFileSync(`${process.env.STATE_FILE}.new`, JSON.stringify(day));
        renameSync(`${process.env.STATE_FILE}.new`, process.env.STATE_FILE);
      } catch (e) {
        console.warn('The count for today was not saved:', e.message);
      }
    }, 2000).unref();
  };
  const hash = (s) => createHmac('sha256', today().key).update(s).digest('base64url');

  async function who(req) {
    const { player, pass } = cookies(req);
    if (isPass(pass)) return { judge: true };
    const email = await signedIn(req);
    if (email) return { email, id: hash(`email ${email}`), most: limit('TURNS_SIGNED_IN') };
    const home = hash(`address ${address(req)}`);
    return { id: player ? hash(`player ${player}`) : home, home, most: limit('TURNS_A_DAY') };
  }
  const dayOver = (p) => {
    const kept = process.env.JUDGE_PASS && !p?.judge ? JUDGES_SHARE : 0;
    return !(today().used < limit('LISTEN_MINUTES_A_DAY') * 60 * (1 - kept));
  };
  const open = (p, grace = 0) => {
    const t = today().turns[p.id];
    return Boolean(t) && now() < t.until + grace && t.seconds > 0;
  };
  // Turns left today, with the one that is running.
  function left(p) {
    if (p.judge) return Infinity;
    if (open(p)) return p.most - today().turns[p.id].count + 1;
    if (p.home && (today().addresses[p.home] ?? 0) >= limit('TURNS_PER_ADDRESS')) return 0;
    return Math.max(0, p.most - (today().turns[p.id]?.count ?? 0));
  }

  return {
    who,
    left,
    dayOver,
    // Lets a player speak, and starts a turn when none is running.
    enter(p) {
      if (dayOver(p)) return false;
      if (p.judge || open(p)) return true;
      if (!left(p)) return open(p, GRACE_MS);
      const { turns, addresses } = today();
      turns[p.id] = {
        count: (turns[p.id]?.count ?? 0) + 1,
        until: now() + TURN_MS,
        seconds: TURN_SECONDS,
      };
      if (p.home) addresses[p.home] = (addresses[p.home] ?? 0) + 1;
      save();
      return true;
    },
    // Counts the sound. False means that the player has to stop.
    spend(p, seconds) {
      today().used += seconds;
      const t = today().turns[p.id];
      if (t) t.seconds -= seconds;
      save();
      return !dayOver(p) && !(t && t.seconds <= 0);
    },
    // Players without an account are told apart by a random number in a cookie.
    greet: (req) =>
      process.env.TURNS_A_DAY && !cookies(req).player ? [cookie('player', randomUUID(), 1)] : [],
    pass: (word) => (isPass(word) ? [cookie('pass', encodeURIComponent(word), 30)] : []),
  };
}
