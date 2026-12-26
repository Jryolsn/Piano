/** Where sounds are played, on its own audio clock (seconds). */
export interface SoundOutput {
  readonly currentTime: number;
  /** Seconds from scheduling time to the speaker, subtracted so sounds come as the notes reach the keys. */
  readonly latency: number;
  stopAll(): void;
}

/** How far ahead of the audio clock sounds are handed to the output, in wall-clock seconds. */
export const SCHEDULE_AHEAD = 0.1;
/** Most song seconds one frame can cover: the frame loop allows 0.1 s, at up to 150 % tempo. */
const MAX_FRAME = 0.15;

/**
 * Plays timed events, such as notes, in step with the practice position. Called once per frame with
 * the position the session just reached; events are scheduled slightly ahead on the audio clock so
 * timing does not depend on frame jitter.
 */
export class TimedPlayer<T extends { time: number }> {
  private next = 0;
  private last = 0;
  private running = false;

  constructor(
    /** Sorted by time. */
    private readonly events: readonly T[],
    private readonly out: SoundOutput,
    /** Sounds one event at `when` on the audio clock. */
    private readonly play: (event: T, when: number, tempo: number) => void,
  ) {}

  update(time: number, tempo: number, running: boolean): void {
    if (!running) {
      if (this.running) this.out.stopAll();
      this.running = false;
      this.last = time;
      return;
    }
    // When playback starts the position is already one frame in; events in that frame still count.
    const oneFrameIn = !this.running && time >= this.last && time - this.last <= MAX_FRAME;
    const from = oneFrameIn ? this.last : time;
    // Starting, or jumping back (loop restart): continue from the current position.
    if (!this.running || time < this.last) this.resync(from);
    this.running = true;
    this.last = time;

    const { currentTime, latency } = this.out;
    const horizon = time + (SCHEDULE_AHEAD + latency) * tempo;
    while (this.next < this.events.length && this.events[this.next]!.time < horizon) {
      const event = this.events[this.next++]!;
      // Events already passed (after a frame gap or a seek forward) are skipped, not played in a burst.
      if (event.time < from) continue;
      const when = currentTime + (event.time - time) / tempo - latency;
      this.play(event, Math.max(currentTime, when), tempo);
    }
  }

  /** Silences what is sounding and continues from `time` on the next update. Call on seek. */
  reset(time: number): void {
    if (this.running) this.out.stopAll();
    this.running = false;
    this.last = time;
  }

  private resync(time: number): void {
    this.out.stopAll();
    const i = this.events.findIndex((e) => e.time >= time);
    this.next = i === -1 ? this.events.length : i;
  }
}
