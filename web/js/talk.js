import { decode } from './audio.js';
import { hearOne } from './listen.js';
import { onAudio } from './mic.js';
import { listenForTone } from './tone.js';

// The levels where somebody really talks to you: Nani on the phone, the watchman, and Dadi. With a server that has a
// key you can say or type anything, and tools/talk.mjs answers. Without one, or when it stops answering, the lines
// in the language pack carry on from the same place. `game` is the same set of tools as in levels.js.
const PEOPLE = {
  nani: { station: 5, icon: 'phone', phone: true },
  bhaiya: { station: 6, icon: 'gate', code: true },
  dadi: { station: 7, icon: 'bed', slow: true },
};
const ANSWER_MS = 14000;
const SPEAK_MS = 16000;
const STORY = 1.5; // a story needs more time than an excuse
const SILENT = 16; // the same as in tools/talk.mjs
const WAKES = 60; // an excuse this bad ends it: "I'll go and wake her"
const KEEP = 4; // answers shown on the last card

export function createTalks(game) {
  const { world, sfx, $, wait } = game;

  // ---------- the server ----------
  async function post(query, body) {
    try {
      const r = await fetch(`api/talk${query}`, {
        method: 'POST',
        ...(body instanceof Blob
          ? { body, headers: { 'content-type': 'audio/wav' } }
          : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
        signal: AbortSignal.timeout(12_000),
      });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  }
  async function fetchVoice(id, n) {
    try {
      const r = await fetch(`api/talk/voice?id=${id}&n=${n}`, { signal: AbortSignal.timeout(7000) });
      return r.ok ? await decode(await r.arrayBuffer()) : null;
    } catch {
      return null;
    }
  }

  // ---------- one answer ----------
  // Resolves to { text, excuse } for a tap, { text } for typed words, { wav, tone } for a voice, or null for silence.
  // `ready` resolves when they have stopped talking, so the microphone does not hear them.
  function ask({ options, code, free, slow, ready, label }) {
    return new Promise((done) => {
      const box = $('buttons'),
        [stick, flame] = $('match').children,
        order = [...options].sort(() => Math.random() - 0.5);
      let over = false,
        ear = null,
        tone = null,
        burning = [];
      const finish = (a) => {
          if (over) return;
          over = true;
          ear?.stop();
          tone?.(false);
          burning.forEach((b) => (b.onfinish = null));
          removeEventListener('keydown', key);
          $('ownWords').onsubmit = $('ownInput').onfocus = $('ownInput').onblur = null;
          $('ownInput').blur();
          $('ownWords').hidden = $('slip').hidden = $('excuses').hidden = true;
          done(a);
        },
        key = (e) => {
          const o = e.target !== $('ownInput') && order[+e.key - 1];
          if (o) finish(o);
        };
      addEventListener('keydown', key);
      box.replaceChildren(
        ...order.map((o, i) => {
          const b = document.createElement('button'),
            t = document.createElement('span');
          b.dataset.s = o.excuse?.story ?? 'code';
          b.style.animationDelay = i * 0.08 + 's';
          b.innerHTML = game.icon(o.excuse?.story ?? 'talk');
          t.textContent = o.text;
          b.append(t);
          b.onclick = () => {
            sfx.tap();
            finish(o);
          };
          return b;
        }),
      );
      const T = game.L.talk;
      $('answerLabel').textContent = label ?? (free && !code ? T.answer : game.L.ui.answer);
      $('heard').hidden = true;
      $('slip').hidden = !code;
      $('slip').firstElementChild.textContent = T.code;
      $('slip').lastElementChild.textContent = code ?? '';
      $('ownWords').hidden = !free;
      $('ownInput').value = '';
      $('ownInput').placeholder = T.type;
      $('ownInput').setAttribute('aria-label', T.type);
      $('ownSend').textContent = T.send;
      $('ownWords').onsubmit = (e) => {
        e.preventDefault();
        const text = $('ownInput').value.trim();
        if (text) finish({ text });
      };
      // The match waits for somebody who is typing.
      $('ownInput').onfocus = () => burning.forEach((b) => b.pause());
      $('ownInput').onblur = () => over || burning.forEach((b) => b.play());
      $('excuses').className = '';
      $('excuses').hidden = false;

      for (const el of [stick, flame])
        el.getAnimations().forEach((a) => !(a instanceof CSSAnimation) && a.cancel());
      const light = (ms) => {
        if (over) return;
        const burn = { duration: ms * (slow ? STORY : 1), fill: 'forwards' };
        burning = [
          stick.animate([{ width: '0%' }, { width: '100%' }], burn),
          flame.animate([{ right: '-10px' }, { right: 'calc(100% - 10px)' }], burn),
        ];
        // Somebody in the middle of a sentence may finish it: the clip ends the question.
        burning[0].onfinish = () => ear?.busy() || finish(null);
        if (document.activeElement === $('ownInput')) burning.forEach((b) => b.pause());
      };
      if (!free || !game.speaking) return light(ANSWER_MS);
      ready.then(() => {
        if (over) return;
        game.quieten(true);
        tone = listenForTone(onAudio);
        ear = hearOne(
          (wav) => {
            const how = tone(true);
            tone = null;
            finish({ wav, tone: how });
          },
          { pause: slow ? 1500 : 900 },
        );
        $('answerLabel').textContent = label ?? T.listen;
        $('excuses').className = 'listening';
        light(SPEAK_MS);
      });
    });
  }

  // ---------- the talk ----------
  function level(who) {
    const { station, icon } = PEOPLE[who],
      me = game.run,
      { rounds, yes, no, louder, bye, code } = game.L[who];
    const lines = [...rounds.map((r) => r.ask), yes, no, louder, ...Object.values(bye), code];
    game.loadLines(game.lang, lines.filter(Boolean));
    game.walkTo(station, icon, game.L[who].goal, () => talk(who));
    game.steps(Array(PEOPLE[who].code ? 4 : 3).fill(icon), 0);
    if (!PEOPLE[who].phone) return;
    world.here.ring(true);
    const again = () => {
      if (me !== game.run || !ringing) return;
      sfx.ring();
      setTimeout(again, 1600);
    };
    ringing = true;
    again();
  }
  let ringing = false;

  async function talk(who) {
    const me = game.run,
      gone = () => me !== game.run,
      { L, lang } = game,
      P = L[who],
      { phone, slow, icon } = PEOPLE[who],
      { here } = world,
      pictures = Array(PEOPLE[who].code ? 4 : 3).fill(icon),
      told = [];
    let topic = 0,
      asking = false, // for the delivery code
      code = null,
      id = null, // of the live talk; null when the script has taken over
      misses = 0,
      ready = Promise.resolve();

    game.talking();
    ringing = false;
    here.ring?.(false);
    if (phone) sfx.click();
    world.S.face = true;
    world.focus(here.focus, 1.35);
    world.kid.startle();

    // Shows a line and says it: made up just now, so the voice comes a moment later, or recorded.
    const theySay = (lines, n) => {
      const text = lines.join(' '),
        mood = game.shak > game.LIMIT * 0.5 ? 'sharp' : '';
      game.say('her', text, mood);
      here.who.S.talk = 1.2 + text.length * 0.05;
      ready = (async () => {
        const shown = performance.now();
        let ms = 0;
        if (n) {
          const sound = await fetchVoice(id, n);
          if (sound && !gone() && latest === ready) ms = game.play(sound, 0.95, phone);
        } else ms = game.speak(lines, 0.95, phone);
        if (ms) here.who.S.talk = ms / 1000;
        // Without a voice, only a moment, because reading and answering can overlap.
        await wait(ms ? ms + 150 : Math.max(0, 900 - (performance.now() - shown)));
      })();
      latest = ready;
      return text;
    };
    let latest = ready;
    // After the last line there is no answer to wait for, so it stays until it has been read as well.
    const untilHeard = (text) => Promise.all([ready, wait(1500 + text.length * 45)]);

    const opened = game.canSpeak ? await post('', { who, lang }) : null;
    if (gone()) return;
    id = opened?.id ?? null;
    if (PEOPLE[who].code) code = opened?.code ?? String(1000 + Math.floor(Math.random() * 9000));
    theySay([opened?.say ?? P.rounds[0].ask], opened?.n);
    await wait(700);

    for (let label; !gone();) {
      const answer = await ask({
        options: asking
          ? codes(code).map((c) => ({ text: [...c].join(' '), code: c }))
          : P.rounds[topic].excuses.map((excuse) => ({ text: excuse.say, excuse })),
        code: asking && code,
        free: Boolean(id),
        slow,
        ready,
        label,
      });
      label = undefined;
      if (gone()) return;
      game.quieten(false);
      game.hushVoice();
      here.who.S.talk = 0;
      latest = null; // a voice that is still on its way is too late
      if (answer) {
        world.kid.S.mood = 'talk';
        game.say('me', answer.text ?? '…');
        if (answer.excuse?.story === 'cat' && who !== 'dadi') {
          world.cat.blame();
          sfx.meow();
        }
      } else game.hush();

      let r = null;
      if (id) {
        const query = `?id=${id}${answer?.tone ? `&tone=${answer.tone}` : ''}`,
          sent = answer?.wav ?? (answer ? { text: answer.text } : { again: true });
        [r] = await Promise.all([post(query, sent), wait(answer?.text ? 1300 : 300)]);
        if (gone()) return;
        if (r && !r.say) {
          // Noise, or words that nobody could make out. That is not the player's fault the first times.
          if (++misses < 3) {
            label = L.talk.unheard;
            world.kid.S.mood = 'calm';
            game.hush();
            ready = Promise.resolve();
            continue;
          }
          r = await post(`?id=${id}`, { again: true });
          if (gone()) return;
        }
        if (!r) id = null; // the script takes over
      } else await wait(answer ? 1300 : 200);
      if (gone()) return;
      misses = 0;
      world.kid.S.mood = 'calm';
      if (!r && answer?.wav) {
        // Nobody can hear any more, so the same question again, to be tapped.
        theySay(asking ? [P.code] : [P.rounds[topic].ask]);
        continue;
      }
      if (answer?.wav && r.heard) {
        answer.text = r.heard;
        game.say('me', r.heard);
        await wait(600);
        if (gone()) return;
      }
      r ??= scripted(P, answer, { topic, asking, code, shak: game.shak });

      ({ topic, asking } = r);
      game.setShak(game.shak + r.shak, true);
      if (r.shak > 0) world.shake(0.15);
      if (who === 'dadi') here.who.S.sleepy = r.shak > 0 ? 0.1 : topic * 0.3;
      here.who.S.cross = Math.min(1, Math.max(0, game.shak - 20) / 50);
      world.S.near = r.end ? 0 : Math.min(0.6, game.shak / 120);
      game.setClock(game.minute + 1);
      if (!r.end) game.steps(pictures, asking ? 3 : topic);
      const text = theySay(r.lines ?? [r.say], r.n);
      told.push([answer?.excuse?.story ?? (answer ? 'talk' : 'quiet'), answer?.text ?? '…', text]);
      if (!r.end) {
        await wait(750); // you may answer before they finish
        continue;
      }

      if (r.end !== 'lose') here.open?.(true);
      if (r.end === 'win' && who === 'dadi') here.who.S.sleepy = 1;
      if (r.end !== 'lose' && who === 'bhaiya') sfx.creak();
      await untilHeard(text);
      if (gone()) return;
      if (r.end === 'win' && who === 'dadi') sfx.snore();
      if (phone) sfx.click();
      told.slice(-KEEP).forEach((line) => game.note(...line));
      game.hush();
      if (r.end === 'lose') return game.lose(gone, P.end.lose);
      return game.win(r.end === 'truth', gone, P.end[r.end]);
    }
  }
  return Object.fromEntries(Object.keys(PEOPLE).map((who) => [who, () => level(who)]));
}

// The right code and two that look like it.
function codes(code) {
  const swap = (s, i) => s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2),
    other = (s, i) => s.slice(0, i) + ((+s[i] + 3) % 10) + s.slice(i + 1);
  const all = new Set([code, swap(code, 1), other(code, 2), other(code, 3)]);
  return [...all].slice(0, 3);
}

// What happens when there is no server: the same rules as in tools/talk.mjs, for the answers in the language pack.
export function scripted(P, answer, { topic, asking, code, shak }) {
  const now = () => (asking ? P.code : P.rounds[topic].ask),
    out = (lines, change, end = null) => ({ lines, shak: change, topic, asking, end });
  const wrong = (cost, line) =>
    shak + cost >= 75 ? out([P.bye.lose], cost, 'lose') : out([line, now()], cost);
  if (!answer) return wrong(SILENT, P.louder);
  if (asking) return answer.code === code ? out([P.bye.win], 0, 'win') : wrong(30, P.no);
  const e = answer.excuse;
  if (!e) return out([now()], 0); // typed just when the server went away
  if (e.story === 'truth') return out([P.bye.truth], e.shak, 'truth');
  if (e.shak >= WAKES) return out([P.bye.lose], Math.max(e.shak, 75 - shak), 'lose');
  if (shak + e.shak >= 75) return out([P.bye.lose], e.shak, 'lose');
  // A silly answer costs suspicion, but the talk goes on. The watchman's "no" asks to hear it again, so he says "yes".
  topic++;
  if (topic < P.rounds.length) return out([e.shak > 0 && !P.code ? P.no : P.yes, now()], e.shak);
  topic = P.rounds.length - 1; // the last one stays on screen
  if (!P.code) return out([P.bye.win], e.shak, 'win');
  asking = true;
  return out([P.code], e.shak);
}
