// The score at the end of a game, the picture of it, and links that dare a friend to beat it.
// A link only holds numbers and a language, so nobody can use one to put words into the game.

const $ = (id) => document.getElementById(id);
const SIZES = { post: [1080, 1350], story: [1080, 1920] };
// Instagram puts its own buttons over the top and the bottom of a story.
const EDGES = { post: [56, 0], story: [230, 250] };

// ?beat=82&level=4&lang=ta, or null. Levels count from 1 in a link.
export function readDare(search, levels, langs) {
  const q = new URLSearchParams(search),
    whole = (name) => (/^\d{1,3}$/.test(q.get(name) ?? '') ? +q.get(name) : NaN),
    score = whole('beat'),
    level = whole('level') - 1;
  if (!(score <= 100) || !(level >= 0 && level < levels)) return null;
  return { score, level, lang: langs.includes(q.get('lang')) ? q.get('lang') : null };
}
export function dareLink({ score, level, lang }) {
  const url = new URL(location.pathname, location.origin);
  url.search = new URLSearchParams({ beat: score, level: level + 1, lang });
  return url.href;
}
// What is left of Mummy's trust. Whoever is caught gets 25 at most, also when somebody told on them at once.
export const scoreOf = (shak, lost) => Math.round(Math.max(0, Math.min(lost ? 25 : 100, 100 - shak)));

// The last thing you said and the answer to it, from the lines on the last card.
export function lastWords(said, you) {
  const last = said.at(-1);
  if (!last) return null;
  if (!last.lines) return { me: last[1], her: last[2] };
  const mine = last.lines.findLastIndex(([who]) => who === you);
  if (mine < 0) return { me: '', her: last.lines.at(-1)[1] };
  return { me: last.lines[mine][1], her: last.lines[mine + 1]?.[1] ?? '' };
}

// ---------- the picture ----------
// The kitchen's floor tile from style.css, or null. It gets a size, because some browsers draw nothing without one.
async function floorTile(css) {
  try {
    const image = new Image();
    image.src = css
      .getPropertyValue('--tile')
      .trim()
      .slice(5, -2)
      .replace("viewBox='0 0 64 64'", "viewBox='0 0 64 64' width='54' height='54'");
    await image.decode();
    return image;
  } catch {
    return null;
  }
}
async function draw(shape, { world, L, result }) {
  const [w, h] = SIZES[shape],
    [top, bottom] = EDGES[shape],
    { score, level, lost, title, words, note } = result,
    S = L.share,
    css = getComputedStyle(document.body),
    colour = (name) => css.getPropertyValue(`--${name}`).trim(),
    family = css.fontFamily,
    all = [title, words?.me, words?.her, S.score, S.beat, L.ui.title, L.levels.names[level], '0/100'].join(
      ' ',
    );
  // A canvas does not wait for a font, and draws boxes instead.
  await Promise.all([500, 700].map((weight) => document.fonts.load(`${weight} 40px ${family}`, all)));
  const tile = await floorTile(css);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const FOOT = 196,
    foot = h - bottom - FOOT;

  // Breaks the text into lines, and makes it smaller until it fits.
  const fit = (text, { size, least = size * 0.6, width, lines = 1, weight = 700 }) => {
    for (;;) {
      g.font = `${weight} ${size}px ${family}`;
      const out = [''];
      for (const word of text.split(/\s+/)) {
        const longer = `${out.at(-1)} ${word}`.trim();
        if (out.at(-1) && g.measureText(longer).width > width) out.push(word);
        else out[out.length - 1] = longer;
      }
      const fits = out.length <= lines && out.every((l) => g.measureText(l).width <= width);
      if (fits) return { out, size, font: g.font };
      if (size <= least) {
        const cut = out.slice(0, lines);
        if (out.length > lines) cut[lines - 1] = cut.at(-1).split(' ').slice(0, -1).join(' ') + '…';
        return { out: cut, size, font: g.font };
      }
      size -= 2;
    }
  };
  const write = (t, x, y, fill, gap = 1.22) => {
    g.font = t.font;
    g.fillStyle = fill;
    t.out.forEach((l, i) => g.fillText(l, x, y + i * t.size * gap));
    return y + (t.out.length - 1) * t.size * gap;
  };
  const box = (x, y, bw, bh, r, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, bw, bh, r);
    g.fill();
  };

  // What you and she said, measured first: the room gets the space that is left.
  const PAD = 30,
    talk = [
      !note && words?.me && { text: words.me, mine: true },
      words?.her && { text: words.her, mine: false },
    ]
      .filter(Boolean)
      .map((b) => {
        const t = fit(b.text, { size: 42, least: 34, width: 760, lines: 3 });
        g.font = t.font;
        const wide = Math.max(...t.out.map((l) => g.measureText(l).width));
        return { ...b, t, w: wide + PAD * 2, h: t.out.length * t.size * 1.22 + PAD * 1.3 };
      }),
    talkHeight = talk.reduce((n, b) => n + b.h + 18, 0),
    heading = fit(title, { size: 112, least: 60, width: w - 120, lines: 2 }),
    headingEnd = top + 76 + heading.size * (0.95 + (heading.out.length - 1) * 1.12),
    talkTop = foot - 44 - talkHeight;

  // the room, just as the game ended
  world.photo(w, h, { top: (headingEnd + 20) / h, bottom: (h - talkTop) / h }, (canvas) =>
    g.drawImage(canvas, 0, 0, w, h),
  );
  const shade = g.createLinearGradient(0, 0, 0, headingEnd + 60);
  shade.addColorStop(0, '#0a1a1fd0');
  shade.addColorStop(1, '#0a1a1f00');
  g.fillStyle = shade;
  g.fillRect(0, 0, w, headingEnd + 60);

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  write(
    fit(`${L.ui.title} · ${L.levels.names[level]}`, { size: 44, width: w - 120 }),
    w / 2,
    top + 44,
    colour('steel'),
  );
  const line = top + 76 + heading.size * 0.95;
  for (let i = 9; i > 0; i--) write(heading, w / 2 + i, line + i, i > 5 ? '#7c1d10' : '#b8321c', 1.12);
  write(heading, w / 2, line, lost ? '#ff8d6b' : colour('bulb'), 1.12);

  // the score, on a steel thali
  const R = 142,
    x = w - R - 44,
    y = Math.max(headingEnd + R + 20, talkTop - R - 6);
  g.save();
  g.shadowColor = '#000a';
  g.shadowBlur = 40;
  g.shadowOffsetY = 14;
  g.fillStyle = '#b9c7c6';
  g.beginPath();
  g.arc(x, y, R, 0, 7);
  g.fill();
  g.restore();
  const steel = g.createLinearGradient(x - R, y - R, x + R, y + R);
  steel.addColorStop(0, '#ffffff');
  steel.addColorStop(0.45, '#a9b9b9');
  steel.addColorStop(0.6, '#eef4f2');
  steel.addColorStop(1, '#8c9f9f');
  for (const [r, fill] of [
    [R, steel],
    [R - 12, '#7f9393'],
    [R - 16, '#e3ece8'],
  ]) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  write(fit(String(score), { size: 130, width: 230 }), x, y + 22, lost ? '#b8321c' : '#17606b');
  write(fit('/100', { size: 34, width: 190, weight: 500 }), x, y + 58, colour('ink'));
  write(fit(S.score, { size: 32, least: 20, width: 170 }), x, y + 94, colour('ink'));

  // the note that you wrote
  if (note) {
    const nw = 430,
      nh = (nw * note.naturalHeight) / note.naturalWidth;
    g.save();
    g.translate(56 + nw / 2, y - 8);
    g.rotate(-0.07);
    g.shadowColor = '#000a';
    g.shadowBlur = 30;
    g.shadowOffsetY = 12;
    g.drawImage(note, -nw / 2, -nh / 2, nw, nh);
    g.restore();
    g.save();
    g.translate(56 + nw / 2, y - 8 - nh / 2);
    g.rotate(-0.12);
    box(-60, -18, 120, 36, 4, '#ffd05ecc');
    g.restore();
  }

  let at = talkTop;
  g.textAlign = 'left';
  for (const b of talk) {
    const left = b.mine ? w - b.w - 48 : 48,
      fill = b.mine ? colour('steel') : colour('bulb');
    box(left, at, b.w, b.h, 34, fill);
    g.beginPath(); // its tail
    const tail = b.mine ? left + b.w - 40 : left + 40,
      way = b.mine ? 1 : -1;
    g.moveTo(tail - 22, at + b.h - 4);
    g.lineTo(tail + 22, at + b.h - 4);
    g.lineTo(tail + way * 30, at + b.h + 20);
    g.fill();
    write(b.t, left + PAD, at + PAD * 0.65 + b.t.size * 0.95, colour('ink'));
    at += b.h + 18;
  }

  // the dare, and where to play. A picture has no link to tap, so the address is written on it.
  g.fillStyle = colour('cream');
  g.fillRect(0, foot, w, FOOT);
  if (tile) {
    g.fillStyle = g.createPattern(tile, 'repeat');
    for (const [from, to] of [
      [foot - 20, foot + 12],
      [foot + FOOT, h],
    ]) {
      g.save();
      g.translate(0, from);
      g.fillRect(0, 0, w, to - from);
      g.restore();
    }
  }
  g.textAlign = 'center';
  write(fit(S.beat, { size: 70, least: 44, width: w - 100 }), w / 2, foot + 100, '#b8321c');
  write(
    fit(location.host + location.pathname.replace(/\/$/, ''), {
      size: 38,
      least: 24,
      width: w - 100,
      weight: 500,
    }),
    w / 2,
    foot + 158,
    colour('ink'),
  );
  return new Promise((done, no) =>
    c.toBlob((b) => (b ? done(b) : no(new Error('no picture'))), 'image/jpeg', 0.92),
  );
}

// ---------- the panel ----------
// words() gives the language pack. The result of a game is handed to open().
export function createShare(world, words) {
  const panel = $('brag');
  let shape = 'post',
    result = null,
    file = null,
    picture = '',
    turn = 0;

  const link = () => dareLink(result),
    // Names and numbers side by side, so that no language has to bend a word round them.
    text = () => {
      const L = words();
      return `${L.ui.title} · ${L.levels.names[result.level]}: ${result.score}/100. ${L.share.beat}`;
    };

  async function make() {
    const mine = ++turn;
    file = null;
    for (const s of ['post', 'story']) $(`shape-${s}`).setAttribute('aria-pressed', s === shape);
    $('shareSend').disabled = $('shareSave').disabled = true;
    let blob;
    try {
      blob = await draw(shape, { world, L: words(), result });
    } catch (e) {
      console.warn('No picture:', e.message); // the links still work
      return;
    }
    if (mine !== turn) return;
    file = new File([blob], `raat-ke-2-baje-${result.score}-${shape}.jpg`, { type: blob.type });
    URL.revokeObjectURL(picture);
    $('sharePicture').src = picture = URL.createObjectURL(blob);
    $('shareSend').hidden = !navigator.canShare?.({ files: [file] });
    $('shareSend').disabled = $('shareSave').disabled = false;
  }
  function open(r) {
    result = r;
    const S = words().share;
    $('sharePicture').removeAttribute('src');
    $('sharePicture').alt = text();
    $('shape-post').textContent = S.post;
    $('shape-story').textContent = S.story;
    $('shareSend').textContent = S.send;
    $('shareSend').hidden = !navigator.canShare;
    $('shareSave').textContent = S.save;
    $('shareCopy').textContent = S.copy;
    $('shareClose').setAttribute('aria-label', S.close);
    $('shareNote').textContent = '';
    $('shareX').href = `https://x.com/intent/post?${new URLSearchParams({ text: text(), url: link() })}`;
    $('shareWhatsApp').href = `https://wa.me/?${new URLSearchParams({ text: `${text()} ${link()}` })}`;
    panel.showModal();
    make();
  }

  for (const s of ['post', 'story'])
    $(`shape-${s}`).onclick = () => {
      shape = s;
      make();
    };
  $('shareClose').onclick = () => panel.close();
  panel.onclick = (e) => e.target === panel && panel.close(); // outside of it
  $('shareSend').onclick = async () => {
    try {
      // The link goes into the text, because many apps drop a separate one when there is a picture.
      await navigator.share({ files: [file], text: `${text()} ${link()}` });
    } catch (e) {
      if (e.name !== 'AbortError') console.warn('Not shared:', e.message);
    }
  };
  $('shareSave').onclick = () => {
    const a = document.createElement('a');
    a.href = picture;
    a.download = file.name;
    a.click();
  };
  $('shareCopy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(link());
      $('shareNote').textContent = words().share.copied;
    } catch {
      $('shareNote').textContent = link(); // to copy by hand
    }
  };
  return { open };
}
