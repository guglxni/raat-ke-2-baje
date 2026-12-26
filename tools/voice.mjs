// Records Mummy's lines, and everybody else's, with Sarvam text to speech, once, on your computer.
// The game only plays the finished files, so no key ever reaches a browser.
//   npm run voice -- --list            what is missing, without calling Sarvam
//   npm run voice -- hi ta             record what is missing in Hindi and Tamil (no names: all 11)
//   npm run voice -- hi --force        record Hindi again, after changing the speaker
//   npm run voice -- hi --try=a,b,c    a question, a reply and a shout per speaker, saved in test-results/voices
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import bhaiya from './characters/bhaiya.mjs';
import dadi from './characters/dadi.mjs';
import nani from './characters/nani.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const VOICE = join(ROOT, 'web/voice');
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
export const readPack = (lang) => readJson(join(ROOT, `web/lang/${lang}.json`));
export const languages = () =>
  readdirSync(join(ROOT, 'web/lang'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace('.json', ''));

// Everything Mummy can say, and the neighbours, who borrow her voice in their own language. The angrier the line, the faster she says it.
export function mummyLines(pack) {
  return [
    ...pack.rounds.flatMap((r, i) => [
      { id: `${i + 1}-ask`, text: r.ask, pace: 1 + i * 0.05 },
      ...r.excuses.map((e) => ({ id: `${i + 1}-${e.story}`, text: e.reply, pace: 1 })),
    ]),
    { id: 'changed', text: pack.changed, pace: 1.05 },
    ...Object.entries(pack.tone).map(([k, text]) => ({ id: `tone-${k}`, text, pace: 1.05 })),
    { id: 'silent', text: pack.silent, pace: 1 },
    { id: 'caught', text: pack.caught, pace: 1.15 },
    { id: 'aunty-sleep', text: pack.building.sleep, pace: 1 },
    { id: 'aunty-what', text: pack.building.what, pace: 1.05 },
    { id: 'chit-reading', text: pack.chit.reading, pace: 1 },
    { id: 'chit-unclear', text: pack.chit.unclear, pace: 1 },
    ...pack.chit.notes.map((n) => ({ id: `chit-${n.story}`, text: n.reply, pace: 1 })),
  ];
}

// The script of the people in the later levels, for when there is no server to make up new lines. Each has a voice
// of their own. The game loads a file whose name starts with one of theirs only when you visit them.
const PEOPLE = { nani, bhaiya, dadi };
const theirLines = (pack) =>
  Object.entries(PEOPLE).flatMap(([who, { pace }]) => {
    const { rounds, yes, no, louder, bye, code } = pack[who];
    const lines = {
      ...Object.fromEntries(rounds.map((r, i) => [`${i + 1}-ask`, r.ask])),
      ...Object.fromEntries(rounds.flatMap((r, i) => (r.tale ? [[`${i + 1}-tale`, r.tale]] : []))),
      yes,
      no,
      louder,
      ...bye,
      ...(code && { code }),
    };
    return Object.entries(lines).map(([id, text]) => ({ id: `${who}-${id}`, text, pace, who }));
  });
export const allLines = (pack) => [...mummyLines(pack), ...theirLines(pack)];

// The index maps the exact words to a file, so an edited line goes quiet instead of saying the old words.
export async function record(langs, speak, { force = false, dir = VOICE, log = console.log } = {}) {
  const indexFile = join(dir, 'index.json');
  const index = existsSync(indexFile) ? readJson(indexFile) : {};
  let made = 0;
  for (const lang of langs) {
    const pack = readPack(lang);
    const old = index[lang] ?? {};
    const next = {};
    const save = () => writeFileSync(indexFile, JSON.stringify({ ...index, [lang]: next }, null, 2) + '\n');
    for (const line of allLines(pack)) {
      const file = `${lang}/${line.id}.mp3`;
      if (force || old[line.text] !== file || !existsSync(join(dir, file))) {
        const audio = await speak({ ...line, lang, code: pack.code });
        mkdirSync(join(dir, lang), { recursive: true });
        writeFileSync(join(dir, file), audio);
        made++;
        log(`  ${file}  ${line.text}`);
      }
      next[line.text] = file;
      save(); // after every line, so a dropped connection loses nothing
    }
    index[lang] = next;
  }
  return made;
}

const setting = (name, lang) => process.env[`${name}_${lang.toUpperCase()}`] || process.env[name];
// The newer catalogue has a speaker for each language. Without its model, or a speaker, one voice speaks them all.
export function voiceOf(person, lang) {
  const model = person.voices[lang] ? (process.env.SARVAM_TTS_MODEL ?? '') : '';
  return { model, speaker: model ? person.voices[lang] : person.speaker };
}
async function sarvam({ text, pace, lang, code, who, ...given }) {
  const { speaker, model } = who
    ? voiceOf(PEOPLE[who], lang)
    : {
        speaker: given.speaker ?? setting('SARVAM_TTS_SPEAKER', lang),
        model: setting('SARVAM_TTS_MODEL', lang),
      };
  const body = {
    text,
    language_code: code,
    speaker,
    pace,
    output_audio_codec: 'mp3',
    speech_sample_rate: 24000,
    ...(model && { model }),
  };
  for (let attempt = 1; ; attempt++) {
    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'api-subscription-key': process.env.SARVAM_API_KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    if (res.ok) {
      const audio = (await res.json()).audios?.[0];
      if (!audio) throw new Error('Sarvam answered without any audio.');
      return Buffer.from(audio, 'base64');
    }
    const reason = (await res.text()).slice(0, 300);
    if ((res.status !== 429 && res.status < 500) || attempt === 4)
      throw new Error(`Sarvam said ${res.status}: ${reason}`);
    await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
  }
}

async function main(args) {
  const flags = args.filter((a) => a.startsWith('--'));
  const names = args.filter((a) => !a.startsWith('--'));
  const force = flags.includes('--force');
  const speakers = flags
    .find((f) => f.startsWith('--try='))
    ?.slice(6)
    .split(',')
    .filter(Boolean);
  const unknown = names.filter((n) => !languages().includes(n));
  if (unknown.length)
    throw new Error(`No language called ${unknown.join(', ')}. Try ${languages().join(' ')}.`);
  const langs = names.length ? names : languages();

  if (flags.includes('--list')) {
    const index = readJson(join(VOICE, 'index.json'));
    for (const lang of langs) {
      const lines = allLines(readPack(lang));
      const missing = lines.filter((l) => !index[lang]?.[l.text]);
      const letters = missing.reduce((n, l) => n + l.text.length, 0);
      console.log(
        `${lang}: ${lines.length - missing.length} of ${lines.length} recorded, ${letters} characters to go`,
      );
    }
    return;
  }

  if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));
  if (!process.env.SARVAM_API_KEY)
    throw new Error('SARVAM_API_KEY is empty. Paste your key into .env, then run this again.');

  if (speakers) {
    const lang = langs[0];
    const pack = readPack(lang);
    const out = join(ROOT, 'test-results/voices');
    mkdirSync(out, { recursive: true });
    const sample = mummyLines(pack).filter((l) => ['1-ask', '1-cat', 'caught'].includes(l.id));
    for (const speaker of speakers) {
      const file = join(out, `${lang}-${speaker.replace(/[^\w-]/g, '_')}.mp3`);
      const parts = [];
      for (const line of sample) parts.push(await sarvam({ ...line, lang, code: pack.code, speaker }));
      writeFileSync(file, Buffer.concat(parts)); // MP3 files can simply be joined
      console.log(`  ${file}`);
    }
    return;
  }

  for (const lang of langs)
    if (!setting('SARVAM_TTS_SPEAKER', lang))
      throw new Error(
        'SARVAM_TTS_SPEAKER is empty. Choose a voice for Mummy with --try, then put its name in .env.',
      );
  console.log(`Recorded ${await record(langs, sarvam, { force })} new lines.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  await main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
