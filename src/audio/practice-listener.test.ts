import { describe, expect, it } from 'vitest';
import type { DetectionResult, Detector } from './detector';
import { PracticeListener, type PracticeTarget } from './practice-listener';

/** Detector that matches positive frames. */
const fakeDetector: Detector = {
  detect: (frame, _sr, chords): DetectionResult => {
    const match = frame[0]! > 0;
    return { chords: chords.map((c) => ({ match, confidence: match ? 1 : 0, present: match ? c : [] })), heard: [] };
  },
  reset: () => {},
};

/** Frame with a constant level; `hit` makes the fake detector match. */
const frame = (hit: boolean, level = 0.1) => new Float32Array(64).fill(hit ? level : -level);

function target(steps: number[][]): PracticeTarget & { reported: number } {
  return {
    reported: 0,
    openSteps() {
      const midi = steps[this.reported];
      return midi ? [{ index: this.reported, midi }] : [];
    },
    reportMatch() {
      this.reported++;
    },
  };
}

describe('PracticeListener', () => {
  it('reports after the required number of matching frames', () => {
    const t = target([[60]]);
    const l = new PracticeListener(fakeDetector, { holdFrames: 2 });
    expect(l.process(frame(true), 48000, t)).toBe(false);
    expect(l.process(frame(true), 48000, t)).toBe(true);
    expect(t.reported).toBe(1);
  });

  it('restarts the count after a miss', () => {
    const t = target([[60]]);
    const l = new PracticeListener(fakeDetector, { holdFrames: 2 });
    l.process(frame(true), 48000, t);
    l.process(frame(false), 48000, t);
    l.process(frame(true), 48000, t);
    expect(t.reported).toBe(0);
  });

  it('does nothing when no notes are expected', () => {
    const t = target([]);
    const l = new PracticeListener(fakeDetector, { holdFrames: 1 });
    expect(l.process(frame(true), 48000, t)).toBe(false);
  });

  it('needs a new strike when the next step repeats a note', () => {
    const t = target([[60], [60, 64], [67]]);
    const l = new PracticeListener(fakeDetector, { holdFrames: 1, onsetDb: 6 });
    l.process(frame(true, 0.1), 48000, t);
    expect(t.reported).toBe(1);

    // Still ringing at the same or lower level: not a new strike.
    l.process(frame(true, 0.1), 48000, t);
    l.process(frame(true, 0.05), 48000, t);
    expect(t.reported).toBe(1);

    // Louder again: struck anew.
    l.process(frame(true, 0.2), 48000, t);
    expect(t.reported).toBe(2);

    // No shared note: no onset needed.
    l.process(frame(true, 0.01), 48000, t);
    expect(t.reported).toBe(3);
  });
});

describe('PracticeListener heard notes', () => {
  it('reports what the detector heard, also when nothing is expected', () => {
    const detector: Detector = {
      detect: (_f, _sr, _c, candidates) => ({ chords: [], heard: candidates?.slice(0, 1) ?? [] }),
      reset: () => {},
    };
    const l = new PracticeListener(detector);
    l.setCandidates([62, 64]);
    for (let i = 0; i < 3; i++) l.process(frame(true), 48000, target([]));
    expect(l.heard).toEqual([62]);
    l.reset();
    expect(l.heard).toEqual([]);
  });

  it('ignores a note heard for only a moment', () => {
    const blip: Detector = {
      detect: (f) => ({ chords: [], heard: f[0]! > 0 ? [30] : [] }),
      reset: () => {},
    };
    const l = new PracticeListener(blip);
    l.process(frame(true), 48000, target([]));
    l.process(frame(true), 48000, target([]));
    l.process(frame(false), 48000, target([]));
    l.process(frame(true), 48000, target([]));
    expect(l.heard).toEqual([]);
  });
});

/** Detector that confirms the given notes, frame by frame. */
function scripted(frames: number[][]): Detector {
  let i = 0;
  return {
    detect: (_f, _sr, chords) => {
      const sounding = frames[i++] ?? [];
      const check = (chord: readonly number[]) => ({
        match: chord.every((m) => sounding.includes(m)),
        confidence: 0,
        present: chord.filter((m) => sounding.includes(m)),
      });
      return { chords: chords.map(check), heard: [] };
    },
    reset: () => {},
  };
}

describe('PracticeListener chords', () => {
  it('accepts a chord whose notes land a few frames apart', () => {
    const t = target([[48, 60, 64, 67]]);
    const l = new PracticeListener(scripted([[48], [48, 60], [60, 64], [64, 67], [67], [67]]), { holdFrames: 2 });
    for (let i = 0; i < 6; i++) l.process(frame(true), 48000, t);
    expect(t.reported).toBe(1);
  });

  it('rejects a chord with a note missing', () => {
    const t = target([[48, 60, 64, 67]]);
    const l = new PracticeListener(scripted(Array.from({ length: 10 }, () => [48, 60, 64])), { holdFrames: 2 });
    for (let i = 0; i < 10; i++) l.process(frame(true), 48000, t);
    expect(t.reported).toBe(0);
  });

  it('forgets a note confirmed long ago', () => {
    const t = target([[60, 64]]);
    const l = new PracticeListener(scripted([[60], ...Array.from({ length: 40 }, () => []), [64], [64]]), {
      holdFrames: 2,
      chordWindowFrames: 20,
    });
    for (let i = 0; i < 43; i++) l.process(frame(true), 48000, t);
    expect(t.reported).toBe(0);
  });
});

describe('PracticeListener with several open steps', () => {
  /** Keeps every step open until it is played. */
  function openTarget(steps: number[][]): PracticeTarget & { played: number[] } {
    const played: number[] = [];
    return {
      played,
      openSteps: () => steps.flatMap((midi, index) => (played.includes(index) ? [] : [{ index, midi }])),
      reportMatch: (index) => void played.push(index),
    };
  }

  it('reports the step that was played, also when an older one was skipped', () => {
    const t = openTarget([[60], [62]]);
    const l = new PracticeListener(scripted([[62], [62]]), { holdFrames: 2 });
    for (let i = 0; i < 2; i++) l.process(frame(true), 48000, t);
    expect(t.played).toEqual([1]);
    expect(l.played).toEqual([62]);
  });

  it('plays only the oldest of two equal steps with one strike', () => {
    const t = openTarget([[60], [60]]);
    const l = new PracticeListener(scripted(Array.from({ length: 6 }, () => [60])), { holdFrames: 2, onsetDb: 6 });
    for (let i = 0; i < 4; i++) l.process(frame(true, 0.1), 48000, t);
    expect(t.played).toEqual([0]);
    for (let i = 0; i < 2; i++) l.process(frame(true, 0.3), 48000, t);
    expect(t.played).toEqual([0, 1]);
  });
});
