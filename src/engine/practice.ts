import type { Hand, Note, Song } from '../song/model';
import { buildSteps, CHORD_TOLERANCE, type Step } from './steps';

/** How time moves: `wait` holds at each step until it is played; `flow` keeps going. */
export type PracticeMode = 'wait' | 'flow';

/** Outcome of one step. Steps are only judged while listening. */
export type StepResult = 'pending' | 'hit' | 'missed';

export interface PracticeSummary {
  hit: number;
  missed: number;
}

export interface LoopRange {
  from: number;
  to: number;
}

/** A step that may be played right now. */
export interface OpenStep {
  /** Identifies the step to `reportMatch`. */
  index: number;
  /** MIDI notes to strike together. */
  midi: readonly number[];
}

export interface PracticeOptions {
  mode: PracticeMode;
  /** The player is heard (mic or touch), so steps passed unplayed in flow mode count as missed. */
  listening: boolean;
  /** Playback speed, 1 = 100 %. Clamped to [MIN_TEMPO, MAX_TEMPO]. */
  tempo: number;
  hands: Hand[];
  loop: LoopRange | null;
}

export const MIN_TEMPO = 0.25;
export const MAX_TEMPO = 1.5;
/** How long before its onset (wall-clock seconds) a step may already be played. */
export const EARLY_WINDOW = 0.2;
/** The same in wait mode, where nobody keeps the beat. Fast notes get less, see `waitEarlyWindow`. */
export const WAIT_EARLY_WINDOW = 0.5;
/** Largest part of the gap to the previous step that the wait mode window may take up. */
const MAX_GAP_SHARE = 2 / 3;
/** Wall-clock seconds after a strike during which the detector may still take it for a new one. */
const FRESH_STRIKE = 0.6;
/** How long after its onset (wall-clock seconds) a step still counts in flow mode. */
export const LATE_WINDOW = 0.25;

const DEFAULTS: PracticeOptions = { mode: 'wait', listening: true, tempo: 1, hands: ['left', 'right'], loop: null };

/**
 * Practice transport: position, tempo, seek, loop and wait mode.
 * Pure logic with no timers; the caller drives it with `tick(dt)` from its frame loop.
 */
export class PracticeSession {
  readonly song: Song;
  private opts: PracticeOptions;
  private steps: Step[] = [];
  private results: StepResult[] = [];
  /** Index of the first step not yet played or passed. Later steps may already be hit. */
  private current = 0;
  private t = 0;
  private isPlaying = false;
  private isWaiting = false;
  /** Wall-clock seconds of count-in left before the position moves. */
  private leadIn = 0;

  constructor(song: Song, options: Partial<PracticeOptions> = {}) {
    this.song = song;
    this.opts = { ...DEFAULTS, hands: [] };
    this.setOptions({ hands: DEFAULTS.hands, ...options });
  }

  get time(): number {
    return this.t;
  }

  get playing(): boolean {
    return this.isPlaying;
  }

  /** True while wait mode holds the position until the current step is played. */
  get waiting(): boolean {
    return this.isWaiting;
  }

  /** Seconds left of the count-in; 0 when the song is moving or stopped. */
  get countIn(): number {
    return this.leadIn;
  }

  get options(): Readonly<PracticeOptions> {
    return this.opts;
  }

  setOptions(patch: Partial<PracticeOptions>): void {
    const next = { ...this.opts, ...patch };
    next.tempo = Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, next.tempo));
    next.loop = next.loop && this.normalizeLoop(next.loop);
    const handsChanged = !sameHands(this.opts.hands, next.hands);
    this.opts = next;
    if (next.mode === 'flow') this.isWaiting = false;
    else this.leadIn = 0;
    if (handsChanged) {
      this.steps = buildSteps(this.song.notes, next.hands);
      this.results = this.steps.map(() => 'pending');
      this.seek(this.t);
    }
    const { loop } = next;
    if (loop && (this.t < loop.from || this.t >= loop.to)) this.seek(loop.from);
  }

  /**
   * Starts or resumes. In flow mode the position stands still for the first `countIn` wall-clock
   * seconds; wait mode ignores it, since it stops at the first step anyway.
   */
  play(countIn = 0): void {
    if (this.t >= this.song.duration) this.seek(this.opts.loop?.from ?? 0);
    this.leadIn = this.opts.mode === 'flow' ? countIn : 0;
    this.isPlaying = true;
  }

  pause(): void {
    this.isPlaying = false;
    this.leadIn = 0;
  }

  seek(time: number): void {
    this.t = Math.min(this.song.duration, Math.max(0, time));
    this.isWaiting = false;
    this.current = this.firstStepAtOrAfter(this.t);
    this.results.fill('pending', this.current);
  }

  /** Advances by `dt` wall-clock seconds. */
  tick(dt: number): void {
    if (!this.isPlaying || this.isWaiting || dt <= 0) return;
    if (this.leadIn > 0) {
      this.leadIn -= dt;
      if (this.leadIn > 0) return;
      dt = -this.leadIn;
      this.leadIn = 0;
    }
    const { mode, tempo, loop } = this.opts;
    const end = loop ? loop.to : this.song.duration;
    const target = this.t + dt * tempo;

    const step = this.steps[this.current];
    if (mode === 'wait' && step && step.time < end && step.time <= target) {
      this.t = step.time;
      this.isWaiting = true;
      return;
    }

    if (target >= end) {
      if (loop) this.seek(loop.from);
      else {
        this.t = this.song.duration;
        if (mode === 'flow') this.passStepsBefore(Infinity);
        this.current = this.steps.length;
        this.isPlaying = false;
      }
      return;
    }

    this.t = target;
    if (mode === 'flow') this.passStepsBefore(this.t - LATE_WINDOW * tempo);
  }

  /**
   * Steps the player may strike now, oldest first. In flow mode the windows of fast notes overlap,
   * so a step stays open beside a missed one; wait mode has one at a time.
   * Nothing is open while paused, so keys tried then do not count.
   */
  openSteps(): OpenStep[] {
    if (!this.isPlaying) return [];
    const { mode, tempo, loop } = this.opts;
    const early = mode === 'wait' ? this.waitEarlyWindow(this.current) : EARLY_WINDOW;
    const until = this.t + (early - this.leadIn) * tempo;
    const open: OpenStep[] = [];
    for (let i = this.current; i < this.steps.length; i++) {
      const { time, midi } = this.steps[i]!;
      if (time > until || (loop && time >= loop.to)) break;
      if (this.results[i] === 'hit') continue;
      open.push({ index: i, midi });
      if (mode === 'wait') break;
    }
    return open;
  }

  /** MIDI notes the player is expected to strike first; empty when nothing is due. */
  expected(): readonly number[] {
    return this.openSteps()[0]?.midi ?? [];
  }

  /** Called when an open step (the oldest by default) was played. Releases a wait. */
  reportMatch(index = this.openSteps()[0]?.index): void {
    if (index === undefined || !this.openSteps().some((s) => s.index === index)) return;
    this.results[index] = 'hit';
    while (this.results[this.current] === 'hit') this.current++;
    this.isWaiting = false;
  }

  /** Result of the step a note belongs to, or undefined for notes of hands not practiced. */
  resultOf(note: Note): StepResult | undefined {
    // Last step starting at or before the note; a chord's later notes sit within CHORD_TOLERANCE of it.
    let lo = 0;
    let hi = this.steps.length - 1;
    let i = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.steps[mid]!.time <= note.time) {
        i = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    const step = this.steps[i];
    if (!step || note.time - step.time > CHORD_TOLERANCE || !step.midi.includes(note.midi)) return undefined;
    return this.results[i];
  }

  /** Steps judged since the start or the last seek back. */
  summary(): PracticeSummary {
    let hit = 0;
    let missed = 0;
    for (const r of this.results) {
      if (r === 'hit') hit++;
      else if (r === 'missed') missed++;
    }
    return { hit, missed };
  }

  /**
   * How early (wall-clock seconds) a step may be played in wait mode. Shorter among fast notes, and
   * when a note returns after another one (C D C), so its first strike does not count twice.
   */
  private waitEarlyWindow(index: number): number {
    const step = this.steps[index];
    const previous = this.steps[index - 1];
    if (!step || !previous) return WAIT_EARLY_WINDOW;
    const since = (s: Step) => (step.time - s.time) / this.opts.tempo;
    let window = Math.min(WAIT_EARLY_WINDOW, since(previous) * MAX_GAP_SHARE);
    for (let i = index - 2; i >= 0 && since(this.steps[i]!) < WAIT_EARLY_WINDOW + FRESH_STRIKE; i--) {
      if (!this.steps[i]!.midi.some((m) => step.midi.includes(m))) continue;
      window = Math.min(window, since(this.steps[i]!) - FRESH_STRIKE);
      break;
    }
    return Math.max(EARLY_WINDOW, window);
  }

  /** Moves past the steps before `time`; those not played count as missed while listening. */
  private passStepsBefore(time: number): void {
    for (; this.current < this.steps.length; this.current++) {
      if (this.results[this.current] === 'hit') continue;
      if (this.steps[this.current]!.time >= time) return;
      if (this.opts.listening) this.results[this.current] = 'missed';
    }
  }

  private firstStepAtOrAfter(time: number): number {
    const i = this.steps.findIndex((s) => s.time >= time);
    return i === -1 ? this.steps.length : i;
  }

  private normalizeLoop({ from, to }: LoopRange): LoopRange | null {
    const a = Math.max(0, Math.min(from, to));
    const b = Math.min(this.song.duration, Math.max(from, to));
    return b > a ? { from: a, to: b } : null;
  }
}

function sameHands(a: readonly Hand[], b: readonly Hand[]): boolean {
  return a.length === b.length && a.every((h) => b.includes(h));
}
