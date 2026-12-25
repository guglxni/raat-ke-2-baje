// The microphone, for anything that wants to hear the player. Knows nothing about speech or the game.
const listeners = new Set();
let open = null;

// Asks for permission the first time. Call it from a tap. Rejects when there is no microphone or the answer is no.
export function openMic() {
  open ??= start().catch((e) => {
    open = null;
    throw e;
  });
  return open;
}
async function start() {
  const stream = await navigator.mediaDevices.getUserMedia({
    // No automatic gain: it would make a whisper and a shout sound alike.
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: false },
  });
  const ctx = new AudioContext();
  try {
    await ctx.audioWorklet.addModule('js/mic-worklet.js');
    await ctx.resume();
    const node = new AudioWorkletNode(ctx, 'mic', {
      numberOfOutputs: 0,
      channelCount: 1,
      channelCountMode: 'explicit',
    });
    node.port.onmessage = (e) => listeners.forEach((hear) => hear(e.data, ctx.sampleRate));
    ctx.createMediaStreamSource(stream).connect(node);
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    ctx.close();
    throw e;
  }
  return { stream, ctx };
}
// Turns the browser's recording light off.
export async function closeMic() {
  const was = open;
  open = null;
  const mic = await was?.catch(() => null);
  mic?.stream.getTracks().forEach((t) => t.stop());
  mic?.ctx.close();
}
// Calls hear(Float32Array, sampleRate) with raw mono sound while the microphone is open. Returns a function that stops it.
export function onAudio(hear) {
  listeners.add(hear);
  return () => listeners.delete(hear);
}
