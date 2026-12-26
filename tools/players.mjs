// Shares the speaking out between players. A turn is 15 minutes of speaking, enough for a few games, and every
// player gets the same number a day. After that the game is tapped.
// Emails and addresses are only kept here as hashes, with a key that changes every day.
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';

const TURN_MS = 15 * 60_000;
const GRACE_MS = 3 * 60_000; // to finish the last game of the last turn
const TURN_SECONDS = 360; // of sound. Sending clips instead of a live connection uses more, so there is slack
// What else is counted: how many a day for all players together, and for one player.
const COUNTED = {
  note: { all: 'NOTES_A_DAY', each: 20 }, // notes on the fridge that Sarvam reads
  talk: { all: 'TALKS_A_DAY', usual: 60, each: 12 }, // conversations started: three of each, and three nights with the neighbours
  reply: { all: 'REPLIES_A_DAY', usual: 500, each: 60 }, // answers that Mummy makes up
};
const limit = (name, usual = Infinity) => Number(process.env[name] || usual);

// Behind a proxy every player seems to have the proxy's address. The proxy adds the real one last.
export const address = (req) =>
  process.env.BEHIND_PROXY
    ? (req.headers['x-forwarded-for'] ?? '')
        .split(',')
        .at(-1)
        .trim()
        .replace(/^(\d+\.\d+\.\d+\.\d+|\[.*\]):\d+$/, '$1')
    : req.socket.remoteAddress;

// signedIn(req) gives the email of a signed-in player, or nothing. Without it nobody has to sign in, and players
// are told apart by their address.
export function createPlayers({ signedIn = null, now = Date.now } = {}) {
  let day = { date: '' };
  try {
    day = JSON.parse(readFileSync(process.env.STATE_FILE, 'utf8'));
  } catch {} // no file yet, or none wanted
  const today = () => {
    const date = new Date(now()).toISOString().slice(0, 10);
    if (day.date !== date) day = { date, key: randomBytes(16).toString('hex'), used: 0, turns: {} };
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
    const most = limit('TURNS_A_DAY');
    if (!signedIn) return { id: hash(`address ${address(req)}`), most };
    const email = await signedIn(req);
    return email ? { email, id: hash(`email ${email}`), most } : null;
  }
  const dayOver = () => !(today().used < limit('LISTEN_MINUTES_A_DAY') * 60);
  const open = (p, grace = 0) => {
    const t = today().turns[p.id];
    return Boolean(t) && now() < t.until + grace && t.seconds > 0;
  };
  // Turns left today, with the one that is running.
  const left = (p) => Math.max(0, p.most - (today().turns[p.id]?.count ?? 0) + (open(p) ? 1 : 0));

  return {
    who,
    left,
    dayOver,
    // Lets a player speak, and starts a turn when none is running.
    enter(p) {
      if (dayOver()) return false;
      if (open(p)) return true;
      if (!left(p)) return open(p, GRACE_MS);
      const { turns } = today();
      turns[p.id] = {
        count: (turns[p.id]?.count ?? 0) + 1,
        until: now() + TURN_MS,
        seconds: TURN_SECONDS,
      };
      save();
      return true;
    },
    // False means that the limit is reached, and the game goes on with its script.
    count(kind, p) {
      const { all, usual, each } = COUNTED[kind];
      const d = today();
      d.counts ??= {};
      const mine = (d.counts[kind] ??= {});
      const total = Object.values(mine).reduce((a, b) => a + b, 0);
      if (total >= limit(all, usual) || (mine[p.id] ?? 0) >= each) return false;
      mine[p.id] = (mine[p.id] ?? 0) + 1;
      save();
      return true;
    },
    // Counts the sound. False means that the player has to stop.
    spend(p, seconds) {
      today().used += seconds;
      const t = today().turns[p.id];
      if (t) t.seconds -= seconds;
      save();
      return !dayOver() && !(t && t.seconds <= 0);
    },
  };
}
