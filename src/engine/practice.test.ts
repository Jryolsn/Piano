import { describe, expect, it } from 'vitest';
import type { Note, Song } from '../song/model';
import { MAX_TEMPO, MIN_TEMPO, PracticeSession, type PracticeOptions } from './practice';
import { buildSteps } from './steps';

const note = (midi: number, time: number, hand: Note['hand'] = 'right'): Note => ({ midi, time, duration: 0.5, hand });

const song: Song = {
  title: 'test',
  notes: [note(60, 1), note(48, 1, 'left'), note(64, 2), note(67, 3), note(43, 3.01, 'left'), note(72, 5)],
  duration: 6,
};

/** Its first note is due at once. */
const early: Song = { title: 'early', notes: [note(60, 0), note(62, 1)], duration: 2 };

/** Ticks in small steps like a frame loop would. */
function run(s: PracticeSession, seconds: number, frame = 1 / 60): void {
  for (let t = 0; t < seconds - 1e-9; t += frame) s.tick(Math.min(frame, seconds - t));
}

describe('buildSteps', () => {
  it('groups near-simultaneous notes into chords and filters hands', () => {
    expect(buildSteps(song.notes, ['left', 'right']).map((s) => s.midi)).toEqual([[48, 60], [64], [43, 67], [72]]);
    expect(buildSteps(song.notes, ['left'])).toEqual([
      { time: 1, midi: [48] },
      { time: 3.01, midi: [43] },
    ]);
  });
});

describe('PracticeSession flow mode', () => {
  it('advances by dt scaled by tempo and stops at the end', () => {
    const s = new PracticeSession(song, { mode: 'flow', tempo: 0.5 });
    s.play();
    run(s, 2);
    expect(s.time).toBeCloseTo(1);
    run(s, 20);
    expect(s.time).toBe(6);
    expect(s.playing).toBe(false);
  });

  it('does not move while paused', () => {
    const s = new PracticeSession(song, { mode: 'flow' });
    s.tick(1);
    expect(s.time).toBe(0);
  });

  it('clamps tempo', () => {
    const s = new PracticeSession(song, { tempo: 10 });
    expect(s.options.tempo).toBe(MAX_TEMPO);
    s.setOptions({ tempo: 0 });
    expect(s.options.tempo).toBe(MIN_TEMPO);
  });

  it('exposes expected notes around the onset and drops them once late', () => {
    const s = new PracticeSession(song, { mode: 'flow' });
    s.play();
    s.seek(0.7);
    expect(s.expected()).toEqual([]);
    s.seek(0.9);
    expect(s.expected()).toEqual([48, 60]);
    run(s, 0.3);
    expect(s.expected()).toEqual([48, 60]);
    run(s, 0.1);
    expect(s.expected()).toEqual([]);
  });

  it('moves to the next step on a match without stopping', () => {
    const s = new PracticeSession(song, { mode: 'flow' });
    s.seek(1);
    s.play();
    s.reportMatch();
    expect(s.expected()).toEqual([]);
    run(s, 0.9);
    expect(s.expected()).toEqual([64]);
  });
});

describe('PracticeSession wait mode', () => {
  it('holds at a step until it is played', () => {
    const s = new PracticeSession(song);
    s.play();
    run(s, 3);
    expect(s.time).toBe(1);
    expect(s.waiting).toBe(true);
    expect(s.expected()).toEqual([48, 60]);

    s.reportMatch();
    expect(s.waiting).toBe(false);
    run(s, 0.5);
    expect(s.time).toBeCloseTo(1.5);
  });

  it('accepts a step played slightly early and does not stop there', () => {
    const s = new PracticeSession(song);
    s.seek(1.85);
    s.play();
    expect(s.expected()).toEqual([64]);
    s.reportMatch();
    run(s, 0.5);
    expect(s.time).toBeCloseTo(2.35);
    expect(s.waiting).toBe(false);
  });

  it('ignores matches when nothing is due', () => {
    const s = new PracticeSession(song);
    s.play();
    s.reportMatch();
    run(s, 2);
    expect(s.time).toBe(1);
  });

  it('scales the early window with tempo', () => {
    const s = new PracticeSession(song, { tempo: 0.5 });
    s.play();
    s.seek(0.7);
    expect(s.expected()).toEqual([]);
    s.seek(0.8);
    expect(s.expected()).toEqual([48, 60]);
  });

  /** How long before the last of `notes` its step opens, in wall-clock seconds. */
  function opensBefore(notes: Note[], options: Partial<PracticeOptions> = {}): number {
    const s = new PracticeSession({ title: 'early', notes, duration: 10 }, options);
    const { time, midi } = notes.at(-1)!;
    s.play();
    while (s.time < time) {
      if (s.expected().includes(midi) && notes.at(-2)!.time < s.time) break;
      if (s.waiting) s.reportMatch();
      s.tick(0.01);
    }
    return (time - s.time) / s.options.tempo;
  }

  it.each([
    ['a slow note', [note(60, 1), note(62, 2)], 0.5],
    ['a note close to the previous one', [note(60, 1), note(62, 1.6)], 0.4],
    ['a fast note', [note(60, 1), note(62, 1.25)], 0.2],
    ['a repeated note', [note(60, 1), note(60, 2)], 0.5],
    ['a note that returns quickly', [note(60, 1), note(62, 1.25), note(60, 2)], 0.4],
    ['a note that returns slowly', [note(60, 1), note(62, 2), note(60, 3)], 0.5],
  ])('opens %s early enough', (_name, notes, seconds) => {
    expect(opensBefore(notes)).toBeCloseTo(seconds, 1);
  });

  it('measures the gap between notes at the chosen tempo', () => {
    expect(opensBefore([note(60, 1), note(62, 1.5)], { tempo: 0.5 })).toBeCloseTo(0.5, 1);
  });

  it('keeps the shorter early window in flow mode', () => {
    expect(opensBefore([note(60, 1), note(62, 2)], { mode: 'flow' })).toBeCloseTo(0.2, 1);
  });

  it('only waits for the practiced hand', () => {
    const s = new PracticeSession(song, { hands: ['left'] });
    s.play();
    run(s, 2);
    s.reportMatch();
    run(s, 5);
    expect(s.time).toBeCloseTo(3.01);
    expect(s.expected()).toEqual([43]);
  });

  it('releases a hold when switching to flow mode', () => {
    const s = new PracticeSession(song);
    s.play();
    run(s, 2);
    s.setOptions({ mode: 'flow' });
    expect(s.waiting).toBe(false);
    run(s, 0.5);
    expect(s.time).toBeCloseTo(1.5);
  });

  it('keeps an early match when tempo changes', () => {
    const s = new PracticeSession(song);
    s.seek(1.9);
    s.play();
    s.reportMatch();
    s.setOptions({ tempo: 0.8 });
    expect(s.expected()).toEqual([]);
  });
});

describe('PracticeSession seek and loop', () => {
  it('clamps seek and resets the step pointer', () => {
    const s = new PracticeSession(song);
    s.seek(-3);
    expect(s.time).toBe(0);
    s.seek(99);
    expect(s.time).toBe(6);
    s.seek(2.5);
    s.play();
    run(s, 1);
    expect(s.time).toBe(3);
    expect(s.expected()).toEqual([43, 67]);
  });

  it('play at the end restarts from the beginning', () => {
    const s = new PracticeSession(song, { mode: 'flow' });
    s.seek(6);
    s.play();
    expect(s.time).toBe(0);
  });

  it('wraps from loop end back to loop start', () => {
    const s = new PracticeSession(song, { mode: 'flow', loop: { from: 1.5, to: 2.5 } });
    expect(s.time).toBe(1.5);
    s.play();
    run(s, 1.2);
    expect(s.time).toBeGreaterThanOrEqual(1.5);
    expect(s.time).toBeLessThan(1.8);
    expect(s.playing).toBe(true);
  });

  it('waits for steps inside the loop but not for the step at its end', () => {
    const s = new PracticeSession(song, { loop: { from: 1.5, to: 3 } });
    s.play();
    run(s, 1);
    expect(s.time).toBe(2);
    s.reportMatch();
    run(s, 0.95);
    expect(s.expected()).toEqual([]);
    run(s, 0.1);
    expect(s.time).toBeLessThan(1.7);
    run(s, 1);
    expect(s.time).toBe(2);
    expect(s.waiting).toBe(true);
    expect(s.expected()).toEqual([64]);
  });

  it('normalizes the loop range', () => {
    const s = new PracticeSession(song, { loop: { from: 9, to: 4 } });
    expect(s.options.loop).toEqual({ from: 4, to: 6 });
    s.setOptions({ loop: { from: 2, to: 2 } });
    expect(s.options.loop).toBeNull();
  });

  it('jumps into the loop when the position is outside it', () => {
    const s = new PracticeSession(song);
    s.seek(5);
    s.setOptions({ loop: { from: 1, to: 2 } });
    expect(s.time).toBe(1);
  });
});

describe('PracticeSession step results', () => {
  it('marks played steps as hit and passed steps as missed while listening in flow mode', () => {
    const s = new PracticeSession(song, { mode: 'flow' });
    s.play();
    run(s, 1);
    s.reportMatch();
    run(s, 1.5);
    expect(s.resultOf(song.notes[0]!)).toBe('hit');
    expect(s.resultOf(song.notes[1]!)).toBe('hit');
    expect(s.resultOf(song.notes[2]!)).toBe('missed');
    expect(s.resultOf(song.notes[3]!)).toBe('pending');
    expect(s.summary()).toEqual({ hit: 1, missed: 1 });
  });

  it('finds the step of a chord note that starts slightly late', () => {
    const s = new PracticeSession(song, { mode: 'flow' });
    s.play();
    run(s, 3.5);
    expect(s.resultOf(song.notes[4]!)).toBe('missed');
  });

  it('judges nothing when not listening', () => {
    const s = new PracticeSession(song, { mode: 'flow', listening: false });
    s.play();
    run(s, 6);
    expect(s.summary()).toEqual({ hit: 0, missed: 0 });
    expect(s.resultOf(song.notes[0]!)).toBe('pending');
  });

  it('clears results from the seek position onward', () => {
    const s = new PracticeSession(song, { mode: 'flow' });
    s.play();
    run(s, 4);
    s.seek(1.5);
    expect(s.resultOf(song.notes[0]!)).toBe('missed');
    expect(s.resultOf(song.notes[2]!)).toBe('pending');
    expect(s.summary()).toEqual({ hit: 0, missed: 1 });
  });

  it('returns undefined for notes of hands not practiced', () => {
    const s = new PracticeSession(song, { hands: ['right'] });
    expect(s.resultOf(song.notes[1]!)).toBeUndefined();
  });

  it('marks steps played in wait mode as hit', () => {
    const s = new PracticeSession(song);
    s.play();
    run(s, 1);
    s.reportMatch();
    expect(s.resultOf(song.notes[0]!)).toBe('hit');
  });
});

describe('PracticeSession with fast notes', () => {
  /** Twelve different notes `gap` seconds apart; each is played `early` seconds before its time, except `skipped`. */
  function play(gap: number, early: number, skipped: number) {
    const notes = Array.from({ length: 12 }, (_, i): Note => ({ midi: 60 + i, time: 1 + i * gap, duration: gap, hand: 'right' }));
    const s = new PracticeSession({ title: 'fast', notes, duration: 1 + 12 * gap }, { mode: 'flow' });
    const left = notes.filter((_, i) => i !== skipped);
    s.play();
    while (s.playing) {
      s.tick(1 / 60);
      while (left[0] && s.time >= left[0].time - early) {
        const { midi } = left.shift()!;
        const step = s.openSteps().find((o) => o.midi.includes(midi));
        if (step) s.reportMatch(step.index);
      }
    }
    return s;
  }

  it.each([
    [0.6, 0],
    [0.25, 0.05],
    [0.2, 0],
    [0.15, 0.05],
  ])('counts one skipped note as one miss (%d s apart, %d s early)', (gap, early) => {
    const s = play(gap, early, 3);
    expect(s.summary()).toEqual({ hit: 11, missed: 1 });
    expect(s.resultOf(s.song.notes[3]!)).toBe('missed');
  });

  it('judges a short last note when the song ends', () => {
    expect(play(0.15, 0, 11).summary()).toEqual({ hit: 11, missed: 1 });
  });

  it('opens one step at a time in wait mode', () => {
    const notes = [note(60, 0), note(62, 0.1), note(64, 0.2)];
    const s = new PracticeSession({ title: 'fast', notes, duration: 1 });
    s.play();
    expect(s.openSteps()).toEqual([{ index: 0, midi: [60] }]);
    s.reportMatch(1);
    expect(s.openSteps()[0]!.index).toBe(0);
    s.reportMatch(0);
    expect(s.openSteps()).toEqual([{ index: 1, midi: [62] }]);
  });
});

describe('PracticeSession count-in', () => {
  it('stands still during the count-in, whatever the tempo, then moves', () => {
    const s = new PracticeSession(song, { mode: 'flow', tempo: 0.5 });
    s.play(3);
    run(s, 2);
    expect(s.time).toBe(0);
    expect(s.countIn).toBeCloseTo(1);
    run(s, 2);
    expect(s.countIn).toBe(0);
    expect(s.time).toBeCloseTo(0.5);
  });

  it('opens the first step near the end of the count-in', () => {
    const s = new PracticeSession(early, { mode: 'flow' });
    s.play(3);
    run(s, 2.7);
    expect(s.expected()).toEqual([]);
    run(s, 0.2);
    expect(s.expected()).toEqual([60]);
    s.reportMatch();
    run(s, 0.5);
    expect(s.summary()).toEqual({ hit: 1, missed: 0 });
  });

  it('is called off by a pause', () => {
    const s = new PracticeSession(song, { mode: 'flow' });
    s.play(3);
    run(s, 1);
    s.pause();
    run(s, 5);
    expect(s.time).toBe(0);
    expect(s.countIn).toBe(0);
  });

  it('is not started by a seek or a loop restart', () => {
    const s = new PracticeSession(song, { mode: 'flow', loop: { from: 1, to: 2 } });
    s.play();
    run(s, 1.5);
    expect(s.countIn).toBe(0);
    expect(s.time).toBeCloseTo(1.5, 1);
    s.seek(1.2);
    expect(s.countIn).toBe(0);
  });

  it('is skipped in wait mode', () => {
    const s = new PracticeSession(song);
    s.play(3);
    expect(s.countIn).toBe(0);
  });
});

describe('PracticeSession while paused', () => {
  it('ignores notes before the song has started', () => {
    const s = new PracticeSession(early);
    expect(s.expected()).toEqual([]);
    s.reportMatch();
    expect(s.summary()).toEqual({ hit: 0, missed: 0 });
  });

  it('still waits for the same step after a note played during the pause', () => {
    const s = new PracticeSession(song);
    s.play();
    run(s, 2);
    s.pause();
    expect(s.expected()).toEqual([]);
    s.reportMatch();
    s.reportMatch(0);
    s.play();
    run(s, 1);
    expect(s.time).toBe(1);
    expect(s.expected()).toEqual([48, 60]);
    expect(s.summary()).toEqual({ hit: 0, missed: 0 });
  });
});

describe('PracticeSession option changes', () => {
  function playedOne() {
    const s = new PracticeSession(song);
    s.play();
    run(s, 2);
    s.reportMatch();
    run(s, 3);
    return s;
  }

  it('keeps results and the wait when only tempo or loop changes', () => {
    const s = playedOne();
    s.setOptions({ mode: 'wait', tempo: 0.8, hands: ['left', 'right'], loop: null });
    expect(s.summary()).toEqual({ hit: 1, missed: 0 });
    expect(s.waiting).toBe(true);
    s.setOptions({ hands: ['right', 'left'], loop: { from: 1.5, to: 4 } });
    expect(s.summary()).toEqual({ hit: 1, missed: 0 });
    expect(s.waiting).toBe(true);
  });

  it('keeps the final score when the tempo changes afterwards', () => {
    const s = new PracticeSession(song, { mode: 'flow' });
    s.play();
    run(s, 7);
    s.setOptions({ tempo: 0.5, hands: ['left', 'right'] });
    expect(s.summary()).toEqual({ hit: 0, missed: 4 });
  });

  it('clears results when the hand changes', () => {
    const s = playedOne();
    s.setOptions({ hands: ['right'] });
    expect(s.summary()).toEqual({ hit: 0, missed: 0 });
  });
});
