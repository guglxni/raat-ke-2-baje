// Mummy's recorded lines. tools/voice.mjs makes them; a line with no recording is a speech bubble alone.
import { decode, playVoice } from './audio.js';

const index = fetch('voice/index.json')
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}));
const VISITED = /\/(nani|bhaiya|dadi)-/; // their levels ask for these themselves
const clips = new Map(); // file -> decoded sound, or null when it could not be loaded
let files = {},
  stopLast = null;

// Loads one language in the background. The game never waits for it.
export async function loadVoice(lang) {
  hushVoice();
  files = {};
  const mine = Object.entries((await index)[lang] ?? {});
  await fetchLines(Object.fromEntries(mine.filter(([, f]) => !VISITED.test(f))));
}
// Loads some lines of another language as well: the neighbours do not speak yours.
export async function loadLines(lang, texts) {
  const theirs = (await index)[lang] ?? {};
  await fetchLines(Object.fromEntries(texts.filter((t) => theirs[t]).map((t) => [t, theirs[t]])));
}
export const unpack = (base64) => decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer);
// Adds a line that was made just now, as mp3 in base64. It can then be spoken like any other.
export async function addLine(text, base64) {
  try {
    clips.set('live', await unpack(base64)); // one is enough, so they do not pile up
    files[text] = 'live';
  } catch (e) {
    console.warn('No voice for her answer:', e.message);
  }
}
async function fetchLines(lines) {
  Object.assign(files, lines);
  await Promise.all(
    Object.values(lines)
      .filter((f) => !clips.has(f))
      .map(async (f) => {
        try {
          const r = await fetch(`voice/${f}`);
          if (!r.ok) throw new Error(r.status);
          clips.set(f, await decode(await r.arrayBuffer()));
        } catch (e) {
          clips.set(f, null);
          console.warn(`No voice for ${f}:`, e.message);
        }
      }),
  );
}
// Says the lines one after another. Returns how long that takes, in ms, or 0 when she has no voice for them.
// `near` goes from 0, asleep behind the door, to 1, standing in the kitchen.
export function speak(lines, near, phone) {
  return play(
    lines.map((l) => clips.get(files[l])),
    near,
    phone,
  );
}
// The same for sounds that are not files, such as a line that was made up a moment ago.
export function play(sounds, near, phone) {
  hushVoice();
  if (!sounds.length || !sounds.every(Boolean)) return 0; // half a sentence is worse than none
  const said = playVoice(sounds, near, phone);
  stopLast = said?.stop;
  return said?.ms ?? 0;
}
export function hushVoice() {
  stopLast?.();
  stopLast = null;
}
