// How the player said it, not what they said. This listens to loudness, pitch and pauses only, so it works
// the same in every language, needs no network, and keeps no sound: each chunk is measured and dropped.
import { PitchDetector } from '../vendor/pitchy.js';

const HOP = 0.02; // seconds between measurements
const db = (power) => 10 * Math.log10(power + 1e-10);
const sorted = (a) => [...a].sort((x, y) => x - y);
const at = (a, q) => sorted(a)[Math.min(a.length - 1, Math.floor(a.length * q))];

// One pole each. Good enough to tell a pressed, bright shout from a soft voice.
const lowPass = (hz, rate) => {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / rate);
  let y = 0;
  return (x) => (y += k * (x - y));
};

// Feed it mono samples between -1 and 1 while the player talks, then call finish().
export function createTone(rate) {
  const size = Math.round(rate * 0.046),
    hop = Math.round(rate * HOP),
    detector = PitchDetector.forFloat32Array(size),
    buffer = new Float32Array(size),
    bright = new Float32Array(size),
    split = lowPass(1000, rate),
    top = lowPass(4000, rate),
    frames = [];
  let filled = 0;
  const measure = () => {
    let all = 0,
      high = 0;
    for (let i = 0; i < size; i++) {
      all += buffer[i] ** 2;
      high += bright[i] ** 2;
    }
    const [pitch, clarity] = detector.findPitch(buffer, rate);
    frames.push({
      level: db(all / size),
      tilt: db(high / size) - db(all / size),
      pitch: clarity > 0.8 && pitch > 70 && pitch < 700 ? pitch : 0,
    });
  };
  return {
    push(samples) {
      for (const x of samples) {
        buffer[filled] = x;
        const y = top(x);
        bright[filled++] = y - split(y);
        if (filled < size) continue;
        measure();
        buffer.copyWithin(0, hop);
        bright.copyWithin(0, hop);
        filled = size - hop;
      }
    },
    finish: () => describe(frames),
  };
}

// A key press or a tap on the table is not a word.
function withoutClicks(loud) {
  for (let i = 0, start = 0; i <= loud.length; i++) {
    if (loud[i]) continue;
    if (i - start < 4) loud.fill(false, start, i);
    start = i + 1;
  }
  return loud;
}
// Turns the measurements into a few numbers, or null when there was too little speech to judge.
export function describe(frames) {
  if (!frames.length) return null;
  const levels = frames.map((f) => f.level),
    peak = at(levels, 0.95),
    floor = Math.max(-90, at(levels, 0.05)),
    // speech is well above the room, and not far below the loudest part
    gate = Math.max(peak - 28, Math.min(floor + 9, peak - 9)),
    loud = withoutClicks(frames.map((f) => f.level > gate)),
    last = loud.lastIndexOf(true);
  // After a long silence the player is trying again, so only the last try counts.
  let first = last;
  for (let i = last, quiet = 0; i >= 0 && quiet * HOP < 1.5; i--) {
    quiet = loud[i] ? 0 : quiet + 1;
    if (loud[i]) first = i;
  }
  const spoken = frames.filter((f, i) => loud[i] && i >= first);
  if (peak < -65 || peak - floor < 6 || spoken.length * HOP < 0.35) return null;
  let quiet = 0,
    paused = 0;
  for (let i = first; i <= last; i++) {
    if (!loud[i]) quiet++;
    else {
      if (quiet * HOP >= 0.25) paused += quiet;
      quiet = 0;
    }
  }
  const voiced = spoken.filter((f) => f.pitch),
    pitches = voiced.map((f) => f.pitch);
  return {
    seconds: (last - first + 1) * HOP,
    level: at(
      spoken.map((f) => f.level),
      0.75,
    ),
    voiced: voiced.length / spoken.length,
    tilt: at(voiced.length ? voiced.map((f) => f.tilt) : spoken.map((f) => f.tilt), 0.5),
    pitch: pitches.length ? at(pitches, 0.5) : 0,
    pauses: paused / (last - first + 1),
  };
}

// What each tone does to Mummy's suspicion. Fixed here, so no model decides who wins.
export const TONE_SHAK = { steady: -4, whisper: 4, shaky: 6, shout: 12 };
// `usual` is how loud this player normally is, or null at the start. Microphones differ too much to rely on
// one level for everybody, so a shout is mostly a jump from there.
export function judge(voice, usual = null) {
  if (!voice) return null;
  if (voice.level > -10 || (usual !== null && voice.level > usual + 10)) return 'shout';
  if (voice.voiced < 0.15) return 'whisper'; // the vocal cords are not moving
  if (voice.pauses > 0.38) return 'shaky';
  return 'steady';
}

// Listens to one answer. `onAudio` is the microphone's: it calls back with (samples, rate) and returns a way
// to stop. The function you get back ends the listening. Tell it whether the answer was spoken, because
// a room with the television on is not an answer, and it says which tone it heard, or null.
const usualLevels = []; // how loud this player's normal answers were, kept until the page closes
export function listenForTone(onAudio) {
  let ear = null;
  const stop = onAudio((samples, rate) => (ear ??= createTone(rate)).push(samples));
  return (spoken) => {
    stop();
    if (!spoken) return null;
    const voice = ear?.finish() ?? null,
      tone = judge(voice, usualLevels.length ? at(usualLevels, 0.5) : null);
    if (tone === 'steady' || tone === 'shaky') usualLevels.push(voice.level);
    return tone;
  };
}
