import type { SoundOutput } from './timed-player';

/**
 * The clicks lie above the 5 kHz the note detector listens up to (`maxHz` in `verifier.ts`), so the
 * microphone can hear them without taking them for piano notes.
 */
const CLICK_HZ = 6400;
/** First beat of a bar. */
const ACCENT_HZ = 8000;
const CLICK_LEVEL = 0.35;
const ACCENT_LEVEL = 0.7;
const CLICK_SECONDS = 0.03;

/** One click. It swells and fades smoothly, since a sharp edge would spread down among the piano notes. */
export function clickSamples(sampleRate: number, accent: boolean): Float32Array<ArrayBuffer> {
  const hz = accent ? ACCENT_HZ : CLICK_HZ;
  const level = accent ? ACCENT_LEVEL : CLICK_LEVEL;
  const length = Math.round(CLICK_SECONDS * sampleRate);
  return Float32Array.from({ length }, (_, i) => {
    const envelope = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (length - 1));
    return level * envelope * Math.sin((2 * Math.PI * hz * i) / sampleRate);
  });
}

/** Sounds the metronome's clicks on its own AudioContext, which is opened by the first `resume`. */
export class Metronome implements SoundOutput {
  private ctx: AudioContext | null = null;
  private buffers: { accent: AudioBuffer; beat: AudioBuffer } | null = null;
  private readonly sources = new Set<AudioBufferSourceNode>();

  get currentTime(): number {
    return this.ctx?.currentTime ?? 0;
  }

  get latency(): number {
    return this.ctx ? this.ctx.baseLatency + (this.ctx.outputLatency || 0) : 0;
  }

  /** Must run from a user gesture: browsers start audio only then. */
  async resume(): Promise<void> {
    if (!this.ctx) {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      const buffer = (accent: boolean) => {
        const samples = clickSamples(ctx.sampleRate, accent);
        const b = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        b.copyToChannel(samples, 0);
        return b;
      };
      this.ctx = ctx;
      this.buffers = { accent: buffer(true), beat: buffer(false) };
    }
    await this.ctx.resume();
  }

  click(accent: boolean, when: number): void {
    if (!this.ctx || !this.buffers) return;
    const source = this.ctx.createBufferSource();
    source.buffer = accent ? this.buffers.accent : this.buffers.beat;
    source.connect(this.ctx.destination);
    // The click is loudest in its middle, which is what should fall on the beat.
    source.start(Math.max(this.ctx.currentTime, when - CLICK_SECONDS / 2));
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
  }

  /** Drops the clicks that are scheduled or sounding. */
  stopAll(): void {
    for (const source of this.sources) source.stop();
    this.sources.clear();
  }

  async close(): Promise<void> {
    const { ctx } = this;
    this.ctx = null;
    this.buffers = null;
    this.sources.clear();
    await ctx?.close();
  }
}
