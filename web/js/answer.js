// Asks Mummy, the agent on our own server, what she does and says about this. See docs/SARVAM.md.
// Null means that the game goes on with its script: no server, no key, too slow, or enough for today.
import { addLine, unpack } from './voice.js';

const LONGEST_MS = 9000;

// `game` is this game's random name. `pick` is the excuse, and `image` a drawn note. onStep hears each thing that she
// does, while she does it. Gives { text, story, shak, changed, reply, excuses }.
export async function askMummy({ pick, image, ...about }, onStep = () => {}) {
  let hers = null;
  try {
    const r = await fetch('api/mummy', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...about, ...(image ? { image } : { text: pick.say, story: pick.story }) }),
      signal: AbortSignal.timeout(LONGEST_MS),
    });
    if (!r.ok) return null;
    const lines = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    for (;;) {
      const { value, done } = await lines.read();
      text += value ?? '';
      const parts = text.split('\n');
      text = done ? '' : parts.pop();
      for (const p of parts.filter(Boolean)) {
        const got = JSON.parse(p);
        if (got.step) onStep(got.step);
        else hers = got;
      }
      if (done) break;
    }
    if (!hers) return null;
    const { voice, ...rest } = hers;
    if (rest.reply && voice) await addLine(rest.reply, voice);
    return rest;
  } catch {
    return null;
  }
}

// The same for a neighbour, whom tools/neighbours.mjs plays. Without `text` she wakes up, and with it she answers.
// Her voice comes as `sound`, ready to play.
export async function askNeighbour(about) {
  try {
    const r = await fetch('api/neighbour', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(about),
      signal: AbortSignal.timeout(LONGEST_MS),
    });
    if (!r.ok) return null;
    const { voice, ...hers } = await r.json();
    if (!hers.line && hers.shak === undefined) return null;
    return { ...hers, sound: voice && (await unpack(voice).catch(() => null)) };
  } catch {
    return null;
  }
}

// Her notebook from the last game stays in this browser, so tomorrow she can bring it up.
const KEY = 'mummyNotebook';
export function notebook(lang) {
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    return old?.lang === lang ? old.facts : [];
  } catch {
    return [];
  }
}
export function keepNotebook(lang, facts) {
  if (!facts.length) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ lang, facts: facts.slice(-3) }));
  } catch {} // private windows may refuse
}
