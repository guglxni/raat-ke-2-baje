import { createScene } from './kitchen.js';
import { startAudio, setMuted, setTension, quieten, sfx } from './audio.js';
import { loadVoice, loadLines, speak, play, hushVoice } from './voice.js';
import { createLevels } from './levels.js';
import { createTalks } from './talk.js';
import { openMic, closeMic, onAudio } from './mic.js';
import { createAccount } from './account.js';
import { createShare, readDare, scoreOf, lastWords } from './score.js';
import { listen } from './listen.js';
import { askMummy, keepNotebook, notebook } from './answer.js';
import { match } from './match.js';
import { listenForTone, TONE_SHAK } from './tone.js';

const LANGS = ['hi', 'en', 'kn', 'ta', 'te', 'ml', 'mr', 'gu', 'bn', 'pa', 'od'];
const LIMIT = 75; // suspicion at which Mummy switches the light on
const ANSWER_MS = 8000;
const SPEAK_MS = 10000; // saying it takes longer than tapping it
const MIC_MS = 8000; // to open the microphone, with time to answer the browser's question
const ASKS = 2; // questions of her own in one game, or it never ends
const STEP_MS = 850; // to see each thing she does
const OWN = { shak: 18 }; // an excuse of your own, when nobody could judge it
const GRACE_MS = 3500; // for a player who is still talking when the match burns out
const $ = (id) => document.getElementById(id),
  wide = () => innerWidth >= 900;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ICON = {
  dabba: '<path d="M5 9h14v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM4 6h16v2H4zM10 3h4v2h-4z"/>',
  matka:
    '<path d="M8 3h8v2l-1.500 2.200C19 8.500 21 11 21 14c0 4-4 7-9 7s-9-3-9-7c0-3 2-5.500 6.500-6.800L8 5z"/>',
  fire: '<path d="M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-4 2-5 3-8 2 1 3 3 3 5 1-3 2-6 1-10z"/>',
  water: '<path d="M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z"/>',
  cat: '<path d="M4 3l5 4h6l5-4v10a8 8 0 0 1-16 0zM8.500 11a1.300 1.300 0 1 0 .01 0zM15.500 11a1.300 1.300 0 1 0 .01 0zM12 14l-1.500 1.500h3z" fill-rule="evenodd"/>',
  study: '<path d="M2 5c4-1.500 7-1 9 1v14c-2-2-5-2.500-9-1zM22 5c-4-1.500-7-1-9 1v14c2-2 5-2.500 9-1z"/>',
  truth:
    '<path d="M3 11h18c0 5-3 8-6 9H9c-3-1-6-4-6-9zM7 9c0-2 2-2 2-4M12 9c0-2 2-2 2-5M17 9c0-2 1-2 1-4" stroke="currentColor" stroke-width="1.600"/>',
  window:
    '<path d="M3 3h18v18H3zM5.500 5.500v5.500H11V5.500zm7.500 0v5.500h5.500V5.500zM5.500 13v5.500H11V13zm7.500 0v5.500h5.500V13z" fill-rule="evenodd"/>',
  talk: '<path d="M3 4h18v12h-9l-5 5v-5H3z"/>',
  chit: '<path d="M5 2h10l4 4v16H5zM8 9h8v2H8zm0 4h8v2H8zm0 4h5v2H8z" fill-rule="evenodd"/>',
  look: '<path d="M12 5c5 0 9 4 10 7-1 3-5 7-10 7S3 15 2 12c1-3 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.500a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z" fill-rule="evenodd"/>',
  steps:
    '<path d="M7 3c2 0 3 2 3 5s-1 4-3 4-3-1-3-4 1-5 3-5zM5 14h4v2a2 2 0 0 1-4 0zM17 7c2 0 3 2 3 5s-1 4-3 4-3-1-3-4 1-5 3-5zm-2 11h4v1a2 2 0 0 1-4 0z"/>',
  own: '<path d="M3 4h18v12h-9l-5 5v-5H3zM7 8v2h10V8zm0 3.500v2h6v-2z" fill-rule="evenodd"/>',
  quiet: '<path d="M4 11h3v2H4zm6.500 0h3v2h-3zM17 11h3v2h-3z"/>',
  on: '<path d="M3 9v6h4l5 4V5L7 9z"/><path d="M15 8q3 4 0 8M18 5q5 7 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  mic: '<path d="M12 2a3.500 3.500 0 0 1 3.500 3.500v6a3.500 3.500 0 0 1-7 0v-6A3.500 3.500 0 0 1 12 2z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  off: '<path d="M3 9v6h4l5 4V5L7 9z"/><path d="M15 9l6 6M21 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
};
ICON.phone =
  '<path d="M3 8c5-5 13-5 18 0v4h-5V9.500q-4-1.500-8 0V12H3zM7 13h10l2 7H5zM12 14.500a2 2 0 1 0 .01 0z" fill-rule="evenodd"/>';
ICON.gate =
  '<path d="M3 21V7l2-3 2 3v2h2V7l1-2 1 2v2h2V7l1-2 1 2v2h2V7l2-3 2 3v14h-2v-3H5v3zM7 11v5h2v-5zm4 0v5h2v-5zm4 0v5h2v-5z" fill-rule="evenodd"/>';
ICON.bed =
  '<path d="M2 5h2v8h16v-1a4 4 0 0 0-4-4h-6v4h11v8h-2v-3H4v3H2zM7 8a2 2 0 1 0 .01 0z" fill-rule="evenodd"/>';
const icon = (n) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICON[n]}</svg>`,
  STEPS = ['dabba', 'matka', 'fire'];

// In the order of levels.names in the language packs. `pack` is where the words are, and `room` where it happens.
const LEVELS = [
  { icon: 'dabba', room: 'kitchen', play: () => nextGoal() },
  { icon: 'window', room: 'kitchen', pack: 'building', play: () => levels.building() },
  { icon: 'chit', room: 'kitchen', pack: 'chit', play: () => levels.chit() },
  { icon: 'phone', room: 'hall', pack: 'nani', play: () => talks.nani() },
  { icon: 'gate', room: 'gate', pack: 'bhaiya', play: () => talks.bhaiya() },
  { icon: 'bed', room: 'bedroom', pack: 'dadi', play: () => talks.dadi() },
];

const [world, packs] = await Promise.all([
  createScene($('scene')),
  Promise.all(LANGS.map(async (l) => [l, await (await fetch(`lang/${l}.json`)).json()])).then(
    Object.fromEntries,
  ),
]);
let L = packs.hi,
  lang = 'hi',
  state = 'menu',
  round = 0,
  shak = 0,
  story = null,
  anchor = null,
  minute = 0,
  said = [],
  past = [], // what the player has said in this game
  used = [], // and what Mummy made up about it
  facts = [], // her notebook, or what the neighbours wrote in the group
  asked = 0, // questions of her own
  game = '', // a random name, so that she remembers this one
  remarked = new Set(), // tones Mummy has already commented on in this game
  run = 0,
  canPlay = false, // signed in, or on a server that does not ask for it
  canSpeak = false, // a server that can listen is behind this page
  speaking = false, // the player chose to say the excuses aloud
  level = 0,
  played = null, // the level that just ended
  tally = 0, // the suspicion it ended with
  result = null, // its score, and what the picture of it needs
  spot = 0, // the station with the ring
  arrive = null; // what happens there
world.hooks.hop = sfx.hop;
world.hooks.hit = (v) => {
  sfx.clang(v);
  if (v > 0.3) navigator.vibrate?.(30);
};
import('./physics.js')
  .then((m) => m.createPhysics())
  .then(world.usePhysics)
  .catch((e) => console.warn('Playing without physics:', e.message));

// ---------- words on screen ----------
function setLanguage(l) {
  L = packs[l];
  lang = l;
  document.documentElement.lang = L.code;
  document.title = L.ui.title;
  [...$('langs').children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.l === l));
  $('meterLabel').textContent = L.ui.meter;
  $('meter').setAttribute('aria-label', L.ui.meter);
  $('answerLabel').textContent = L.ui.answer;
  $('speak').children[1].textContent = L.ui.speak;
  $('mind').firstElementChild.textContent = L.mind.title;
  account.draw();
  if (state === 'menu') menu();
}
// The score of the game that just ended, and the score that a friend's link dares you to beat.
const dare = readDare(location.search, LEVELS.length, LANGS);
function drawScore(ended) {
  $('score').hidden = !ended;
  if (ended) {
    $('scoreNow').textContent = result.score;
    $('scoreLabel').textContent = L.share.score;
    $('shareOpen').textContent = L.share.open;
  }
  const mine = ended ? result.level : level,
    S = L.share;
  $('dare').hidden = dare?.level !== mine;
  if ($('dare').hidden) return;
  const d = ended ? result.score - dare.score : null;
  $('dare').className = d > 0 ? 'good' : '';
  $('dare').textContent = (d === null ? S.dare : d > 0 ? S.won : d ? S.lost : S.tie).replace(
    '{score}',
    dare.score,
  );
}
const introOf = () => (LEVELS[level].pack ? L[LEVELS[level].pack] : L.ui).intro,
  startOf = () => (LEVELS[level].room === 'kitchen' ? L.ui.start : L[LEVELS[level].pack].goal),
  menu = () => card('', L.ui.title, introOf(), startOf());
function drawLevels() {
  $('again').textContent = L.ui.again;
  $('again').hidden = state !== 'end' || level === played; // otherwise the big button says it
  $('levels').replaceChildren(
    ...L.levels.names.map((name, i) => {
      const b = document.createElement('button');
      b.innerHTML = icon(LEVELS[i].icon);
      b.append(name);
      b.setAttribute('aria-pressed', i === level);
      b.onclick = () => {
        level = i;
        if (state === 'menu') return menu();
        $('go').textContent = i === played ? L.ui.again : startOf();
        drawLevels();
      };
      return b;
    }),
  );
}
function card(kind, title, text, button) {
  drawLevels();
  drawScore(Boolean(kind));
  const c = $('card');
  c.className = kind;
  $('cardTitle').textContent = title;
  $('cardText').textContent = text;
  $('go').textContent = button;
  $('langs').hidden = !!kind;
  $('speak').hidden = !canSpeak;
  if (kind) account.refresh(); // that game may have been the last one of a turn
  $('recap').hidden = !kind;
  $('picture').hidden = !(kind && $('picture').getAttribute('src'));
  $('recap').replaceChildren(
    ...(kind ? said : []).map((part, i) => {
      if (part.lines) return scene(part, i);
      const [s, a, b] = part;
      const li = document.createElement('li'),
        d = document.createElement('div'),
        me = document.createElement('b'),
        her = document.createElement('i');
      li.style.animationDelay = 0.45 + i * 0.16 + 's';
      li.innerHTML = icon(s);
      me.textContent = a;
      her.textContent = b;
      d.append(me, her);
      li.append(d);
      return li;
    }),
  );
  c.hidden = false;
  c.scrollTop = 0;
  $('hud').hidden = true;
  fitCard();
}
// A little scene for the last card: whom you met, who said what, and how it ended.
function scene({ title, lines, good, end }, i) {
  const li = document.createElement('li'),
    add = (tag, text, to = li) => {
      const el = document.createElement(tag);
      el.textContent = text;
      to.append(el);
      return el;
    };
  li.className = 'scene';
  li.style.animationDelay = 0.45 + i * 0.16 + 's';
  add('b', title);
  for (const [who, text] of lines) {
    const p = add('p', '');
    p.className = who === L.ui.you ? 'mine' : '';
    add('small', who, p);
    p.append(text);
  }
  add('em', end).className = good ? 'good' : '';
  return li;
}
function fitCard() {
  if ($('card').hidden) return;
  world.view.right = wide() ? 0.38 : 0;
  world.view.bottom = wide() ? 0.08 : Math.min(0.62, $('card').offsetHeight / innerHeight + 0.03);
  world.view.top = wide() ? 0.06 : 0.04;
  world.resize();
}
new ResizeObserver(fitCard).observe($('card'));
addEventListener('resize', () => setTimeout(fitCard, 90)); // fonts can arrive late and change its height

const burst = () => {
  const p = [],
    n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      r = i % 2 ? 0.78 : 1,
      c = Math.cos(a),
      s = Math.sin(a),
      k = r / Math.max(Math.abs(c) ** 1.5, Math.abs(s) ** 1.5) ** 0.55;
    p.push(`${50 + 50 * Math.max(-1, Math.min(1, c * k))}% ${50 + 50 * Math.max(-1, Math.min(1, s * k))}%`);
  }
  return `polygon(${p})`;
};
// `sub` is a smaller second line: what the kid said in another language. `name` stands above the words, and `end`
// ({ text, good }) below them: how a neighbour took your answer.
function say(who, text, mood = '', { sub, name, end } = {}) {
  const b = $('bubble'),
    p = b.firstElementChild;
  b.hidden = true;
  p.replaceChildren(
    ...text.split(' ').flatMap((w, i) => {
      const s = document.createElement('span');
      s.textContent = w;
      s.style.animationDelay = 0.1 + i * 0.06 + 's';
      return i ? [' ', s] : [s];
    }),
  );
  if (sub) {
    const s = document.createElement('small');
    s.textContent = sub;
    p.append(s);
  }
  if (end) {
    const e = document.createElement('em');
    e.textContent = end.text;
    e.className = end.good ? 'good' : '';
    p.append(e);
  }
  p.dataset.name = name ?? '';
  b.style.setProperty('--burst', burst());
  b.className = `${who} ${mood} ${who === 'out' && text.length > 70 ? 'long' : ''}`; // she must not hide behind her words
  b.hidden = false;
  anchor = who;
  place();
  sfx.pop();
}
let quietAt = 0; // when her voice will have stopped
function sayAloud(lines, near, phone) {
  const voice = speak(lines, near, phone);
  quietAt = performance.now() + voice;
  return voice;
}
// Mummy says her lines out loud if they are recorded. Resolves when they have been read and heard.
function mummySays(lines, mood, near, least = 0) {
  const text = lines.join(' ');
  say('mum', text, mood);
  return heard(text, lines, near, least);
}
const heard = (text, lines, near, least = 0) =>
  wait(Math.max(least || readTime(text), sayAloud(lines, near) + 250));
function hush() {
  hushVoice();
  $('bubble').hidden = true;
  anchor = null;
}
function place() {
  if (!anchor) return;
  const b = $('bubble'),
    [x, y] = world.screen(
      anchor === 'me'
        ? world.headPoint()
        : anchor === 'out'
          ? world.windowPoint
          : anchor === 'her'
            ? world.here.head
            : world.doorPoint,
    ),
    w = b.offsetWidth,
    h = b.offsetHeight,
    l = Math.max(10, Math.min(innerWidth - w - 10, anchor === 'me' ? x - w / 2 : x - 20));
  b.style.left = l + 'px';
  b.style.top = Math.max(98, y - h - 16) + 'px';
  b.style.setProperty('--tail', Math.max(26, Math.min(w - 26, x - l)) + 'px');
}
function setShak(v, show) {
  const before = shak;
  shak = Math.max(0, Math.min(100, v));
  const k = Math.min(1, shak / LIMIT),
    mood = k < 0.3 ? 'asleep' : k < 0.75 ? 'awake' : 'angry';
  world.S.want = k;
  setTension(k);
  $('fill').style.strokeDasharray = `${k * 100} 100`;
  $('fill').style.stroke = k > 0.74 ? '#ff5a36' : k > 0.45 ? '#ff9a2e' : '#ffd05e';
  $('danger').className = k > 0.74 ? 'on' : '';
  $('meter').dataset.m = mood;
  $('meter').setAttribute('aria-valuenow', Math.round(k * 100));
  const open = k < 0.3 ? 0.001 : 0.35 + k * 0.8;
  for (const e of ['eyeL', 'eyeR']) $(e).style.transform = `scaleY(${open})`;
  for (const e of ['lidL', 'lidR']) $(e).style.opacity = k < 0.3 ? 1 : 0;
  $('browL').style.transform = `translateY(${k * 3}px) rotate(${k * 24}deg)`;
  $('browR').style.transform = `translateY(${k * 3}px) rotate(${-k * 24}deg)`;
  $('lips').setAttribute('d', `M43 74q7 ${4 - k * 11} 14 0`);
  $('zzz').style.opacity = k < 0.3 ? 1 : 0;
  const d = shak - before;
  if (show && d) {
    const g = $('gain');
    g.textContent = (d > 0 ? '+' : '−') + Math.abs(d);
    g.style.color = d > 0 ? '#ff8d5c' : '#8fe3b0';
    g.animate(
      [
        { opacity: 0, transform: 'translateY(14px) scale(.5)' },
        { opacity: 1, transform: 'none', offset: 0.2 },
        { opacity: 1, offset: 0.7 },
        { opacity: 0, transform: 'translateY(-22px)' },
      ],
      1700,
    );
    $('mummyFace').animate([{ transform: 'scale(1.28)' }, { transform: 'none' }], {
      duration: 500,
      easing: 'cubic-bezier(.2,1.7,.4,1)',
    });
  }
}
function setClock(m) {
  minute = world.S.minute = m;
  const c = $('clock');
  c.textContent = `2:${String(m).padStart(2, '0')}`;
  c.className = '';
  void c.offsetWidth;
  c.className = 'tick';
}
function iris(closing) {
  const s = closing ? ['scale(1)', 'scale(0)'] : ['scale(0)', 'scale(1)'];
  return $('iris').animate(
    s.map((transform) => ({ transform })),
    {
      duration: 520,
      easing: closing ? 'cubic-bezier(.6,0,.9,.4)' : 'cubic-bezier(.1,.6,.3,1)',
      fill: 'forwards',
    },
  ).finished;
}

// ---------- one question from Mummy ----------
// Resolves to the excuse, with spoken: true if it was said aloud, or to null when the match burns out.
// With ownWords the player can also say anything else: { story: 'own', say: the words }.
function askExcuse(list, label = L.ui.answer, ownWords = false) {
  return new Promise((done) => {
    const box = $('buttons'),
      order = [...list].sort(() => Math.random() - 0.5),
      timers = [];
    let ear = null,
      toneHeard = null,
      latest = null,
      likely = null, // the last good guess in this sentence
      words = '', // everything heard, for an excuse of the player's own
      before = '', // sentences already finished: some excuses have two, with a breath between
      burning = [], // the match
      over = false;
    const finish = (e) => {
        if (over) return;
        over = true;
        timers.forEach(clearTimeout);
        burning.forEach((b) => (b.onfinish = null));
        ear?.stop();
        toneHeard?.(false);
        if (speaking) quieten(false);
        removeEventListener('keydown', key);
        $('ownWords').onsubmit = $('ownInput').onfocus = $('ownInput').onblur = null;
        $('ownInput').blur();
        $('ownWords').hidden = $('excuses').hidden = true;
        done(e);
      },
      key = (ev) => {
        const e = ev.target !== $('ownInput') && order[+ev.key - 1];
        if (e) finish(e);
      };
    box.replaceChildren(
      ...order.map((e, i) => {
        const b = document.createElement('button'),
          t = document.createElement('span');
        b.dataset.s = e.story;
        b.style.animationDelay = i * 0.08 + 's';
        b.innerHTML = icon(e.icon ?? e.story);
        t.append(
          ...e.say.split(' ').flatMap((w, n) => {
            const s = document.createElement('span');
            s.textContent = w;
            return n ? [' ', s] : [s];
          }),
        );
        b.append(t);
        b.onclick = () => {
          sfx.tap();
          finish(e);
        };
        return b;
      }),
    );
    addEventListener('keydown', key);
    $('answerLabel').textContent = label;
    $('heard').hidden = true;
    // Somebody who can answer anything is there: you may type it as well.
    $('ownWords').hidden = !(ownWords && canSpeak);
    $('ownInput').value = '';
    $('ownInput').placeholder = L.talk.type;
    $('ownInput').setAttribute('aria-label', L.talk.type);
    $('ownSend').textContent = L.talk.send;
    $('ownWords').onsubmit = (ev) => {
      ev.preventDefault();
      const say = $('ownInput').value.trim();
      if (say) finish({ story: 'own', say });
    };
    // The match waits for somebody who is typing.
    $('ownInput').onfocus = () => burning.forEach((b) => b.pause());
    $('ownInput').onblur = () => over || burning.forEach((b) => b.play());
    $('excuses').className = '';
    $('excuses').hidden = false;
    const [stick, flame] = $('match').children;
    for (const el of [stick, flame])
      el.getAnimations().forEach((a) => a.playState && !(a instanceof CSSAnimation) && a.cancel());

    // Colours the words the player has said, on the excuse they seem to be saying.
    const show = (hit) => {
      latest = hit;
      [...box.children].forEach((b, i) => {
        const mine = hit?.index === i;
        b.classList.toggle('heard', mine);
        [...b.lastElementChild.children].forEach((w, n) =>
          w.classList.toggle('said', mine && hit.said.includes(n)),
        );
      });
    };
    const accept = (hit) => {
      ear.stop(); // later words must not change the answer
      const tone = toneHeard(true);
      box.children[hit.index].classList.add('chosen');
      sfx.tap();
      timers.push(setTimeout(() => finish({ ...order[hit.index], spoken: true, tone }), 450)); // long enough to see it
    };
    // Something else than the three excuses. Mummy can answer that as well.
    const own = () => {
      if (over) return;
      over = true;
      ear.stop();
      const tone = toneHeard(true);
      sfx.tap();
      timers.push(
        setTimeout(() => {
          over = false;
          finish({ story: 'own', say: words, spoken: true, tone });
        }, 450),
      );
    };
    const enough = () => ownWords && words.replace(/[^\p{L}\p{M}]/gu, '').length > 5;
    const hear = (text, ended) => {
      if (over) return;
      const all = `${before} ${text}`.trim();
      if (text) words = all.slice(0, 120);
      let hit = match(
        order.map((e) => e.say),
        all,
      );
      if (hit?.sure) likely = hit;
      if (ended) {
        hit ??= likely; // the last word can spoil a good start
        likely = null;
        before = hit ? `${before} ${text}` : '';
      }
      show(hit);
      $('heard').textContent = text;
      $('heard').hidden = !text;
      if (hit?.sure && (ended || hit.part > 0.9)) return accept(hit);
      if (ended && text && enough()) {
        if (!hit) return own();
        // It is a little like one of the three. Wait a moment for the rest of it.
        timers.push(setTimeout(() => words === all && !ear.busy() && !over && own(), 1500));
      }
      if (ended && text && !hit) $('answerLabel').textContent = L.ui.unheard;
      else if (text) $('answerLabel').textContent = L.ui.listen;
    };
    const light = (ms) => {
      const burn = { duration: ms, fill: 'forwards' };
      burning = [
        stick.animate([{ width: '0%' }, { width: '100%' }], burn),
        flame.animate([{ right: '-10px' }, { right: 'calc(100% - 10px)' }], burn),
      ];
      burning[0].onfinish = () => burnt(performance.now() + GRACE_MS);
      if (document.activeElement === $('ownInput')) burning.forEach((b) => b.pause());
    };
    const burnt = (last) => {
      if (ear?.busy() && performance.now() < last) return timers.push(setTimeout(burnt, 100, last));
      if (latest?.part > 0.3) return accept(latest); // out of time, so a clear start will do
      if (ear && enough()) return own();
      finish(null);
    };
    if (!speaking) return light(ANSWER_MS);
    // Listen once Mummy has stopped, or the microphone hears her too. Tapping works all along.
    timers.push(
      setTimeout(
        () => {
          quieten(true);
          ear = listen(lang, hear);
          toneHeard = listenForTone(onAudio);
          $('answerLabel').textContent = ownWords ? L.ui.own : L.ui.listen;
          $('excuses').className = 'listening';
          light(SPEAK_MS);
        },
        Math.max(0, quietAt - performance.now()) + 150,
      ),
    );
  });
}
const readTime = (s) => 1500 + s.length * 45,
  moodOf = () => (shak >= LIMIT ? 'shout' : shak > LIMIT * 0.5 ? 'sharp' : '');

// Mummy, the agent, at work. Shows each thing she does for a moment, one after another, once `after` is over.
function watchHer(after, gone) {
  let acting = after;
  const act = async (step) => {
    if (gone()) return;
    const b = document.createElement('li');
    if (step.look) {
      world.lookAt(step.look);
      b.innerHTML = icon('look');
      b.append(L.mind[step.look] ?? '');
    } else if (step.closer) {
      world.focus(world.doorFocus, 1.4);
      world.S.near = 1;
      sfx.step(0.9);
      world.shake(0.2);
      b.innerHTML = icon('steps');
      b.append(L.mind.closer);
    } else {
      const text = step.fact ?? step.post;
      facts.push(text);
      b.innerHTML = icon(step.fact ? 'chit' : 'talk');
      b.append(text);
      if (step.reads) $('mind').lastElementChild.dataset.reads = step.reads;
    }
    $('mind').firstElementChild.textContent = step.post ? L.building.group : L.mind.title;
    $('mind').hidden = false;
    $('mind').lastElementChild.append(b);
    sfx.pop();
    await wait(STEP_MS);
  };
  return { onStep: (step) => (acting = acting.then(() => act(step))), done: () => acting };
}
function closeMind() {
  $('mind').hidden = true;
  $('mind').lastElementChild.replaceChildren();
  delete $('mind').lastElementChild.dataset.reads;
}
// What happens after an excuse: she thinks, looks round, and answers. Resolves to three answers for the player to
// choose from when she asks something back. `extra` is the answer to that, and costs half.
async function reply(pick, scripted, gone, extra = false) {
  hushVoice(); // an answer cuts her off
  const switched = pick && scripted && pick.story !== 'truth' && story && pick.story !== story;
  if (pick) {
    world.kid.S.mood = 'talk';
    world.focus(world.kidFocus(), 1.4);
    say('me', pick.say);
    if (pick.story === 'cat')
      setTimeout(() => {
        world.cat.blame();
        sfx.meow();
      }, 750);
  }
  const spoken = wait(pick ? 1500 : 0);
  const her = watchHer(spoken, gone);
  const about = { game, lang, place: 'door', round, past, used, shak, changed: Boolean(switched) };
  const live =
    pick && askMummy({ ...about, pick, last: extra || asked >= ASKS, yesterday: notebook(lang) }, her.onStep);
  await spoken;
  world.kid.S.mood = 'scared';
  hush();
  if (!extra) {
    world.focus(world.doorFocus, 1.34);
    for (let i = 0; i < 4; i++) {
      sfx.step(0.45 + i * 0.18);
      world.shake(0.12 + i * 0.05);
      world.S.near = 0.55 + i * 0.15;
      await wait(340);
    }
  }
  const hers = await live; // the pause while she thinks
  await her.done();
  if (gone()) return;
  closeMind();
  world.focus(world.doorFocus, 1.34);
  // An excuse of your own may turn out to be one of the stories after all.
  if (pick && !scripted) Object.assign(pick, OWN, hers?.story && { story: hers.story, shak: hers.shak });
  if (extra && pick?.shak > 0) pick.shak = Math.round(pick.shak / 2);
  const tone = pick?.tone; // only an answer said aloud has one
  const changed = scripted ? switched : hers?.changed;
  setShak(shak + (pick ? pick.shak + (changed ? (extra ? 6 : 12) : 0) + (TONE_SHAK[tone] ?? 0) : 25), true);
  const remark = tone && !changed && !remarked.has(tone);
  if (remark) remarked.add(tone);
  // Her own words already deal with a changed story. A remark on the voice goes first, if it is recorded.
  const lines = pick
    ? [
        ...(changed && !hers?.reply ? [L.changed] : []),
        ...(remark ? [L.tone[tone]] : []),
        hers?.reply ?? pick.reply ?? (remark ? '' : L.tone.steady),
      ].filter(Boolean)
    : [L.silent];
  if (pick) {
    if (pick.story !== 'own') story = pick.story;
    past.push(pick.say);
  }
  if (hers?.reply) used.push(hers.reply);
  said.push([pick ? pick.story : 'quiet', pick ? pick.say : '…', lines.join(' ')]);
  world.S.wag = shak > LIMIT * 0.5 ? 1 : 0;
  if (shak >= LIMIT) {
    sfx.sting();
    world.shake(0.5);
  }
  const words = mummySays(lines, moodOf(), 0.4 + (0.6 * shak) / LIMIT);
  if (hers?.excuses && shak < LIMIT) {
    await wait(750); // you may answer before she finishes
    return hers.excuses;
  }
  await words;
}
async function encounter() {
  const me = run,
    gone = () => me !== run;
  state = 'talk';
  world.mark(null);
  $('goal').hidden = true;
  world.S.target = null;
  world.S.face = true;
  world.focus(world.kidFocus(), 1.3);
  if (round === 0) {
    world.dropDabba();
    await wait(620);
  }
  if (round === 1) {
    world.dropGlass();
    await wait(480);
  }
  if (round === 2) {
    world.cook();
    sfx.whistle();
    await wait(450);
  }
  world.kid.startle();
  navigator.vibrate?.(60);
  await wait(1250);
  if (gone()) return;
  world.S.near = 0.55;
  world.S.want = Math.max(world.S.want, 0.3);
  world.focus(world.doorFocus, 1.22);
  const Q = L.rounds[round];
  mummySays([Q.ask], moodOf(), shak / LIMIT); // you may answer before she finishes
  await wait(750);
  let pick = await askExcuse(Q.excuses, L.ui.answer, true);
  if (gone()) return;
  let more = await reply(pick, Q.excuses.includes(pick) || pick?.story !== 'own', gone);
  // She can want to know more, and then her own question gets an answer too.
  if (more && !gone() && shak < LIMIT) {
    asked++;
    pick = await askExcuse(
      more.map((say) => ({ story: 'own', say })),
      L.ui.answer,
      true,
    );
    if (gone()) return;
    more = await reply(pick, false, gone, true);
  }
  if (gone()) return;
  world.S.wag = 0;
  setClock(minute + 4 + round);
  if (shak >= LIMIT) return lose(gone);
  if (round === 2) return win(pick?.story === 'truth', gone);
  world.S.near = 0;
  world.kid.S.mood = 'calm';
  hush();
  round++;
  nextGoal();
}
function nextGoal() {
  walkTo(round, STEPS[round], L.goals[round], encounter);
  steps(STEPS, round);
}
function walkTo(station, picture, text, then) {
  state = 'walk';
  spot = station;
  arrive = then;
  world.S.face = false;
  world.focus(null);
  world.mark(station);
  const g = $('goal');
  g.hidden = true;
  g.firstElementChild.outerHTML = icon(picture);
  g.lastElementChild.textContent = text;
  g.hidden = false;
}
function steps(pictures, now) {
  $('steps').replaceChildren(
    ...pictures.map((s, i) => {
      const li = document.createElement('li');
      li.className = i < now ? 'done' : i === now ? 'now' : '';
      li.innerHTML = icon(s);
      return li;
    }),
  );
}
async function lose(gone, words = L.end.lose) {
  state = 'end';
  tally = shak;
  const heard = mummySays([L.caught], 'shout', 1, 3450);
  world.focus(world.doorFocus, 1.5);
  world.lightsOn();
  await wait(1150);
  sfx.click();
  await heard;
  if (gone()) return;
  hush();
  $('danger').className = '';
  world.focus(null);
  finish('lose', words);
}
// A level that is won offers the next one.
function finish(kind, words) {
  closeMic();
  result = {
    level,
    lang,
    lost: kind === 'lose',
    score: scoreOf(tally, kind === 'lose'),
    title: words[0],
    words: lastWords(said, L.ui.you),
    note: $('picture').getAttribute('src') ? $('picture') : null,
  };
  // Mummy is in the building group too, so she may bring up what the neighbours wrote.
  const group = LEVELS[level].pack === 'building' && L.building.group;
  if (facts.length && !group) said.push(['chit', L.mind.title, facts.join(' · ')]);
  keepNotebook(lang, group ? facts.map((f) => `${group}: ${f}`) : facts);
  played = level;
  const next = kind !== 'lose' && level + 1 < L.levels.names.length;
  if (next) level++;
  card(kind, ...words, next ? L.levels.next : L.ui.again);
}
async function win(truth, gone, words = truth ? L.end.truth : L.end.win) {
  state = 'end';
  tally = shak;
  hush();
  $('steps').lastElementChild.className = 'done';
  setShak(truth ? 0 : Math.min(shak, 18));
  world.S.truth = truth;
  world.S.near = 0;
  world.focus(world.kidFocus(), 1.4);
  world.serve();
  sfx.win();
  await wait(truth ? 2300 : 1900);
  if (gone()) return;
  world.focus(null);
  finish(truth ? 'truth' : 'win', words);
}
// Back to the title and the languages, with the kitchen as it was.
async function home() {
  if (state === 'opening') return;
  state = 'opening';
  run++;
  sfx.tap();
  await iris(true);
  tidy();
  state = 'menu';
  menu();
  iris(false);
}
function tidy() {
  round = 0;
  story = null;
  said = [];
  past = [];
  used = [];
  facts = [];
  asked = 0;
  game = Math.random().toString(36).slice(2);
  closeMind();
  $('picture').removeAttribute('src');
  remarked.clear();
  world.room(LEVELS[level].room);
  world.reset();
  setShak(12);
  setClock(level * 9);
  hush();
}
async function begin() {
  if (state === 'opening' || !canPlay) return;
  const from = state;
  state = 'opening';
  run++;
  startAudio();
  loadVoice(lang);
  sfx.tap();
  if (speaking)
    // A browser can leave this hanging. The game starts anyway, and is tapped.
    await Promise.race([openMic(), wait(MIC_MS).then(() => Promise.reject())]).catch(() => {
      closeMic();
      micOff();
    });
  await iris(true);
  tidy();
  $('card').hidden = true;
  $('hud').hidden = false;
  // A talk has longer sentences above and more to choose from below.
  const tall = LEVELS[level].room !== 'kitchen';
  Object.assign(world.view, {
    right: 0,
    top: wide() ? 0.1 : tall ? 0.26 : 0.16,
    bottom: wide() ? 0.12 : tall ? 0.38 : 0.24,
  });
  world.resize();
  LEVELS[level].play();
  if (from === 'menu') $('goal').lastElementChild.textContent += ` · ${L.ui.move}`;
  iris(false);
}

// The later levels live in levels.js. They use the same bubbles, timer, meter and endings.
const tools = {
  world,
  packs,
  sfx,
  $,
  wait,
  say,
  hush,
  hushVoice,
  speak: sayAloud,
  heard,
  mummySays,
  loadLines,
  play(sound, near, phone) {
    const ms = play([sound], near, phone);
    quietAt = performance.now() + ms;
    return ms;
  },
  icon,
  quieten,
  askExcuse,
  setShak,
  setClock,
  walkTo,
  steps,
  win,
  lose,
  LIMIT,
  note: (...line) => said.push(line[0].lines ? line[0] : line), // a line, or a scene as an object
  watchHer,
  closeMind,
  get game() {
    return game;
  },
  get notebook() {
    return notebook(lang);
  },
  get L() {
    return L;
  },
  get lang() {
    return lang;
  },
  get run() {
    return run;
  },
  get shak() {
    return shak;
  },
  get minute() {
    return minute;
  },
  get muted() {
    return muted;
  },
  get canSpeak() {
    return canSpeak;
  },
  get speaking() {
    return speaking;
  },
  get quietAt() {
    return quietAt;
  },
  talking() {
    state = 'talk';
    world.mark(null);
    $('goal').hidden = true;
    world.S.target = null;
  },
};
const levels = createLevels(tools);
const talks = createTalks(tools);

// ---------- input ----------
const share = createShare(world, () => L);
$('shareOpen').onclick = () => share.open(result);
$('again').onclick = home;
// After an ending this is Next level, or Play again.
$('go').onclick = () => (state === 'end' && level === played ? home() : begin());
let muted = false;
const drawSound = () => {
  $('sound').innerHTML = icon(muted ? 'off' : 'on');
  $('sound').setAttribute('aria-pressed', !muted);
};
$('sound').onclick = () => {
  muted = !muted;
  setMuted(muted);
  drawSound();
};
drawSound();
const setSpeaking = (on) => {
  speaking = on;
  $('speak').setAttribute('aria-pressed', on);
  $('speak').children[1].textContent = L.ui.speak;
};
const micOff = () => {
  setSpeaking(false);
  $('speak').children[1].textContent = L.ui.noMic;
};
$('speak').firstElementChild.outerHTML = icon('mic');
// The browser asks for permission here, on the menu, and not while a match is burning.
$('speak').onclick = async () => {
  if (speaking) {
    setSpeaking(false);
    return closeMic();
  }
  try {
    await openMic();
    setSpeaking(true);
  } catch (e) {
    console.warn('No microphone:', e.message);
    micOff();
  }
};
const account = createAccount(
  () => L.account,
  (yes, play) => {
    canPlay = play;
    $('go').hidden = !play;
    canSpeak = yes;
    $('speak').hidden = !yes;
    if (yes || !speaking) return;
    setSpeaking(false);
    closeMic();
  },
);
account.refresh();
$('langs').append(
  ...LANGS.map((l) => {
    const b = document.createElement('button');
    b.textContent = packs[l].name;
    b.lang = packs[l].code;
    b.dataset.l = l;
    b.onclick = () => setLanguage(l);
    return b;
  }),
);
$('scene').addEventListener('pointerdown', (e) => {
  if (state !== 'walk') return;
  const p = world.floorPoint(e.clientX, e.clientY);
  if (p) world.moveTo(p.x, p.z, true);
});
const keys = new Set(),
  dirs = {
    ArrowUp: [-0.58, -0.81],
    KeyW: [-0.58, -0.81],
    ArrowDown: [0.58, 0.81],
    KeyS: [0.58, 0.81],
    ArrowLeft: [-0.81, 0.58],
    KeyA: [-0.81, 0.58],
    ArrowRight: [0.81, -0.58],
    KeyD: [0.81, -0.58],
  };
addEventListener('keydown', (e) => {
  if (dirs[e.code]) keys.add(e.code);
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (dirs[e.code] && !keys.size) world.S.target = null;
});
addEventListener('blur', () => keys.clear());

if (dare) level = dare.level;
setLanguage(dare?.lang ?? 'hi');
world.start(() => {
  if (state === 'walk') {
    if (keys.size) {
      let x = 0,
        z = 0;
      keys.forEach((k) => {
        x += dirs[k][0];
        z += dirs[k][1];
      });
      if (x || z) world.moveTo(world.kid.root.position.x + x, world.kid.root.position.z + z);
    }
    if (world.distanceTo(spot) < 0.42) arrive();
  }
  place();
});
$('load').className = 'off';
window.game = {
  world,
  get state() {
    return state;
  },
  get shak() {
    return shak;
  },
  get her() {
    return levels.her; // the neighbour's language, for the tests
  },
};
