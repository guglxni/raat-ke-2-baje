// Runs on the audio thread. Collects the microphone into mono chunks of about 40 ms and posts them.
registerProcessor(
  'mic',
  class extends AudioWorkletProcessor {
    chunk = new Float32Array(Math.round(sampleRate * 0.04));
    at = 0;
    process([input]) {
      const [mono] = input;
      for (let i = 0; mono && i < mono.length; i++) {
        this.chunk[this.at++] = mono[i];
        if (this.at === this.chunk.length) {
          this.port.postMessage(this.chunk.slice());
          this.at = 0;
        }
      }
      return true;
    }
  },
);
