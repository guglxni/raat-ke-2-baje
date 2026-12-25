// Asks Sarvam what a handwritten note says. Runs on our server, so the key never reaches the browser.
// The model only picks one of these stories. The game decides what each one costs.
import { readPack } from './voice.mjs';

// It reads the southern scripts far better when it is shown how the words look, so every choice carries the
// player's own lines from the language pack as examples.
function stories(lang) {
  const { chit, rounds } = readPack(lang);
  const lines = [...chit.notes, ...rounds.flatMap((r) => r.excuses)];
  const like = (story) =>
    lines
      .filter((l) => l.story === story)
      .map((l) => `"${l.say}"`)
      .join(' ');
  return {
    truth: `"I", "ate", "hungry" or "sorry", as in ${like('truth')}`,
    water: `"water", as in ${like('water')}`,
    cat: `"cat", as in ${like('cat')}`,
    unclear: 'None of these, or only scribbles',
  };
}
// Below this it often mistakes one story for another, and being misread is worse than being asked.
const SURE = 0.55;
const LANGUAGES = readPack('en').langs;

export async function readNote({ image, lang }, { key = process.env.SARVAM_API_KEY, call = fetch } = {}) {
  if (!key) return null;
  const res = await call('https://api.sarvam.ai/v2/systemone', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'api-subscription-key': key },
    body: JSON.stringify({
      model: process.env.SARVAM_NOTE_MODEL || 'clef',
      state: `A child left this handwritten note for their mother. It is in ${LANGUAGES[lang]}, or in English. Look at the letters of each word.`,
      images: [image],
      questions: {
        story: {
          type: 'choice',
          instructions: 'Which words are in the handwritten note?',
          criteria: stories(lang),
        },
      },
    }),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`Sarvam said ${res.status}`);
  const { choice, probabilities } = (await res.json()).answers.story;
  return choice !== 'unclear' && probabilities[choice] >= SURE ? choice : null;
}

// POST /api/note. Every answer is 200 with a story or null, because the game has a scripted way on.
const MAX = 400_000; // characters: a note is about 30,000
let minute = 0,
  used = 0;
export async function handleNote(req, res, options) {
  const send = (status, body) =>
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
  try {
    // Another website open in the same browser must not be able to spend the key.
    if (new URL(req.headers.origin ?? 'http://none').host !== req.headers.host) return send(403, {});
    let text = '';
    for await (const part of req) if ((text += part).length > MAX) return send(413, {});
    const { image, lang } = JSON.parse(text);
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image) || !Object.hasOwn(LANGUAGES, lang))
      return send(400, {});
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) [minute, used] = [now, 0];
    if (++used > 20 || !(options?.allow?.() ?? true)) return send(200, { story: null });
    return send(200, { story: await readNote({ image, lang }, options) });
  } catch (e) {
    console.warn('Could not read the note:', e.message);
    return send(200, { story: null });
  }
}
