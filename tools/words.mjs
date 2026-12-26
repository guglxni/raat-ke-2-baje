// What the characters in the later levels say, whoever makes it up.
import { randomInt } from 'node:crypto';
import { readPack } from './voice.mjs';

const SCRIPT = {
  hi: 'Devanagari',
  mr: 'Devanagari',
  bn: 'Bengali',
  pa: 'Gurmukhi',
  gu: 'Gujarati',
  od: 'Oriya',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
  en: 'Latin',
};
export const NAMES = readPack('en').langs;
export const pick = (list) => list[randomInt(list.length)];

// What a character says must be short, in the player's language and without stage directions.
export function tidy(text, lang, longest = 260) {
  const t = text
    ?.replace(/\*[^*]*\*|\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/^\s*(nani|dadi|watchman|bhaiya)\s*:/i, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s"'“”]+|[\s"'“”]+$/g, '');
  if (!t || t.length > longest) return null;
  const letters = t.match(/\p{L}/gu)?.length ?? 0,
    own = t.match(new RegExp(`\\p{Script=${SCRIPT[lang]}}`, 'gu'))?.length ?? 0;
  // English words are fine, but a letter from a third script is a slip of the model, and the voice trips over it.
  const foreign = new RegExp(
    `(?=\\p{L})[^\\p{Script=${SCRIPT[lang]}}\\p{Script=Latin}\\p{Script=Common}]`,
    'u',
  );
  return letters && own / letters > 0.4 && !foreign.test(t) ? t : null;
}
