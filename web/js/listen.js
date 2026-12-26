// Turns the player's voice into words while they talk, through our own server. See docs/SARVAM.md.
// It uses the live connection when there is one. Otherwise it sends the clip so far, again and again.
import { onAudio } from './mic.js';

const RATE = 16000;
const LEAD = 0.3 * RATE; // kept from before the first loud moment, so the first letter is not lost
const PAUSE_MS = 600; // this much quiet ends a sentence
const EVERY_MS = 450; // between clips
const LONGEST = 20 * RATE;
let liveWorks = 'WebSocket' in globalThis;

// What the server behind this page says about speaking. A plain static host says that it is not ready.
export const canListen = async () => {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) return null;
  try {
    return await (await fetch('speech.json')).json();
  } catch {
    return null;
  }
};

// Is this chunk louder than the room? `floor` is how loud the room is, and follows it slowly.
function isVoice(chunk, floor) {
  let power = 0;
  for (const v of chunk) power += v * v;
  const loud = Math.sqrt(power / chunk.length);
  floor = Math.max(0.001, Math.min(floor * 1.01, loud));
  return { voice: loud > Math.max(0.006, floor * 3), floor };
}

// Calls onText(words so far, whether the sentence is over). Returns { busy(), stop() }.
export function listen(lang, onText) {
  const shrink = resampler();
  let stopped = false,
    socket = null,
    sending = false, // live: the connection is up
    waiting = 0, // finished sentences whose words are still on their way
    talking = false,
    quiet = 0,
    floor = 0.01,
    sound = [], // clip mode: this sentence. Before that: what the live connection has not had yet
    size = 0,
    sentence = 0,
    asking = false,
    askedAt = 0;

  const drop = () => {
    sound = [];
    size = 0;
  };
  const useClips = () => {
    if (stopped || sending === null) return;
    liveWorks = false;
    sending = null;
    socket?.close();
  };
  if (liveWorks) {
    socket = new WebSocket(`${location.origin.replace('http', 'ws')}/listen?lang=${lang}`);
    socket.binaryType = 'arraybuffer';
    const slow = setTimeout(useClips, 2500);
    socket.onmessage = ({ data }) => {
      if (stopped) return;
      const m = JSON.parse(data);
      if (m.event === 'session.begin') {
        clearTimeout(slow);
        sending = true;
        sound.forEach((s) => socket.send(s));
        drop();
      }
      if (m.event === 'transcript.partial') onText(m.text ?? '', false);
      if (m.event === 'transcript.final') {
        waiting = 0;
        onText(m.text ?? '', true);
      }
      if (m.event === 'error' && m.is_fatal) useClips();
    };
    socket.onclose = () => {
      clearTimeout(slow);
      useClips();
    };
  } else sending = null;

  async function ask(last) {
    const mine = sentence,
      body = wav(sound);
    asking = true;
    askedAt = performance.now();
    let text = '';
    for (let attempt = 0; attempt < (last ? 2 : 1); attempt++) {
      try {
        const r = await fetch(`listen?lang=${lang}`, { method: 'POST', body });
        if (r.ok) {
          text = (await r.json()).text;
          break;
        }
      } catch {}
      if (last) await new Promise((r) => setTimeout(r, 500));
    }
    asking = false;
    if (last) waiting--;
    if (stopped || (!last && mine !== sentence)) return; // half a sentence is no use once all of it is out
    if (last || text) onText(text, last);
  }

  const off = onAudio((chunk, rate) => {
    const now = isVoice(chunk, floor),
      { voice } = now;
    floor = now.floor;
    const ms = (chunk.length / rate) * 1000;
    quiet = voice ? 0 : quiet + ms;
    const small = shrink(chunk, rate);
    if (sending) {
      socket.send(small);
      if (voice) {
        talking = true;
        waiting = 1;
      } else if (quiet > PAUSE_MS) talking = false;
      return;
    }
    sound.push(small);
    size += small.length;
    if (voice) talking = true;
    if (!talking) while (size - sound[0].length > LEAD) size -= sound.shift().length;
    if (sending !== null || !talking) return;
    if (quiet > PAUSE_MS || size > LONGEST) {
      talking = false;
      waiting++;
      ask(true);
      sentence++;
      drop();
    } else if (!asking && performance.now() - askedAt > EVERY_MS && size > LEAD + 0.25 * RATE) ask(false);
  });

  return {
    busy: () => talking || waiting > 0,
    stop() {
      stopped = true;
      off();
      if (socket?.readyState === WebSocket.OPEN) socket.send('{"event":"end"}');
      socket?.close();
    },
  };
}

// Hears one whole answer: waits for a voice, and calls onClip(wav) when it has been quiet for a while after it.
// People stop to think in the middle of a story, so `pause` can be longer. Returns { busy(), stop() }.
export function hearOne(onClip, { pause = 900, longest = 20 } = {}) {
  const shrink = resampler();
  let sound = [],
    size = 0,
    voiced = 0,
    quiet = 0,
    floor = 0.01,
    talking = false;
  const off = onAudio((chunk, rate) => {
    const now = isVoice(chunk, floor),
      { voice } = now;
    floor = now.floor;
    const ms = (chunk.length / rate) * 1000,
      small = shrink(chunk, rate);
    quiet = voice ? 0 : quiet + ms;
    if (voice) voiced += ms;
    else if (!talking && quiet > 200) voiced = 0;
    if (voiced > 120) talking = true; // a click is shorter than this
    sound.push(small);
    size += small.length;
    if (!talking) while (size - sound[0].length > LEAD) size -= sound.shift().length;
    else if (quiet > pause || size > longest * RATE) {
      off();
      talking = false;
      onClip(wav(sound));
    }
  });
  return { busy: () => talking, stop: off };
}

// Averages neighbouring samples down to 16 kHz, 16-bit. Keeps its place between chunks.
function resampler() {
  let sum = 0,
    n = 0,
    pos = 0;
  return (chunk, rate) => {
    const out = [],
      step = Math.max(1, rate / RATE);
    for (const v of chunk) {
      sum += v;
      n++;
      if (++pos >= step) {
        out.push(Math.max(-1, Math.min(1, sum / n)) * 32767);
        pos -= step;
        sum = n = 0;
      }
    }
    return Int16Array.from(out);
  };
}
function wav(parts) {
  const bytes = parts.reduce((n, p) => n + p.byteLength, 0),
    head = new DataView(new ArrayBuffer(44)),
    word = (at, s) => [...s].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF');
  head.setUint32(4, 36 + bytes, true);
  word(8, 'WAVEfmt ');
  head.setUint32(16, 16, true);
  head.setUint16(20, 1, true);
  head.setUint16(22, 1, true);
  head.setUint32(24, RATE, true);
  head.setUint32(28, RATE * 2, true);
  head.setUint16(32, 2, true);
  head.setUint16(34, 16, true);
  word(36, 'data');
  head.setUint32(40, bytes, true);
  return new Blob([head, ...parts], { type: 'audio/wav' });
}
