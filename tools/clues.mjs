// Spells each neighbour's second question in every player's script. Sarvam does the ones to and from English.
// Run it once on your computer. The game only reads web/clues.json, so no key reaches a browser.
//   npm run clues               make what is missing
//   npm run clues -- --force    make everything again
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { respell } from './script.mjs';
import { languages, readPack } from './voice.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const script = (lang) => (lang === 'mr' ? 'hi' : lang); // Hindi and Marathi share one

// Sarvam transliterates to and from English letters. Between two Indian scripts it would have to pass through
// English, which loses too many sounds, so script.mjs respells those letter by letter instead.
// Sarvam also reads these languages better once they are in Hindi's script, and Punjabi one word at a time.
const THROUGH_HINDI = ['bn', 'gu', 'kn', 'te', 'ml'];
async function inEnglish(text, her, spell) {
  if (THROUGH_HINDI.includes(her)) return spell(respell(text, her, 'hi'), 'hi-IN', 'en-IN');
  if (her !== 'pa') return spell(text, readPack(her).code, 'en-IN');
  const words = [];
  for (const w of text.split(' ')) words.push((await spell(w, 'pa-IN', 'en-IN')).toLowerCase());
  return words.join(' ').replace(/(^|[?.!] )(\w)/g, (s) => s.toUpperCase());
}

const respelled = async (text, her, you, spell) => {
  if (you === 'en') return inEnglish(text, her, spell);
  return her === 'en' ? spell(text, 'en-IN', readPack(you).code) : respell(text, her, you);
};
// For a line that a neighbour has just made up. Null when both languages share a script.
export const spellFor = async (text, her, you, spell = quickly) =>
  script(you) === script(her) ? null : respelled(text, her, you, spell);

export async function makeClues(spell, old = {}, force = false) {
  const langs = languages();
  const next = Object.fromEntries(langs.map((l) => [l, {}]));
  for (const her of langs) {
    const of = readPack(her).rounds[1].ask;
    for (const you of langs) {
      if (script(you) === script(her)) continue;
      const kept = old[you]?.[her];
      if (!force && kept?.of === of) next[you][her] = kept;
      else {
        next[you][her] = { of, text: await respelled(of, her, you, spell) };
      }
    }
  }
  return next;
}

// A player is waiting, so one try.
const quickly = (...words) => sarvam(...words, 1, 3000);
async function sarvam(input, source_language_code, target_language_code, tries = 4, ms = 30_000) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://api.sarvam.ai/transliterate', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'api-subscription-key': process.env.SARVAM_API_KEY },
      body: JSON.stringify({ input, source_language_code, target_language_code }),
      signal: AbortSignal.timeout(ms),
    });
    if (res.ok) {
      const { transliterated_text } = await res.json();
      if (target_language_code !== 'en-IN') return transliterated_text;
      return transliterated_text.normalize('NFD').replace(/\p{M}/gu, ''); // sometimes it adds dots and lines
    }
    const reason = (await res.text()).slice(0, 300);
    if ((res.status !== 429 && res.status < 500) || attempt === tries)
      throw new Error(`Sarvam said ${res.status}: ${reason}`);
    await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(ROOT, 'web/clues.json');
  if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));
  if (!process.env.SARVAM_API_KEY) {
    console.error('SARVAM_API_KEY is empty. Paste your key into .env, then run this again.');
    process.exit(1);
  }
  const old = JSON.parse(readFileSync(file, 'utf8'));
  const clues = await makeClues(sarvam, old, process.argv.includes('--force'));
  writeFileSync(file, JSON.stringify(clues, null, 2) + '\n');
  console.log(`Wrote ${Object.values(clues).reduce((n, c) => n + Object.keys(c).length, 0)} clues.`);
}
