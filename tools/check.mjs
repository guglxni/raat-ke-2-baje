// Fast checks that need no browser: language packs, file references, syntax and leaked keys.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allLines } from './voice.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const problems = [];
const fail = (message) => problems.push(message);
const read = (file) => readFileSync(file, 'utf8');

// 1. Every language pack has the same shape as Hindi, and the same score for each excuse.
const shape = (value, path = '') => {
  if (Array.isArray(value)) return value.flatMap((v, i) => shape(v, `${path}[${i}]`));
  if (value && typeof value === 'object')
    return Object.keys(value)
      .sort()
      .flatMap((k) => shape(value[k], path ? `${path}.${k}` : k));
  if (typeof value === 'string' && !value.trim()) fail(`${path} is empty`);
  return [`${path}:${typeof value}`];
};
const rules = (pack) =>
  [
    ...[pack, pack.nani, pack.bhaiya, pack.dadi].flatMap((p) => p.rounds.map((r) => r.excuses)),
    pack.chit.notes,
  ]
    .map((list) => list.map((e) => `${e.story}:${e.shak}`).join(' '))
    .join(' / ');
const main = read('web/js/main.js');
const listed = [...main.match(/const LANGS = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const files = readdirSync('web/lang').map((f) => f.replace('.json', ''));
for (const l of listed) if (!files.includes(l)) fail(`LANGS lists "${l}" but web/lang/${l}.json is missing`);
for (const f of files) if (!listed.includes(f)) fail(`web/lang/${f}.json exists but is not in LANGS`);
const hindi = JSON.parse(read('web/lang/hi.json'));
for (const f of files) {
  const pack = JSON.parse(read(`web/lang/${f}.json`));
  const want = new Set(shape(hindi));
  const got = new Set(shape(pack));
  for (const k of want) if (!got.has(k)) fail(`${f}.json is missing ${k}`);
  for (const k of got) if (!want.has(k)) fail(`${f}.json has an extra ${k}`);
  if (rules(pack) !== rules(hindi)) fail(`${f}.json has different stories or scores from hi.json`);
}

for (const l of files) if (!hindi.langs[l]) fail(`the packs have no name for "${l}" under langs`);

// 2. Everything the page and the scene ask for exists.
const importMap = JSON.parse(
  read('web/index.html').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1],
);
for (const [name, target] of Object.entries(importMap.imports))
  if (!existsSync(join('web', target))) fail(`import map: ${name} points at a missing ${target}`);
const models = [
  ...read('web/js/kitchen.js')
    .match(/const MODELS = \[([^\]]+)\]/)[1]
    .matchAll(/'(\w+)'/g),
];
for (const [, m] of models) {
  if (!existsSync(`web/models/${m}.glb`)) fail(`web/models/${m}.glb is missing`);
  if (!existsSync(`models/${m}.sculta`)) fail(`models/${m}.sculta is missing`);
}
for (const [, url] of read('web/style.css').matchAll(/url\(['"]?(vendor\/[^'")]+)/g))
  if (!existsSync(join('web', url))) fail(`style.css asks for a missing ${url}`);

// 3. Every recording exists and says a line that is still in the game.
const voices = JSON.parse(read('web/voice/index.json'));
let recorded = 0;
for (const [f, lines] of Object.entries(voices)) {
  if (!files.includes(f)) {
    fail(`web/voice/index.json lists "${f}", which is not a language`);
    continue;
  }
  const said = new Set(allLines(JSON.parse(read(`web/lang/${f}.json`))).map((l) => l.text));
  for (const [text, file] of Object.entries(lines)) {
    recorded++;
    if (!existsSync(join('web/voice', file))) fail(`web/voice/${file} is missing`);
    // Not a failure: a translator can fix a line without a key. That line is silent until it is recorded again.
    if (!said.has(text)) console.log(`Old recording, run npm run voice -- ${f}: ${text}`);
  }
}

for (const [f, clues] of Object.entries(JSON.parse(read('web/clues.json'))))
  for (const [her, clue] of Object.entries(clues))
    if (JSON.parse(read(`web/lang/${her}.json`)).rounds[1].ask !== clue.of)
      console.log(`Old clue, run npm run clues: ${her} for ${f}`);

// 4. Our own scripts parse.
for (const dir of ['web/js', 'tools', 'tools/characters', 'tests'])
  for (const f of readdirSync(dir).filter((f) => /\.m?js$/.test(f)))
    try {
      execFileSync(process.execPath, ['--check', join(dir, f)], {
        stdio: 'pipe',
      });
    } catch (e) {
      fail(`${dir}/${f} does not parse: ${String(e.stderr).split('\n')[0]}`);
    }

// 5. No keys and no .env in version control.
let tracked = [];
try {
  tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
} catch {
  console.log('Not a git checkout, so the key scan was skipped.');
}
for (const f of tracked) {
  if (/(^|\/)\.env$/.test(f)) fail(`${f} must not be committed`);
  if (/\.(glb|woff2|png|webp|mp3)$|^web\/vendor\/|package-lock/.test(f) || !existsSync(f)) continue;
  if (
    /\bsk_[A-Za-z0-9_-]{12,}|\bgh[pousr]_[A-Za-z0-9]{20,}|SARVAM_API_KEY\s*=\s*['"]?[A-Za-z0-9_-]{12,}/.test(
      read(f),
    )
  )
    fail(`${f} looks like it contains a key`);
}

if (problems.length) {
  console.error(problems.map((p) => `  x ${p}`).join('\n'));
  process.exit(1);
}
console.log(
  `OK: ${files.length} languages, ${models.length} models, ${recorded} recorded lines, ${tracked.length} tracked files.`,
);
