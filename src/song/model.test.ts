import { describe, expect, it } from 'vitest';
import { handsIn, type Hand, type Song } from './model';

const song = (...hands: Hand[]): Song => ({
  title: 'Test',
  notes: hands.map((hand, i) => ({ midi: 60, time: i, duration: 1, hand })),
  duration: hands.length,
});

describe('handsIn', () => {
  it('finds the hands that have notes', () => {
    expect(handsIn(song('right', 'right'))).toEqual(['right']);
    expect(handsIn(song('left'))).toEqual(['left']);
    expect(handsIn(song('right', 'left'))).toEqual(['left', 'right']);
    expect(handsIn(song())).toEqual([]);
  });
});
