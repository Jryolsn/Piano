import { describe, expect, it } from 'vitest';
import { EVENTS, listen, load, withNoise } from './recordings';

const SCALE = EVENTS['05-scale']!;
const BLACK_KEYS = [61, 63, 66, 68, 70];

describe('detection in a noisy room', { timeout: 30_000 }, () => {
  it.each([
    ['rumble', -60],
    ['rumble', -40],
    ['hiss', -45],
  ] as const)('recognises a scale over %s at %d dBFS', (kind, db) => {
    expect(listen(withNoise(load('05-scale'), kind, db), SCALE).played).toBe(SCALE.length);
  });

  it('hears no notes in a room where nobody plays', () => {
    const middle = Array.from({ length: 61 }, (_, i) => 36 + i);
    expect(listen(load('01-silence'), [], middle).heard).toEqual([]);
  });

  it('does not take white keys for black ones', () => {
    expect(listen(load('05-scale'), SCALE, BLACK_KEYS).heard).toEqual([]);
  });
});
