/** Whether the notes of one expected chord are sounding right now. */
export interface ChordResult {
  match: boolean;
  /** 0..1 */
  confidence: number;
  /** Notes of the chord that sound in this frame, even if the others don't. */
  present: readonly number[];
}

export interface DetectionResult {
  /** One result per expected chord, in the order given. */
  chords: readonly ChordResult[];
  /** Candidate notes that sounded in this frame, whether expected or not. */
  heard: readonly number[];
}

/** Verifies expected chords against an audio frame. Implementations are swappable for comparison. */
export interface Detector {
  /** Call once per frame. Each chord (one or more MIDI notes) is judged on its own. */
  detect(
    frame: Float32Array,
    sampleRate: number,
    chords: readonly (readonly number[])[],
    candidates?: readonly number[],
  ): DetectionResult;
  reset(): void;
}
