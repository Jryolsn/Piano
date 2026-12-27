import { describe, expect, it } from 'vitest';
import { midiToFrequency } from './pitch';
import { FftVerifier } from './verifier';

const SR = 48000;
const N = 8192;

/** Synthetic piano-like tone: decaying harmonics plus a little noise. */
function tone(midis: number[], { skipFundamental = false } = {}): Float32Array {
  let seed = 1;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 1e-3;
  return Float32Array.from({ length: N }, (_, i) => {
    let v = noise();
    for (const m of midis) {
      for (let h = skipFundamental ? 2 : 1; h <= 6; h++) {
        v += (0.2 / h) * Math.sin((2 * Math.PI * midiToFrequency(m) * h * i) / SR);
      }
    }
    return v;
  });
}

/** Runs one frame with a single expected chord. */
function detectOnce(v: FftVerifier, frame: Float32Array, expected: number[], candidates: number[] = []) {
  const { chords, heard } = v.detect(frame, SR, [expected], candidates);
  return { ...chords[0]!, heard };
}

/** Plays a sound after silence, for as many frames as it takes to tell that its pitch is steady. */
function detect(v: FftVerifier, frame: Float32Array, expected: number[], candidates: number[] = []) {
  detectOnce(v, new Float32Array(N), expected, candidates);
  for (let i = 0; i < v.options.steadyFrames; i++) detectOnce(v, frame, expected, candidates);
  return detectOnce(v, frame, expected, candidates);
}

describe('FftVerifier', () => {
  it('matches a single expected note', () => {
    expect(detect(new FftVerifier(), tone([60]), [60]).match).toBe(true);
  });

  it('rejects neighbouring notes', () => {
    expect(detect(new FftVerifier(), tone([60]), [61]).match).toBe(false);
    expect(detect(new FftVerifier(), tone([60]), [62]).match).toBe(false);
  });

  it('rejects the octave below, whose odd harmonics are missing', () => {
    expect(detect(new FftVerifier(), tone([60]), [48]).match).toBe(false);
  });

  it('matches a chord only when every note sounds', () => {
    expect(detect(new FftVerifier(), tone([60, 64, 67]), [60, 64, 67]).match).toBe(true);
    expect(detect(new FftVerifier(), tone([60, 64]), [60, 64, 67]).match).toBe(false);
  });

  it('matches a low note without its fundamental', () => {
    expect(detect(new FftVerifier(), tone([33], { skipFundamental: true }), [33]).match).toBe(true);
  });

  it('rejects a note that is still ringing from before', () => {
    const verifier = new FftVerifier();
    for (let i = 0; i < 10; i++) expect(detectOnce(verifier, tone([60]), [60]).match).toBe(false);
  });

  it.each([
    ['accepts a note that holds its pitch', 0, true],
    ['rejects a voice that glides through a note', 4, false],
  ])('%s', (_name, semitonesPerSecond, matched) => {
    const verifier = new FftVerifier();
    detectOnce(verifier, new Float32Array(N), [60]);
    // Reaches middle C after 0.25 s.
    let phase = 0;
    const sound = Float32Array.from({ length: SR / 2 }, (_, i) => {
      phase += (2 * Math.PI * midiToFrequency(60 + semitonesPerSecond * (i / SR - 0.25))) / SR;
      return [1, 2, 3, 4, 5, 6].reduce((sum, h) => sum + (0.2 / h) * Math.sin(h * phase), 0);
    });
    let match = false;
    for (let end = N; end <= sound.length; end += SR / 60) {
      match ||= detectOnce(verifier, sound.subarray(end - N, end), [60]).match;
    }
    expect(match).toBe(matched);
  });

  it('rejects the octave above when only the lower note sounds', () => {
    expect(detect(new FftVerifier(), tone([48]), [60]).match).toBe(false);
  });

  it('rejects a faint note once it has learned the room is quiet', () => {
    const verifier = new FftVerifier();
    for (let i = 0; i < 120; i++) detectOnce(verifier, tone([60]).map((x) => x * 1e-5), []);
    const faint = tone([60]).map((x) => x * 1e-3);
    expect(detect(verifier, faint, [60]).match).toBe(false);
    expect(detect(verifier, tone([60]), [60]).match).toBe(true);
  });

  it('rejects silence', () => {
    expect(detect(new FftVerifier(), new Float32Array(N), [60]).match).toBe(false);
  });
});

describe('FftVerifier heard notes', () => {
  const heard = (midis: number[], expected: number[] = []) =>
    detect(new FftVerifier(), tone(midis), expected, [58, 59, 60, 61, 62, 64, 67, 72]).heard;

  it('names an unexpected note that was played', () => {
    expect(heard([62], [60])).toContain(62);
  });

  it('includes expected notes that sound', () => {
    expect(heard([60], [60])).toContain(60);
  });

  it('does not report the neighbours of a played note', () => {
    expect(heard([60])).not.toContain(61);
    expect(heard([60])).not.toContain(59);
  });

  it('reports nothing for silence', () => {
    expect(heard([])).toEqual([]);
  });
});

describe('FftVerifier in a quiet room', () => {
  const ALL = Array.from({ length: 88 }, (_, i) => 21 + i);
  /** Deterministic broadband noise at a given amplitude, plus low rumble. */
  function room(amp: number): Float32Array {
    let seed = 7;
    return Float32Array.from({ length: N }, (_, i) => {
      seed = (seed * 16807) % 2147483647;
      return amp * ((seed / 2147483647 - 0.5) + 2 * Math.sin((2 * Math.PI * 60 * i) / SR));
    });
  }

  it('hears no notes in room noise, even without a learned ambient level', () => {
    const v = new FftVerifier();
    for (let i = 0; i < 20; i++) {
      const r = detectOnce(v, room(2e-4), [60, 64], ALL);
      expect(r.heard).toEqual([]);
      expect(r.match).toBe(false);
    }
  });

  it('hears a note played over room noise', () => {
    const noise = room(2e-4);
    const mix = tone([60]).map((x, i) => x + noise[i]!);
    expect(detect(new FftVerifier(), mix, [60], ALL).match).toBe(true);
  });
});

describe('FftVerifier chords', () => {
  const chord = [48, 60, 64, 67];

  it('confirms every note of a four-note chord', () => {
    const r = detect(new FftVerifier(), tone(chord), chord);
    expect(r.match).toBe(true);
    expect(r.present).toEqual(chord);
  });

  it('confirms a chord with an octave pair', () => {
    expect(detect(new FftVerifier(), tone([48, 60, 67, 72]), [48, 60, 67, 72]).match).toBe(true);
  });

  it('confirms a chord when one note is played softly', () => {
    const loud = tone(chord.slice(0, 3));
    const quiet = tone([67]);
    const soft = loud.map((x, i) => x + 0.12 * quiet[i]!);
    expect(detect(new FftVerifier(), soft, chord).match).toBe(true);
  });

  it('reports which notes of an incomplete chord sound', () => {
    const r = detect(new FftVerifier(), tone([60, 64, 67]), chord);
    expect(r.match).toBe(false);
    expect(r.present).toEqual([60, 64, 67]);
  });

  it('judges several chords on their own from the same frame', () => {
    const verifier = new FftVerifier();
    const steps = [[60], [72], [60, 64]];
    verifier.detect(new Float32Array(N), SR, steps);
    for (let i = 0; i < verifier.options.steadyFrames; i++) verifier.detect(tone([60]), SR, steps);
    const { chords } = verifier.detect(tone([60]), SR, steps);
    expect(chords.map((c) => c.match)).toEqual([true, false, false]);
    expect(chords[2]!.present).toEqual([60]);
  });
});
