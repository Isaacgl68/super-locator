const LEAD = 0.1; // seconds kept ahead, so a chunk that is a little late isn't heard

/** Plays a recording while it is still arriving: 16-bit little-endian mono samples (backend/src/ai/speech.js). */
export default class PcmPlayer {
  sources = new Set();
  rest = new Uint8Array(0); // half a sample, when a chunk ends inside one
  last = 0; // the last sample of the previous chunk
  position = 1; // of the next sample to play, in samples of the recording, counted from `last`
  nextTime = 0;
  onEnded = null;

  /** @param {AudioContext} context @param {number} rate samples a second of the recording */
  constructor(context, rate) {
    this.context = context;
    this.step = rate / context.sampleRate;
  }

  /** @param {Uint8Array} chunk */
  push(chunk) {
    const bytes = new Uint8Array(this.rest.length + chunk.length);
    bytes.set(this.rest);
    bytes.set(chunk, this.rest.length);
    const count = bytes.length >> 1;
    this.rest = bytes.slice(count * 2);
    if (!count) return;

    // To the context's rate here and not by the browser, which does each chunk by itself: that clicks where they join.
    const view = new DataView(bytes.buffer);
    const sample = (i) => (i === 0 ? this.last : view.getInt16((i - 1) * 2, true) / 32768);
    const samples = [];
    for (; this.position <= count; this.position += this.step) {
      const i = Math.floor(this.position);
      const part = this.position - i;
      samples.push(part ? sample(i) * (1 - part) + sample(i + 1) * part : sample(i));
    }
    this.last = sample(count);
    this.position -= count;
    if (!samples.length) return;
    const buffer = this.context.createBuffer(1, samples.length, this.context.sampleRate);
    buffer.getChannelData(0).set(samples);

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);
    source.onended = () => {
      this.sources.delete(source);
      if (!this.sources.size) this.onEnded?.();
    };
    this.sources.add(source);
    if (this.nextTime < this.context.currentTime) this.nextTime = this.context.currentTime + LEAD;
    source.start(this.nextTime);
    this.nextTime += buffer.duration;
  }

  /** All chunks were pushed: call `onEnded` when the last one was heard. */
  finish(onEnded) {
    this.onEnded = onEnded;
    if (!this.sources.size) onEnded();
  }

  stop() {
    this.onEnded = null;
    for (const source of this.sources) source.stop();
    this.sources.clear();
  }
}
