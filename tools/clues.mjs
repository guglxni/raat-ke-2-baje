// Spells each neighbour's second question in every player's script, with Sarvam transliteration.
// Run it once on your computer. The game only reads web/clues.json, so no key reaches a browser.
//   npm run clues               make what is missing
//   npm run clues -- --force    make everything again
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { languages, readPack } from './voice.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const script = (lang) => (lang === 'mr' ? 'hi' : lang); // Hindi and Marathi share one

// Sarvam goes between English letters and an Indian script, so every line passes through English letters.
export async function makeClues(spell, old = {}, force = false) {
  const langs = languages();
  const next = Object.fromEntries(langs.map((l) => [l, {}]));
  for (const her of langs) {
    const { code, rounds } = readPack(her);
    const of = rounds[1].ask;
    let latin = her === 'en' ? of : null;
    for (const you of langs) {
      if (script(you) === script(her)) continue;
      const kept = old[you]?.[her];
      if (!force && kept?.of === of) {
        next[you][her] = kept;
        continue;
      }
      latin ??= await spell(of, code, 'en-IN');
      const text = you === 'en' ? latin : await spell(latin, 'en-IN', readPack(you).code);
      next[you][her] = { of, text };
    }
  }
  return next;
}

async function sarvam(input, source_language_code, target_language_code) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://api.sarvam.ai/transliterate', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'api-subscription-key': process.env.SARVAM_API_KEY },
      body: JSON.stringify({ input, source_language_code, target_language_code }),
      signal: AbortSignal.timeout(30_000),
    });
    if (res.ok) return (await res.json()).transliterated_text;
    const reason = (await res.text()).slice(0, 300);
    if ((res.status !== 429 && res.status < 500) || attempt === 4)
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
