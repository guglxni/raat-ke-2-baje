// Respells words from one Indian script in another, letter by letter, keeping how they sound.
// Unicode lays these scripts out in the same order, so most letters only move to another block.
// The rest of this file is where the scripts, or the way people read them, differ.
const BLOCK = {
  hi: 0x900,
  mr: 0x900,
  bn: 0x980,
  pa: 0xa00,
  gu: 0xa80,
  od: 0xb00,
  ta: 0xb80,
  te: 0xc00,
  kn: 0xc80,
  ml: 0xd00,
};
const SOUTH = ['kn', 'te', 'ml', 'ta'];
const SAYS_LAST_A = [...SOUTH, 'od']; // the others drop the "a" at the end of a word
const swap = (text, pairs) =>
  pairs.split(' ').reduce((t, p) => {
    const [from, to] = p.split('>');
    return t.replaceAll(from, to);
  }, text);
const move = (text, from, to) =>
  [...text]
    .map((c) => {
      const at = c.codePointAt(0) - from;
      return at >= 0 && at < 0x80 ? String.fromCodePoint(to + at) : c;
    })
    .join('');

const CONSONANT = '[\u0915-\u0939\u0958-\u095f]\u093c?';
const LETTER = '[\u0900-\u097f]';
const STOP = '[कखगघचछजझटठडढतथदधपफबभ]';
const re = (source) => new RegExp(source, 'g');

// Every script goes through Devanagari, which has a letter for everything here.
function toDevanagari(text, from) {
  let t = text.normalize('NFC');
  if (from === 'bn') {
    t = t.replace(/(পড়ল|এত)(?=[ ?])/g, '$1ো'); // said with an "o" that is not written
    t = swap(t, 'য়>\u09df য>জ \u09df>য ড়>\u09dc ঢ়>\u09dd');
  }
  if (from === 'od') t = swap(t, 'ଯ>ଜ ୟ>ଯ ୱ>ଵ ଡ଼>\u0b5c');
  if (from === 'ml') t = swap(t, 'ൻ>ന് ർ>ര് ൽ>ല് ൾ>ള് ൺ>ണ്');
  t = move(t, BLOCK[from], BLOCK.hi);
  if (from === 'pa') t = t.replace(re(`\u0971(${CONSONANT})`), '$1\u094d$1').replaceAll('\u0970', '\u0902');
  if (from === 'ta' || from === 'ml') t = swap(t, 'ऩ>न ऱ>र ऴ>ळ');
  // Tamil writes hard and soft letters alike. They are soft after a nasal and between vowels.
  const soft = { ta: { क: 'ग', च: 'स', ट: 'ड', त: 'द', प: 'ब' }, ml: { ट: 'ड' } }[from];
  if (soft)
    t = t.replace(re(`(?<=[ङञणनम]\u094d|(?<!\u094d)${LETTER})[कचटतप](?!\u094d)`), (c, at) =>
      t[at - 1] === '\u094d' && !'ङञणनम'.includes(t[at - 2]) ? c : (soft[c] ?? c),
    );
  // At the end of a word this dot is a nasal vowel, not an "m". In Marathi it only makes the "a" longer.
  if (['hi', 'gu', 'pa'].includes(from)) t = t.replace(re(`\u0902(?!${LETTER})`), '\u0901');
  if (from === 'mr') t = t.replace(re(`(${CONSONANT})\u0902(?!${LETTER})`), '$1ा').replaceAll('ंय', 'य');
  return t;
}
function fromDevanagari(text, to) {
  let t = text;
  if (!SOUTH.includes(to)) t = swap(t, 'ऎ>ए ॆ>े ऒ>ओ ॊ>ो');
  if (!['hi', 'mr'].includes(to)) t = swap(t, 'ॉ>ा ॅ>े ऑ>आ');
  if (SOUTH.includes(to)) t = t.replaceAll('\u0901', '');
  if (['gu', 'pa'].includes(to)) t = t.replaceAll('\u0901', '\u0902');
  if (![...SOUTH, 'gu'].includes(to)) t = swap(t, 'ड़>\u095c ढ़>\u095d');
  else t = swap(t, 'ड़>ड ढ़>ढ \u095c>ड \u095d>ढ');
  // A nasal before another letter: some scripts write the letter, the others a dot.
  if (['ta', 'ml', 'bn', 'od'].includes(to))
    for (const [nasal, group] of Object.entries({ ङ: 'कखगघ', ञ: 'चछजझ', ण: 'टठडढ', न: 'तथदध', म: 'पफबभ' }))
      t = t.replace(re(`\u0902(?=[${group}])`), `${nasal}\u094d`);
  else t = t.replace(re(`[ङञणनम]\u094d(?=${STOP})`), '\u0902');
  if (to === 'bn') t = swap(t, 'है>ह्याय य>\u095f \u094d\u095f>\u094dय व>भ ळ>ल');
  if (to === 'od') t = swap(t, 'य>\u095f व>\u0971');
  if (to === 'pa') {
    t = swap(t, 'न्न>\u0902न म्म>\u0902म');
    t = t.replace(re(`(${CONSONANT})\u094d\\1`), '\u0971$1');
    t = swap(t, 'ष>श ्या>िआ ्यु>िउ ्यू>िऊ ्ये>िए ्य>िअ');
    t = t.replace(/\u094d(?![रवह])/g, ''); // only these three are written joined
    t = t.replace(/(?<=[\u0915-\u0939\u093c\u0958-\u095fिुूअइउ])\u0902/g, '\u0970');
  }
  if (to === 'ta') {
    t = t.replace(/[खगघ]/g, 'क').replace(/[छझ]/g, 'च').replace(/[ठडढ]/g, 'ट');
    t = t.replace(/[थदध]/g, 'त').replace(/[फबभ]/g, 'प').replaceAll('श', 'ष').replaceAll('\u0902', 'म्');
    t = t.replace(re(`(?<=${LETTER})न(?!\u094dत)`), 'ऩ'); // one n starts words, the other does not
  }
  return move(t, BLOCK.hi, BLOCK[to]);
}
export function respell(text, from, to) {
  let t = toDevanagari(text, from);
  const last = re(`(?<=${LETTER})(${CONSONANT})(?!${LETTER})`);
  if (SAYS_LAST_A.includes(from) && !SAYS_LAST_A.includes(to)) t = t.replace(last, '$1ा');
  if (!SAYS_LAST_A.includes(from) && SAYS_LAST_A.includes(to)) t = t.replace(last, '$1\u094d');
  return fromDevanagari(t, to);
}
