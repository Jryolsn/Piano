import { describe, expect, it } from 'vitest';
import { EVENTS, listen, load, withNoise } from './recordings';

const SCALE = EVENTS['05-scale']!;
const BLACK_KEYS = [61, 63, 66, 68, 70];
/** C2 to C7, as many keys as the practice screen may show. */
const KEYBOARD = Array.from({ length: 61 }, (_, i) => 36 + i);

describe('detection in a noisy room', { timeout: 30_000 }, () => {
  it.each([
    ['rumble', -60],
    ['rumble', -40],
    ['hiss', -45],
  ] as const)('recognises a scale over %s at %d dBFS', (kind, db) => {
    expect(listen(withNoise(load('05-scale'), kind, db), SCALE).played).toBe(SCALE.length);
  });

  it('hears no notes in a room where nobody plays', () => {
    expect(listen(load('01-silence'), [], KEYBOARD).heard).toEqual([]);
  });

  it.each([
    ['rumble', -15],
    ['rumble', -30],
    ['hiss', -20],
  ] as const)('hears no notes in %s at %d dBFS', (kind, db) => {
    expect(listen(withNoise(load('01-silence'), kind, db), [], KEYBOARD).heard).toEqual([]);
  });

  it.each(['02-middle-c', '05-scale', '06-chord', '07-two-hands', '08-repeated', '09-pedal'])(
    'hears only the keys that were played in %s',
    (take) => {
      const steps = EVENTS[take]!;
      const played = steps.flat();
      expect(listen(load(take), steps, KEYBOARD).heard.filter((m) => !played.includes(m))).toEqual([]);
    },
  );

  it('names every key of a scale that nobody asked for', () => {
    expect(listen(load('05-scale'), [], KEYBOARD).heard.sort()).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
  });

  it.each([41, 43, 45, 48])('does not take the thud of a key for bass note %d', (midi) => {
    expect(listen(load('09-pedal'), [[midi]]).played).toBe(0);
  });

  it('does not take white keys for black ones', () => {
    expect(listen(load('05-scale'), SCALE, BLACK_KEYS).heard).toEqual([]);
  });
});
