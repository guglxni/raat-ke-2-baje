// Decides which excuse the player is saying, from words that may be half finished or spelled another way.
const ENOUGH = 0.5; // of an excuse, before Mummy accepts it
const LEAD = 0.15; // ahead of the next best, or it is a guess

const clean = (s) =>
  s
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u093c\u09bc\u0a3c\u0abc\u0b3c\u200b-\u200d]/g, '') // dots under letters, and joiners: often left out
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '');
const split = (s) => clean(s).split(/\s+/).filter(Boolean);

function alike(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  const k = 1 - row[b.length] / Math.max(a.length, b.length);
  return k >= 0.6 ? k : 0;
}

// The best way to lay the heard words along the excuse, in order. Speech to text may join or split a word.
function align(words, heard, weight) {
  const memo = new Map();
  const best = (i, j) => {
    if (i >= words.length || j >= heard.length) return { sum: 0, said: [] };
    const id = i * 1000 + j;
    if (memo.has(id)) return memo.get(id);
    let top = best(i + 1, j);
    const other = best(i, j + 1);
    if (other.sum > top.sum) top = other;
    for (const [a, b] of [
      [1, 1],
      [1, 2],
      [2, 1],
    ]) {
      if (i + a > words.length || j + b > heard.length) continue;
      const k = alike(words.slice(i, i + a).join(''), heard.slice(j, j + b).join(''));
      if (k < (a + b > 2 ? 0.85 : 0.6)) continue; // a join must be close, or half of it passes for the whole
      const rest = best(i + a, j + b),
        sum = rest.sum + k * (weight[i] + (a === 2 ? weight[i + 1] : 0));
      if (sum > top.sum) top = { sum, said: [i, ...(a === 2 ? [i + 1] : []), ...rest.said] };
    }
    memo.set(id, top);
    return top;
  };
  return best(0, 0);
}

// Returns null, or { index, said, part, sure }: which excuse, which of its space-separated words were heard,
// how much of it that is from 0 to 1, and whether that is enough to answer with.
export function match(excuses, text) {
  const heard = split(text).slice(-40),
    lists = excuses.map((e) => e.split(' ').map((w) => clean(w))),
    single = lists.every((l) => l.length === 1), // names of languages: nothing is shared, only similar
    scores = lists.map((words) => {
      // "Mummy" is in every excuse, so hearing it says little. "Cat" is in one. Tiny words like "was" say little too.
      const shared = words.map((w) => (single ? 1 : lists.filter((l) => l.some((o) => alike(w, o))).length)),
        weight = words.map((w, i) => Math.min(5, w.length) / (shared[i] || 1) ** 2),
        { sum, said } = align(words, heard, weight),
        telling = said.some((i) => shared[i] === 1);
      return { said, part: telling ? sum / weight.reduce((a, b) => a + b, 0) : 0 };
    }),
    order = scores.map((s, index) => ({ index, ...s })).sort((a, b) => b.part - a.part),
    [first, second] = order;
  if (first.part < 0.2 || first.part - (second?.part ?? 0) < LEAD) return null;
  return { ...first, sure: first.part >= ENOUGH };
}
