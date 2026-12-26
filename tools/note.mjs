// Reads a handwritten note with two models of Sarvam's at once. One copies out the words, whatever they are. The
// other only says which of the three notes in the language pack it looks like, and helps when the copy fails.
import { chat, decide } from './sarvam.mjs';
import { readPack } from './voice.mjs';

const LANGUAGES = readPack('en').langs;
export const SCRIPTS = {
  hi: 'Devanagari',
  mr: 'Devanagari',
  en: 'Latin',
  kn: 'Kannada',
  ta: 'Tamil',
  te: 'Telugu',
  ml: 'Malayalam',
  gu: 'Gujarati',
  bn: 'Bengali',
  pa: 'Gurmukhi',
  od: 'Oriya',
};

// Whether all letters are the player's own or English ones, with at most this share of English. A model that is
// lost often answers in a neighbouring script.
export const written = (text, lang, english = 1) => {
  const letters = (text ?? '').match(/\p{L}/gu) ?? [];
  const mine = letters.filter((c) => new RegExp(`\\p{Script=${SCRIPTS[lang]}}`, 'u').test(c)).length;
  const latin = lang === 'en' ? 0 : letters.filter((c) => /[a-z]/i.test(c)).length;
  return letters.length > 0 && mine + latin === letters.length && latin <= letters.length * english;
};

async function copy({ image, lang }, options) {
  const letters = `${SCRIPTS[lang]} script`;
  const text = await chat(
    {
      model: process.env.SARVAM_READ_MODEL || 'gemma4',
      temperature: 0,
      maxTokens: 80,
      ms: 5000,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: image } },
            {
              type: 'text',
              text: `This is a short note written by hand, either in ${LANGUAGES[lang]} (${letters}) or in English letters. Copy out exactly what is written. Do not translate, correct or explain. If there are only scribbles, answer with a single dash.`,
            },
          ],
        },
      ],
    },
    options,
  );
  const line = text?.replace(/\s+/g, ' ').slice(0, 160);
  return written(line, lang) ? line : null;
}

// It reads the southern scripts far better when it is shown how the words look, so every choice carries the
// player's own lines from the language pack as examples.
async function resemble({ image, lang }, options) {
  const { chit, rounds } = readPack(lang);
  const lines = [...chit.notes, ...rounds.flatMap((r) => r.excuses)];
  const like = (story) =>
    lines
      .filter((l) => l.story === story)
      .map((l) => `"${l.say}"`)
      .join(' ');
  const answers = await decide(
    {
      state: `A child left this handwritten note for their mother. It is in ${LANGUAGES[lang]}, or in English. Look at the letters of each word.`,
      images: [image],
      questions: {
        story: {
          type: 'choice',
          instructions: 'Which words are in the handwritten note?',
          criteria: {
            truth: `"I", "ate", "hungry" or "sorry", as in ${like('truth')}`,
            water: `"water", as in ${like('water')}`,
            cat: `"cat", as in ${like('cat')}`,
            unclear: 'None of these, or only scribbles',
          },
        },
      },
    },
    options,
  );
  const { choice, probabilities } = answers?.story ?? {};
  return choice && choice !== 'unclear' ? { story: choice, sure: probabilities[choice] } : null;
}

// Returns { text, looks }: the words or null, and { story, sure } or null.
export async function readNote(note, options) {
  const [text, looks] = await Promise.all([copy(note, options), resemble(note, options)]);
  return { text, looks };
}
