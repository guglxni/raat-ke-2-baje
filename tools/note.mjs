// Asks Sarvam what a handwritten note says. Runs on our server, so the key never reaches the browser.
// The model only picks one of these stories. The game decides what each one costs.
const STORIES = {
  truth: 'The writer admits they ate the noodles, says sorry, or says they were hungry',
  water: 'The writer says they only drank water, or denies eating the noodles',
  cat: 'The writer blames the cat, or somebody else, or there is a drawing of a cat',
  unclear: 'Nothing readable, only scribbles, or it is about something else',
};
const LANGUAGES = new Intl.DisplayNames('en', { type: 'language' });

export async function readNote({ image, lang }, { key = process.env.SARVAM_API_KEY, call = fetch } = {}) {
  if (!key) return null;
  const res = await call('https://api.sarvam.ai/v2/systemone', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'api-subscription-key': key },
    body: JSON.stringify({
      model: process.env.SARVAM_NOTE_MODEL || 'clef',
      state: `Noodles went missing in the night. A child left this handwritten note for their mother. It is probably in ${LANGUAGES.of(lang === 'od' ? 'or' : lang)}, in its own script or in English letters, or in English.`,
      images: [image],
      questions: {
        story: {
          type: 'choice',
          instructions: 'What does the handwritten note say about who ate the noodles?',
          criteria: STORIES,
        },
      },
    }),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`Sarvam said ${res.status}`);
  const { choice, probabilities } = (await res.json()).answers.story;
  return choice !== 'unclear' && probabilities[choice] >= 0.5 ? choice : null;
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
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image) || !/^[a-z]{2}$/.test(lang))
      return send(400, {});
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) [minute, used] = [now, 0];
    if (++used > 20) return send(200, { story: null });
    return send(200, { story: await readNote({ image, lang }, options) });
  } catch (e) {
    console.warn('Could not read the note:', e.message);
    return send(200, { story: null });
  }
}
