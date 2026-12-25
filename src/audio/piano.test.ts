import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nearestSample, Piano, SAMPLED_NOTES, sampleName } from './piano';

describe('piano samples', () => {
  it('covers A0 to C8 in minor thirds', () => {
    expect(SAMPLED_NOTES[0]).toBe(21);
    expect(SAMPLED_NOTES.at(-1)).toBe(108);
    expect(SAMPLED_NOTES.map(sampleName).slice(0, 5)).toEqual(['A0', 'C1', 'Ds1', 'Fs1', 'A1']);
    expect(sampleName(60)).toBe('C4');
  });

  it('pitch-shifts the closest sample at most a semitone and a half', () => {
    expect(nearestSample(60)).toEqual({ sample: 60, rate: 1 });
    expect(nearestSample(61)).toEqual({ sample: 60, rate: 2 ** (1 / 12) });
    expect(nearestSample(62)).toEqual({ sample: 63, rate: 2 ** (-1 / 12) });
    for (let m = 21; m <= 108; m++) {
      const { sample } = nearestSample(m);
      expect(SAMPLED_NOTES).toContain(sample);
      expect(Math.abs(m - sample)).toBeLessThanOrEqual(1.5);
    }
  });
});

describe('Piano.load', () => {
  const fetched = vi.fn<(url: string) => Promise<{ ok: boolean; status: number; arrayBuffer: () => Promise<ArrayBuffer> }>>(
    async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(0) }),
  );

  beforeEach(() => {
    vi.stubGlobal(
      'AudioContext',
      class {
        decodeAudioData = async () => ({});
      },
    );
    vi.stubGlobal('fetch', fetched);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    fetched.mockClear();
  });

  it('fetches each sample once, also when called again', async () => {
    const piano = new Piano();
    expect(piano.loaded).toBe(false);
    await Promise.all([piano.load('/'), piano.load('/')]);
    await piano.load('/');
    expect(piano.loaded).toBe(true);
    expect(fetched).toHaveBeenCalledTimes(SAMPLED_NOTES.length);
  });

  it('fetches only the missing sample after a failure', async () => {
    fetched.mockImplementationOnce(async () => ({ ok: false, status: 503, arrayBuffer: async () => new ArrayBuffer(0) }));
    const piano = new Piano();
    await expect(piano.load('/')).rejects.toThrow('Sample A0: HTTP 503');
    expect(piano.loaded).toBe(false);
    fetched.mockClear();
    await piano.load('/');
    expect(fetched.mock.calls).toEqual([['/A0.mp3']]);
    expect(piano.loaded).toBe(true);
  });
});
