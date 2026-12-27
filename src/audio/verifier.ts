import type { ChordResult, DetectionResult, Detector } from './detector';
import { spectrumDb } from './fft';
import { midiToFrequency } from './pitch';

export interface VerifierOptions {
  /** Harmonic must rise this many dB above the spectrum median to count. */
  prominenceDb: number;
  /** A note's strongest harmonic must lie within this many dB of the frame's strongest peak. */
  relativeDb: number;
  /** Extra `relativeDb` allowed per further note in a chord, since fingers press unevenly. */
  chordRelativeDb: number;
  /** Frames whose strongest peak is below this level (spectrum dB) are treated as silence. */
  noiseGateDb: number;
  /**
   * Adaptive gate: frames must also peak this far above the room's ambient level. Ambient is the
   * quietest stretch heard so far (lowest 10th percentile of `ambientFrames` consecutive frame
   * peaks), so continuous playing doesn't raise it.
   */
  ambientMarginDb: number;
  /**
   * The ambient gate never rises above this level, so background noise, or playing from the very
   * first second, can't shut out the piano. Set from the recordings in `test/fixtures/mic`.
   */
  maxGateDb: number;
  /** Length of the stretch the ambient estimate looks at (about 2 s at 60 calls per second). */
  ambientFrames: number;
  /** A note must have risen this much over the recent history, so ringing notes don't count as new. */
  riseDb: number;
  /** Number of previous calls kept for the rise check. */
  historyFrames: number;
  harmonics: number;
  /** How far a partial may lie from its harmonic, in cents. */
  toleranceCents: number;
  /** Extra distance allowed for the error in measuring a partial's frequency, in spectrum bins. */
  toleranceBins: number;
  maxHz: number;
  /** Above this fundamental the phone mic reliably picks up h1, so it is required. */
  fundamentalRequiredHz: number;
  /** Partials a bass note needs: rumble and handling noise rarely line up on several. */
  lowNotePartials: number;
  /** Reject when even harmonics are this much stronger than odd ones: the octave above is sounding. */
  oddEvenDb: number;
  /** Reject when the octave below's odd partials are within this many dB of the note. */
  subOctaveDb: number;
  /** A partial must exceed the spectrum on either side of it by this much; thuds and rumble don't. */
  contrastDb: number;
  /**
   * A struck string holds its pitch while a voice glides. Partials may move this many cents (more
   * below middle C, where bins are wide) between a frame and the `steadyFrames` before it.
   */
  steadyCents: number;
  steadyFrames: number;
  /** This many of a note's `steadyOf` strongest partials must hold their pitch. */
  steadyPartials: number;
  steadyOf: number;
}

export const DEFAULT_VERIFIER_OPTIONS: VerifierOptions = {
  prominenceDb: 20,
  relativeDb: 20,
  chordRelativeDb: 3,
  noiseGateDb: -50,
  ambientMarginDb: 50,
  maxGateDb: -26,
  ambientFrames: 120,
  riseDb: 6,
  historyFrames: 30,
  harmonics: 6,
  toleranceCents: 30,
  toleranceBins: 0.25,
  maxHz: 5000,
  fundamentalRequiredHz: 100,
  lowNotePartials: 3,
  oddEvenDb: 15,
  subOctaveDb: 25,
  contrastDb: 10,
  steadyCents: 5,
  steadyFrames: 4,
  steadyPartials: 2,
  steadyOf: 4,
};

/** Per-frame values shared by all note checks. */
interface FrameContext {
  db: Float32Array;
  past: Float32Array[];
  binHz: number;
  threshold: number;
  /** Strongest peak in the frame, dB. */
  max: number;
}

/** Semitone distances from a note to its 2nd to 7th harmonic. */
const HARMONIC_INTERVALS = [12, 19, 24, 28, 31, 34];

const MIDDLE_C_HZ = midiToFrequency(60);

interface NoteLevel {
  score: number;
  /** Strongest harmonic level, dB. */
  level: number;
}

/**
 * Checks whether the expected notes sound by looking for energy at each note's harmonics,
 * instead of transcribing freely. A note counts as present when at least two harmonics are, one of
 * them odd (rules out mistaking the octave below for it). Above `fundamentalRequiredHz` the
 * fundamental itself must be present, since in chords another note's overtones can otherwise fake
 * a note (C4's third harmonic is G5, G4's second). A note is also rejected when the octave below
 * is sounding and not expected, since all its partials are harmonics of that lower note, or when its
 * pitch moves, as in speech.
 *
 * Stateful: call `detect` at a steady rate; each note must have risen by `riseDb` over the last
 * `historyFrames` calls and held its pitch over the last `steadyFrames`.
 */
export class FftVerifier implements Detector {
  readonly options: VerifierOptions;
  private history: Float32Array[] = [];
  private peaks: number[] = [];
  private ambient = Infinity;

  constructor(options: Partial<VerifierOptions> = {}) {
    this.options = { ...DEFAULT_VERIFIER_OPTIONS, ...options };
  }

  detect(
    frame: Float32Array,
    sampleRate: number,
    chords: readonly (readonly number[])[],
    candidates: readonly number[] = [],
  ): DetectionResult {
    const db = spectrumDb(frame);
    const past = this.history;
    this.history = [...past.slice(1 - this.options.historyFrames), db];
    const binHz = sampleRate / frame.length;
    const { floor, max } = stats(db, binHz, this.options.maxHz);
    this.trackAmbient(max);

    if (max < this.gate()) return { chords: chords.map(() => ({ match: false, confidence: 0, present: [] })), heard: [] };
    const ctx: FrameContext = { db, past, binHz, threshold: floor + this.options.prominenceDb, max };
    return { chords: chords.map((c) => this.checkChord(ctx, c)), heard: this.heardNotes(ctx, candidates, chords.flat()) };
  }

  /** Clears note history. The ambient estimate is kept, since the room doesn't change between steps. */
  reset(): void {
    this.history = [];
  }

  private trackAmbient(peak: number): void {
    this.peaks.push(peak);
    if (this.peaks.length < this.options.ambientFrames) return;
    const sorted = [...this.peaks].sort((a, b) => a - b);
    this.ambient = Math.min(this.ambient, sorted[Math.floor(sorted.length * 0.1)]!);
    this.peaks = [];
  }

  private gate(): number {
    // Until the room has been measured, assume it is noisy (ambient is Infinity, so `maxGateDb` applies).
    const { noiseGateDb, ambientMarginDb, maxGateDb } = this.options;
    return Math.max(noiseGateDb, Math.min(maxGateDb, this.ambient + ambientMarginDb));
  }

  private checkChord(ctx: FrameContext, chord: readonly number[]): ChordResult {
    let confidence = chord.length === 0 ? 0 : 1;
    const present: number[] = [];
    for (const midi of chord) {
      const score = this.scoreNote(ctx, midi, chord);
      confidence = Math.min(confidence, score);
      if (score >= 0.5) present.push(midi);
    }
    return { match: confidence >= 0.5, confidence, present };
  }

  /** Confidence (0..1) that `midi` was just struck; at least 0.5 counts as heard. */
  private scoreNote(ctx: FrameContext, midi: number, expectedMidi: readonly number[]): number {
    const { db, past, binHz, threshold, max } = ctx;
    const { relativeDb, chordRelativeDb } = this.options;
    const loudEnough = max - relativeDb - Math.min(Math.max(expectedMidi.length - 1, 0), 3) * chordRelativeDb;
    const now = this.noteLevel(db, binHz, threshold, midi, expectedMidi.includes(midi + 12));
    let score = now.score;
    if (now.level < loudEnough) score = Math.min(score, 0.4);
    // Cheap checks first: the history comparison costs one pass per past frame.
    if (score < 0.5) return score;
    const minPast = Math.min(...past.map((p) => this.pastLevel(p, binHz, midi)));
    if (past.length > 0 && now.level - minPast < this.options.riseDb) score = Math.min(score, 0.4);
    if (!expectedMidi.includes(midi - 12) && this.subOctaveSounds(db, binHz, threshold, midi, now.level)) {
      score = Math.min(score, 0.4);
    }
    if (score >= 0.5 && !this.holdsPitch(ctx, midi)) score = 0.4;
    return score;
  }

  /**
   * Candidates that were just struck. Nobody asked for the unexpected ones, so those are dropped when
   * other notes explain them: as an overtone of a sounding note, or as the common bass of a chord.
   */
  private heardNotes(ctx: FrameContext, candidates: readonly number[], expectedMidi: readonly number[]): number[] {
    const struck = candidates.filter((m) => this.scoreNote(ctx, m, expectedMidi) >= 0.5);
    const sounds = (m: number) => this.noteLevel(ctx.db, ctx.binHz, ctx.threshold, m, true).score >= 0.5;
    return struck.filter(
      (m) =>
        expectedMidi.includes(m) ||
        (!HARMONIC_INTERVALS.some((i) => sounds(m - i)) &&
          HARMONIC_INTERVALS.filter((i) => struck.includes(m + i)).length < 2),
    );
  }

  private noteLevel(db: Float32Array, binHz: number, threshold: number, midi: number, octaveExpected: boolean): NoteLevel {
    const { harmonics, maxHz, fundamentalRequiredHz } = this.options;
    const f0 = midiToFrequency(midi);
    let present = 0;
    let checked = 0;
    let odd = false;
    let fundamental = false;
    let level = -Infinity;
    let oddLevel = -Infinity;
    let evenLevel = -Infinity;
    for (let h = 1; h <= harmonics && h * f0 < maxHz; h++) {
      checked++;
      const peak = this.peakNear(db, binHz, h * f0);
      level = Math.max(level, peak);
      if (h % 2 === 1) oddLevel = Math.max(oddLevel, peak);
      else evenLevel = Math.max(evenLevel, peak);
      if (peak >= threshold) {
        present++;
        if (h % 2 === 1) odd = true;
        if (h === 1) fundamental = true;
      }
    }
    // Very high notes have only one or two harmonics in range, so a lone fundamental suffices.
    const needed = checked <= 2 ? 1 : f0 < this.options.fundamentalRequiredHz ? this.options.lowNotePartials : 2;
    // An expected note an octave up legitimately boosts the even partials.
    const octaveAbove = !octaveExpected && evenLevel - oddLevel > this.options.oddEvenDb;
    const ok =
      present >= needed && odd && !octaveAbove && (fundamental || f0 < fundamentalRequiredHz);
    const fraction = present / Math.max(checked, 1);
    return { score: ok ? 0.5 + 0.5 * fraction : 0.4 * fraction, level };
  }

  /** True when both odd partials of the octave below (f0/2 and 3f0/2) are about as strong as this note. */
  private subOctaveSounds(db: Float32Array, binHz: number, threshold: number, midi: number, level: number): boolean {
    const f0 = midiToFrequency(midi);
    const half = this.peakNear(db, binHz, f0 / 2);
    const threeHalves = this.peakNear(db, binHz, (3 * f0) / 2);
    return Math.min(half, threeHalves) >= Math.max(threshold, level - this.options.subOctaveDb);
  }

  /** True when enough of the note's strongest partials have kept their frequency over the last frames. */
  private holdsPitch({ db, past, binHz, threshold }: FrameContext, midi: number): boolean {
    const { harmonics, maxHz, steadyCents, steadyFrames, steadyPartials, steadyOf } = this.options;
    if (past.length < steadyFrames) return false;
    const recent = past.slice(-steadyFrames);
    const f0 = midiToFrequency(midi);
    const partials: { hz: number; level: number }[] = [];
    for (let h = 1; h <= harmonics && h * f0 < maxHz; h++) {
      const level = this.peakNear(db, binHz, h * f0);
      if (level >= threshold) partials.push({ hz: h * f0, level });
    }
    const strongest = partials.sort((a, b) => b.level - a.level).slice(0, steadyOf);
    const steady = strongest.filter(({ hz }) => {
      const now = this.strongestNear(db, binHz, hz).hz;
      const limit = steadyCents * Math.max(1, MIDDLE_C_HZ / hz);
      return recent.every((p) => Math.abs(1200 * Math.log2(this.strongestNear(p, binHz, hz).hz / now)) <= limit);
    });
    return strongest.length > 0 && steady.length >= Math.min(steadyPartials, strongest.length);
  }

  private window(db: Float32Array, binHz: number, hz: number): [number, number] {
    const ratio = 2 ** (this.options.toleranceCents / 1200);
    const lo = Math.max(1, Math.floor(hz / ratio / binHz));
    return [lo, Math.min(db.length - 2, Math.max(lo + 1, Math.ceil((hz * ratio) / binHz)))];
  }

  /** Strongest level at the note's harmonics, peak or not, so a ringing note never looks silent. */
  private pastLevel(db: Float32Array, binHz: number, midi: number): number {
    const { harmonics, maxHz } = this.options;
    const f0 = midiToFrequency(midi);
    let level = -Infinity;
    for (let h = 1; h <= harmonics && h * f0 < maxHz; h++) {
      const [lo, hi] = this.window(db, binHz, h * f0);
      for (let i = lo; i <= hi; i++) level = Math.max(level, db[i]!);
    }
    return level;
  }

  /** The strongest bin near `hz`, and the frequency at the top of a parabola through it and its neighbours. */
  private strongestNear(db: Float32Array, binHz: number, hz: number): { at: number; hz: number } {
    const [lo, hi] = this.window(db, binHz, hz);
    let at = lo;
    for (let i = lo; i <= hi; i++) if (db[i]! > db[at]!) at = i;
    const [before, peak, after] = [db[at - 1]!, db[at]!, db[at + 1]!];
    const curve = before - 2 * peak + after;
    return { at, hz: (at + (curve === 0 ? 0 : (0.5 * (before - after)) / curve)) * binHz };
  }

  /** Level of the partial at `hz`, or -Infinity when there is no distinct peak at that frequency. */
  private peakNear(db: Float32Array, binHz: number, hz: number): number {
    const { at, hz: peakHz } = this.strongestNear(db, binHz, hz);
    const peak = db[at]!;
    if (peak < db[at - 1]! || peak < db[at + 1]!) return -Infinity;

    // The interpolated frequency tells bass semitones apart, which are only a bin or so wide.
    const tolerance = hz * (2 ** (this.options.toleranceCents / 1200) - 1) + this.options.toleranceBins * binHz;
    if (Math.abs(peakHz - hz) > tolerance) return -Infinity;

    // A steady tone is at most two bins wide on each side.
    const apart = Math.max(3, Math.round((hz * (2 ** (1 / 12) - 1)) / binHz));
    const beside = Math.max(db[at - apart] ?? -Infinity, db[at + apart] ?? -Infinity);
    return peak - beside >= this.options.contrastDb ? peak : -Infinity;
  }
}

function stats(db: Float32Array, binHz: number, maxHz: number): { floor: number; max: number } {
  const lo = Math.ceil(25 / binHz);
  const hi = Math.min(db.length, Math.floor(maxHz / binHz));
  const band = Float32Array.from(db.subarray(lo, hi)).sort();
  return { floor: band[band.length >> 1] ?? -Infinity, max: band[band.length - 1] ?? -Infinity };
}
