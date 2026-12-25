import type { ChordResult, Detector } from './detector';
import { levelDb } from './spectrum';

/** The part of a practice session the listener drives. */
export interface PracticeTarget {
  /** Steps that may be played now, oldest first. */
  openSteps(): readonly { index: number; midi: readonly number[] }[];
  reportMatch(index: number): void;
}

export interface PracticeListenerOptions {
  /** Consecutive matching frames needed before a step counts as played. */
  holdFrames?: number;
  /** Level rise (dB) that marks a new strike when a step repeats a still sounding note. */
  onsetDb?: number;
  /** Frames a chord's notes may be confirmed apart: fingers never land at exactly the same time. */
  chordWindowFrames?: number;
  /** Consecutive frames a note must be heard before it is reported as heard, so noise blips don't flicker. */
  heardFrames?: number;
}

/** What has been heard of one open step so far. */
interface StepProgress {
  /** Consecutive matching frames. */
  streak: number;
  /** The step repeats a note that may still ring, so it takes a new strike. */
  needsOnset: boolean;
  /** Lowest level since the new strike was asked for, dB. */
  quietest: number;
  /** Frame number at which each note was last confirmed. */
  confirmedAt: Map<number, number>;
}

/** Feeds microphone frames to a detector and reports played steps to the practice session. */
export class PracticeListener {
  private readonly holdFrames: number;
  private readonly onsetDb: number;
  /** Progress per open step index. */
  private progress = new Map<number, StepProgress>();
  private lastPlayed: readonly number[] = [];
  private candidates: readonly number[] = [];
  private lastHeard: readonly number[] = [];
  private frameNo = 0;
  /** Consecutive frames each candidate note has been heard. */
  private heardStreak = new Map<number, number>();
  private readonly chordWindowFrames: number;
  private readonly heardFrames: number;

  constructor(
    private readonly detector: Detector,
    { holdFrames = 2, onsetDb = 6, chordWindowFrames = 20, heardFrames = 3 }: PracticeListenerOptions = {},
  ) {
    this.holdFrames = holdFrames;
    this.onsetDb = onsetDb;
    this.chordWindowFrames = chordWindowFrames;
    this.heardFrames = heardFrames;
  }

  /** Processes one frame. Returns true when it reported a match. */
  process(frame: Float32Array, sampleRate: number, target: PracticeTarget): boolean {
    const open = target.openSteps();
    this.trackOpenSteps(open);

    // Always feed the detector so stateful detectors keep their history and room estimate.
    const result = this.detector.detect(frame, sampleRate, open.map((s) => s.midi), this.candidates);
    this.frameNo++;
    this.lastHeard = this.stableHeard(result.heard);
    if (open.length === 0) return false;

    const level = levelDb(frame);
    for (const [i, step] of open.entries()) {
      const progress = this.progress.get(step.index)!;
      const match = this.chordMatch(result.chords[i]!, step.midi, progress);
      if (progress.needsOnset) {
        progress.quietest = Math.min(progress.quietest, level);
        if (level - progress.quietest < this.onsetDb) continue;
        progress.needsOnset = false;
      }
      progress.streak = match ? progress.streak + 1 : 0;
      if (progress.streak < this.holdFrames) continue;

      this.lastPlayed = [...step.midi];
      // One strike plays one step: forget it, and anything the others heard of the same notes.
      this.progress.delete(step.index);
      for (const other of open) if (this.repeatsLastPlayed(other.midi)) this.progress.delete(other.index);
      target.reportMatch(step.index);
      return true;
    }
    return false;
  }

  /** Keeps only notes heard in `heardFrames` consecutive frames. */
  private stableHeard(heard: readonly number[]): number[] {
    const next = new Map<number, number>();
    for (const m of heard) next.set(m, (this.heardStreak.get(m) ?? 0) + 1);
    this.heardStreak = next;
    return heard.filter((m) => next.get(m)! >= this.heardFrames);
  }

  /** True when every expected note was confirmed within the chord window, not necessarily in the same frame. */
  private chordMatch(result: ChordResult, chord: readonly number[], { confirmedAt }: StepProgress): boolean {
    if (chord.length === 1) return result.match;
    for (const m of result.present) confirmedAt.set(m, this.frameNo);
    return chord.every((m) => this.frameNo - (confirmedAt.get(m) ?? -Infinity) < this.chordWindowFrames);
  }

  /** Notes the detector has heard steadily, right or wrong. */
  get heard(): readonly number[] {
    return this.lastHeard;
  }

  /** Notes the detector should look for besides the expected ones, e.g. the keys on screen. */
  setCandidates(midi: readonly number[]): void {
    this.candidates = midi;
  }

  /** Notes of the step most recently reported as played. */
  get played(): readonly number[] {
    return this.lastPlayed;
  }

  reset(): void {
    this.progress.clear();
    this.lastPlayed = [];
    this.lastHeard = [];
    this.heardStreak.clear();
    this.detector.reset();
  }

  /** Starts following steps that opened and drops those that closed. */
  private trackOpenSteps(open: readonly { index: number; midi: readonly number[] }[]): void {
    for (const index of this.progress.keys()) if (!open.some((s) => s.index === index)) this.progress.delete(index);
    for (const { index, midi } of open) {
      if (this.progress.has(index)) continue;
      // A note still ringing from the last step would otherwise confirm a repeat of it at once.
      const needsOnset = this.repeatsLastPlayed(midi);
      this.progress.set(index, { streak: 0, needsOnset, quietest: Infinity, confirmedAt: new Map() });
    }
  }

  private repeatsLastPlayed(midi: readonly number[]): boolean {
    return midi.some((m) => this.lastPlayed.includes(m));
  }
}
