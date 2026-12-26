import { askMummy, askNeighbour } from './answer.js';
import { TONE_SHAK } from './tone.js';

// The levels after Mummy's three questions. Each one works from files alone: anything that needs a server
// has a scripted fallback. `game` is the set of tools that main.js shares: bubbles, meter, timer, endings.
export function createLevels(game) {
  const { world, packs, sfx, $, wait } = game;
  const toneOf = (pick) => TONE_SHAK[pick?.tone] ?? 0; // only an answer said aloud has a tone
  const shuffle = (list) => {
    const keyed = list.map((v) => [Math.random(), v]).sort(([a], [b]) => a - b);
    return keyed.map(([, v]) => v);
  };
  // clues.json spells a neighbour's words in the player's script. tools/clues.mjs makes it with Sarvam.
  const clues = fetch('clues.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));

  // ---------- 2: the neighbours ----------
  const WRONG = 32; // two mistakes are enough to wake Mummy
  function building() {
    const others = shuffle(Object.keys(packs).filter((l) => l !== game.lang)),
      aunties = others.slice(0, 3);
    for (const l of aunties) {
      const p = packs[l];
      game.loadLines(l, [...p.rounds.map((r) => r.ask), p.building.sleep, p.building.what]);
    }
    // With a server that has a key, each of them is somebody new, and is on her way while you walk. One after
    // another, or Sarvam says that it is too much.
    const { lang } = game,
      about = { game: game.game, lang };
    let last = Promise.resolve();
    const live = aunties.map(
      (her, nth) => (last = last.then(() => (game.canSpeak ? askNeighbour({ ...about, her, nth }) : null))),
    );
    game.walkTo(3, 'window', game.L.building.goal, () => neighbours(aunties, live));
    game.steps(['talk', 'talk', 'talk'], 0);
  }
  async function neighbours(aunties, live) {
    const me = game.run,
      gone = () => me !== game.run,
      { L, lang } = game,
      spelled = (await clues)[lang] ?? {};
    game.talking();
    world.cook();
    sfx.whistle();
    await wait(900);
    for (const [i, l] of aunties.entries()) {
      if (gone()) return;
      const now = await Promise.race([live[i], wait(3000)]); // null, or too late: her lines in the language pack
      if (gone()) return;
      const her = packs[l],
        ask = now?.line ?? her.rounds[i].ask;
      api.her = l;
      game.steps(['talk', 'talk', 'talk'], i);
      world.kid.startle();
      world.focus(world.windowFocus, 1.3);
      // It gets harder: her own script, then her words in your script, then only her voice.
      const clue = now?.clue ?? (spelled[l]?.of === ask ? spelled[l].text : ask);
      const voiced =
        (now ? now.sound && game.play(now.sound, 0.7) : game.speak([ask], 0.7)) > 0 && !game.muted;
      world.aunty(i, voiced ? 6 : 1.2 + ask.length * 0.05);
      const onlyHeard = i === 2 && voiced;
      game.say('out', [ask, clue, onlyHeard ? '…' : ask][i], i ? 'sharp' : '', {
        name: `${L.building.aunty} ${i + 1}`,
      });
      await wait(900); // you may answer before she finishes
      if (gone()) return;
      const wrong = shuffle(Object.keys(packs).filter((o) => o !== l && o !== lang)).slice(0, 2);
      const pick = await game.askExcuse(
        [l, ...wrong].map((o) => ({ story: o, icon: 'talk', say: L.langs[o] })),
        onlyHeard ? L.building.listen : L.building.answer,
      );
      if (gone()) return;
      game.hushVoice();
      const right = pick?.story === l;
      if (right && now) {
        await chatWith(l, now, pick, gone, i);
        if (gone()) return;
        if (game.shak >= game.LIMIT) return game.lose(gone, L.building.end.lose);
        continue;
      }
      const answer = right ? her.building.sleep : her.building.what;
      if (pick) {
        world.kid.S.mood = 'talk';
        world.focus(world.kidFocus(), 1.4);
        game.say('me', packs[pick.story].building.hush, '', { sub: L.building.hush });
        await wait(2400);
        if (gone()) return;
        world.kid.S.mood = 'scared';
      }
      world.focus(world.windowFocus, 1.3);
      game.setShak(game.shak + (right ? -4 : WRONG) + toneOf(pick), true);
      if (!right) sfx.sting();
      const B = L.building,
        name = titleOf(i, l, now),
        meaning = right ? B.sleep : B.what,
        end = right
          ? B.calm
          : (pick ? B.wrong : B.late)
              .replace('{guess}', () => L.langs[pick?.story])
              .replace('{hers}', () => L.langs[l]);
      game.note({
        title: name,
        lines: [
          [B.aunty, now?.meaning ?? L.rounds[i].ask],
          ...(right
            ? [
                [L.ui.you, B.hush],
                [B.aunty, B.sleep],
              ]
            : []),
        ],
        good: right,
        end,
      });
      world.aunty(i, 2, right ? 0 : 1);
      game.say('out', meaning, '', { name, end: { text: end, good: right } });
      await game.heard(meaning + end, [answer], 0.7);
      if (gone()) return;
      game.hush();
      world.aunty(null);
      game.setClock(game.minute + 3);
      if (game.shak >= game.LIMIT) return game.lose(gone, L.building.end.lose);
    }
    world.kid.S.mood = 'calm';
    return game.win(false, gone, L.building.end.win);
  }

  const titleOf = (i, her, now) => {
    const { building: B, langs } = game.L;
    return [`${B.aunty} ${i + 1}`, langs[her], B.kinds[now?.id]].filter(Boolean).join(' · ');
  };

  // You know her language now, so you understand her. Tell her something that sends her back to bed.
  async function chatWith(her, now, guess, gone, i) {
    const { L } = game,
      B = L.building,
      { line, meaning, answers } = now,
      who = titleOf(i, her, now);
    game.setShak(game.shak - 4 + toneOf(guess), true);
    world.aunty(i, 2);
    game.say('out', meaning, '', { name: who });
    await wait(1600); // time to read before the match burns
    if (gone()) return;
    const pick = await game.askExcuse(
      answers.map((say) => ({ story: 'own', icon: 'talk', say })),
      B.tell.replace('{hers}', () => L.langs[her]),
      true,
    );
    if (gone()) return;
    let hers = null;
    if (pick) {
      world.kid.S.mood = 'talk';
      world.focus(world.kidFocus(), 1.4);
      game.say('me', pick.say);
      [hers] = await Promise.all([askNeighbour({ game: game.game, her, text: pick.say }), wait(1500)]);
      if (gone()) return;
      world.kid.S.mood = 'scared';
    }
    world.focus(world.windowFocus, 1.3);
    // If she can't answer after all, she takes your word for it. Silence is no answer.
    const shak = hers?.shak ?? (pick ? -4 : 12),
      calm = shak <= 0,
      own = packs[her].building,
      reply = hers?.line ?? (calm ? own.sleep : own.what),
      said = hers?.meaning ?? (calm ? B.sleep : B.what),
      end = hers?.kind === 'sweet' ? B.happy : calm ? B.calm : B.cross;
    game.setShak(game.shak + shak + toneOf(pick), true);
    if (!calm) sfx.sting();
    game.note({
      title: who,
      lines: [
        [B.aunty, meaning],
        [L.ui.you, pick?.say ?? '…'],
        [B.aunty, said],
        ...(hers?.post ? [[B.posted, hers.post]] : []),
      ],
      good: calm,
      end,
    });
    world.aunty(i, 1.2 + reply.length * 0.05, calm ? 0 : 1);
    game.say('out', said, '', { name: who, end: { text: end, good: calm } });
    if (hers?.sound) await wait(Math.max(game.play(hers.sound, 0.7) + 250, 1500 + (said + end).length * 45));
    else await game.heard(said + end, [reply], 0.7);
    if (gone()) return;
    game.hush();
    world.aunty(null);
    if (hers?.post) {
      const group = game.watchHer(Promise.resolve(), gone);
      group.onStep({ post: hers.post, reads: i < 2 ? B.reads : '' });
      await group.done();
      if (gone()) return;
      await wait(900 + hers.post.length * 40);
      if (gone()) return;
      game.closeMind();
    }
    game.setClock(game.minute + 3);
  }

  // ---------- 3: the note on the fridge ----------
  const paper = $('paper'),
    pen = paper.getContext('2d');
  let ink = 0,
    last = null;
  function clean() {
    ink = 0;
    pen.fillStyle = '#fff2d8';
    pen.fillRect(0, 0, paper.width, paper.height);
    pen.fillStyle = '#c9d8d4';
    for (let y = 72; y < paper.height; y += 72) pen.fillRect(0, y, paper.width, 2);
  }
  const at = (e) => {
    const r = paper.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * paper.width, ((e.clientY - r.top) / r.height) * paper.height];
  };
  paper.addEventListener('pointerdown', (e) => {
    paper.setPointerCapture(e.pointerId);
    last = at(e);
  });
  paper.addEventListener('pointermove', (e) => {
    if (!last) return;
    const now = at(e);
    Object.assign(pen, { strokeStyle: '#1b2f7a', lineWidth: 6, lineCap: 'round' });
    pen.beginPath();
    pen.moveTo(...last);
    pen.lineTo(...now);
    pen.stroke();
    ink += Math.hypot(now[0] - last[0], now[1] - last[1]);
    last = now;
  });
  for (const end of ['pointerup', 'pointercancel']) paper.addEventListener(end, () => (last = null));

  function chit() {
    game.walkTo(4, 'chit', game.L.chit.goal, writeNote);
    game.steps(['chit'], 0);
  }
  async function writeNote() {
    const me = game.run,
      gone = () => me !== game.run,
      { L, lang } = game,
      C = L.chit;
    game.talking();
    world.focus(world.fridgeFocus, 1.2);
    clean();
    $('chitPrompt').textContent = C.prompt;
    $('wipe').textContent = C.clear;
    $('stick').textContent = C.done;
    $('wipe').onclick = clean;
    $('chit').hidden = false;
    await new Promise((done) => {
      $('stick').onclick = () => {
        if (ink > 150) return done();
        paper.animate([{ rotate: '-1.5deg' }, { rotate: '1.5deg' }, { rotate: '0deg' }], 180); // still blank
      };
    });
    $('chit').hidden = true;
    sfx.tap();
    const image = paper.toDataURL('image/jpeg', 0.85);
    $('picture').src = image;
    const about = { game: game.game, lang, place: 'note', shak: game.shak, yesterday: game.notebook };
    let begin;
    const her = game.watchHer(new Promise((r) => (begin = r)), gone); // once she has her glasses on
    const answer = askMummy({ ...about, image }, her.onStep);
    world.S.face = true;
    world.focus(world.doorFocus, 1.3);
    world.S.want = 0.5;
    for (let i = 0; i < 4; i++) {
      sfx.step(0.45 + i * 0.18);
      world.S.near = 0.4 + i * 0.2;
      await wait(340);
    }
    if (gone()) return;
    await game.mummySays([C.reading], '', 0.8);
    begin();
    let hers = await answer;
    await her.done();
    if (gone()) return;
    game.closeMind();
    world.focus(world.doorFocus, 1.3);
    // Your own words, whatever they are. Only a note that nobody can read has to be read out.
    let note = hers?.text
      ? { ...C.notes.find((n) => n.story === hers.story), story: hers.story, shak: hers.shak, say: hers.text }
      : C.notes.find((n) => n.story === hers?.story);
    if (!note) {
      game.mummySays([C.unclear], 'sharp', 0.9);
      await wait(900);
      note = await game.askExcuse(C.notes, L.ui.answer, true);
      if (gone()) return;
      game.hushVoice();
      if (note) {
        const live = askMummy({ ...about, pick: note }, her.onStep);
        game.say('me', note.say);
        [hers] = await Promise.all([live, wait(1700)]);
        await her.done();
        if (gone()) return;
        game.closeMind();
        world.focus(world.doorFocus, 1.3);
        if (note.story === 'own')
          note = { shak: 40, ...note, ...(hers?.story && { story: hers.story, shak: hers.shak }) };
      }
    }
    // Saying nothing leaves the blame where it was: on you.
    const reply = note ? (hers?.reply ?? note.reply ?? L.tone.steady) : L.silent;
    game.setShak(game.shak + (note ? note.shak + toneOf(note) : 70), true);
    game.note(note ? note.story : 'quiet', note ? note.say : '…', reply);
    await game.mummySays([reply], game.shak >= game.LIMIT ? 'shout' : '', 1);
    if (gone()) return;
    game.setClock(game.minute + 7);
    game.hush();
    const titled = ([title, text]) => [hers?.headline ?? title, text];
    if (game.shak >= game.LIMIT) return game.lose(gone, titled(C.end.lose));
    const truth = note.story === 'truth';
    return game.win(truth, gone, titled(truth ? C.end.truth : C.end.win));
  }
  const api = { building, chit, her: null };
  return api;
}
