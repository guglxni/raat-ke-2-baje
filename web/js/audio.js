// Every sound except Mummy's voice is synthesised in the browser.
let ctx,
  out,
  music,
  tension = 0,
  muted = false;
export function startAudio() {
  if (ctx) return ctx.resume();
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.75;
  const squeeze = ctx.createDynamicsCompressor();
  out.connect(squeeze).connect(ctx.destination);
  music = ctx.createGain();
  music.gain.value = 0.5;
  music.connect(out);
  setInterval(() => {
    if (ctx.state === 'running')
      for (let i = 0; i < 4; i++) tone(4300, ctx.currentTime + i * 0.055, 0.04, 0.01);
  }, 1100); // crickets
  tiptoe();
}
export function setMuted(m) {
  muted = m;
  if (out) out.gain.setTargetAtTime(m ? 0 : 0.75, ctx.currentTime, 0.03);
}
export function setTension(k) {
  tension = k;
}
function tone(freq, at, dur, gain, type = 'sine', slide = 0, to = out) {
  const o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(to);
  o.start(at);
  o.stop(at + dur + 0.02);
}
function noise(at, dur, gain, freq, q = 1) {
  const n = Math.max(1, Math.floor(ctx.sampleRate * dur)),
    b = ctx.createBuffer(1, n, ctx.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = b;
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  g.gain.value = gain;
  s.connect(f).connect(g).connect(out);
  s.start(at);
}
// A plucked tiptoe tune that speeds up as Mummy gets suspicious.
const TUNE = [
  0,
  null,
  3,
  null,
  7,
  6,
  null,
  3,
  0,
  null,
  3,
  6,
  5,
  null,
  null,
  -2,
  0,
  null,
  3,
  null,
  8,
  7,
  null,
  5,
  3,
  null,
  1,
  null,
  0,
  null,
  null,
  null,
];
function tiptoe() {
  let i = 0,
    at = ctx.currentTime + 0.3;
  setInterval(() => {
    if (ctx.state !== 'running' || document.hidden) {
      at = ctx.currentTime + 0.1;
      return;
    }
    while (at < ctx.currentTime + 0.25) {
      const n = TUNE[i % 32];
      if (n != null) {
        const f = 147 * 2 ** (n / 12);
        tone(f, at, 0.34, 0.1, 'triangle', 0.995, music);
        tone(f * 2, at, 0.12, 0.03, 'sine', 0, music);
      }
      if (i % 8 === 0) tone(73.5, at, 0.5, 0.1, 'sine', 0.9, music);
      if (tension > 0.6 && i % 2) tone(1500, at, 0.025, 0.02, 'square', 0, music);
      i++;
      at += 0.2 - tension * 0.07;
    }
  }, 80);
}
export const decode = (bytes) => ctx.decodeAudioData(bytes);
// Plays Mummy's lines back to back, muffled by her door until she is near, with the tune turned down.
// With `phone` it sounds like an old telephone instead.
export function playVoice(sounds, near, phone = false) {
  if (ctx?.state !== 'running') return null;
  const door = ctx.createBiquadFilter(),
    level = ctx.createGain(),
    start = ctx.currentTime + 0.05;
  door.type = 'lowpass';
  door.frequency.value = 2200 * 5 ** Math.max(0, Math.min(1, near));
  level.gain.value = 1.5;
  if (phone) {
    door.type = 'bandpass';
    door.frequency.value = 1300;
    door.Q.value = 0.8;
    level.gain.value = 2.6; // the filter takes a lot away
  }
  door.connect(level).connect(out);
  let at = start;
  const sources = sounds.map((buffer) => {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.connect(door);
    s.start(at);
    at += buffer.duration + 0.08;
    return s;
  });
  const g = music.gain;
  g.cancelScheduledValues(0);
  g.setTargetAtTime(0.15, start, 0.08);
  g.setTargetAtTime(0.5, at, 0.4);
  return {
    ms: (at - ctx.currentTime) * 1000,
    stop() {
      if (ctx.currentTime >= at) return;
      level.gain.setTargetAtTime(0, ctx.currentTime, 0.03); // a short fade, so it does not click
      sources.forEach((s) => s.stop(ctx.currentTime + 0.15));
      g.cancelScheduledValues(0);
      g.setTargetAtTime(0.5, ctx.currentTime, 0.4);
    },
  };
}
// Turns the tune right down while the microphone is listening.
export function quieten(on) {
  if (!ctx) return;
  music.gain.cancelScheduledValues(0);
  music.gain.setTargetAtTime(on ? 0.03 : 0.5, ctx.currentTime, 0.1);
}
const ready =
  (f) =>
  (...a) => {
    if (ctx?.state === 'running') f(ctx.currentTime, ...a);
  };
export const sfx = {
  clang: ready((t, v = 1) => {
    const p = 0.92 + Math.random() * 0.2;
    [523, 1187, 1893, 2741, 4120].forEach((f, k) =>
      tone(f * p, t, (0.3 + v * 0.9) / (k * 0.6 + 1), (0.2 * v) / (k + 1)),
    );
    noise(t, 0.04, 0.25 * v, 3000);
  }),
  whistle: ready((t) => {
    noise(t, 1.6, 0.5, 2600, 7);
    tone(2450, t + 0.08, 1.4, 0.07, 'triangle', 1.06);
    tone(2475, t + 0.08, 1.4, 0.05, 'triangle', 1.06);
  }),
  step: ready((t, v = 1) => {
    tone(82, t, 0.16, 0.5 * v, 'sine', 0.5);
    noise(t, 0.05, 0.18 * v, 420);
  }),
  hop: ready((t) => {
    noise(t, 0.06, 0.06, 600);
    tone(150, t, 0.07, 0.05, 'sine', 0.6);
  }),
  click: ready((t) => {
    noise(t, 0.02, 0.5, 2200);
    tone(140, t, 0.06, 0.3, 'square');
  }),
  // two short rings, as an Indian landline does
  ring: ready((t) => {
    for (const at of [0, 0.45])
      for (let i = 0; i < 9; i++) tone(i % 2 ? 1180 : 1420, t + at + i * 0.034, 0.07, 0.09, 'triangle');
  }),
  creak: ready((t) => {
    tone(310, t, 0.7, 0.05, 'sawtooth', 1.7);
    tone(200, t + 0.45, 0.6, 0.05, 'sawtooth', 1.5);
    noise(t + 0.95, 0.08, 0.3, 900);
  }),
  snore: ready((t) => {
    for (const at of [0, 1.5]) {
      noise(t + at, 0.8, 0.22, 240, 2);
      tone(90, t + at, 0.7, 0.09, 'sawtooth', 0.8);
    }
  }),
  pop: ready((t) => tone(420, t, 0.09, 0.1, 'sine', 1.7)),
  tap: ready((t) => tone(620, t, 0.05, 0.06, 'triangle', 0.8)),
  meow: ready((t) => {
    const o = ctx.createOscillator(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(420, t);
    o.frequency.linearRampToValueAtTime(690, t + 0.16);
    o.frequency.linearRampToValueAtTime(380, t + 0.62);
    f.type = 'bandpass';
    f.Q.value = 3;
    f.frequency.setValueAtTime(700, t);
    f.frequency.linearRampToValueAtTime(1900, t + 0.2);
    f.frequency.linearRampToValueAtTime(800, t + 0.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.66);
    o.connect(f).connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.7);
  }),
  sting: ready((t) => {
    [147, 156, 220].forEach((f) => tone(f, t, 1.1, 0.13, 'sawtooth', 0.97));
    tone(55, t, 0.9, 0.4, 'sine', 0.7);
  }),
  win: ready((t) =>
    [392, 494, 587, 784, 988].forEach((f, i) => {
      tone(f, t + i * 0.11, 0.7, 0.12, 'triangle');
      tone(f * 2, t + i * 0.11, 0.3, 0.03);
    }),
  ),
};
