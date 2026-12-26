// Asks our own server what Mummy says to this, in her own words. See docs/SARVAM.md.
// Null means that the game goes on with its script: no server, no key, too slow, or enough for today.
import { addLine } from './voice.js';

const LONGEST_MS = 5000; // most of it passes while she walks to the kitchen

// `pick` is the excuse, and `image` a drawn note. Gives { text, story, shak, changed, reply }.
export async function askMummy({ lang, place, round = 0, past = [], used = [], pick, image, changed }) {
  try {
    const r = await fetch('api/mummy', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        lang,
        place,
        round,
        past,
        used,
        changed,
        ...(image ? { image } : { text: pick.say, story: pick.story }),
      }),
      signal: AbortSignal.timeout(image ? 8000 : LONGEST_MS),
    });
    if (!r.ok) return null;
    const { voice, ...hers } = await r.json();
    if (hers.reply && voice) await addLine(hers.reply, voice);
    return hers;
  } catch {
    return null;
  }
}
