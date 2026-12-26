import { describe, expect, it } from 'vitest';
import { beatsFor } from './beats';

const sig = (beats: number, unit: number, at = 0) => ({ at, beats, unit });
const bars = (...args: Parameters<typeof beatsFor>) => beatsFor(...args).filter((b) => b.bar).map((b) => b.time);
const times = (...args: Parameters<typeof beatsFor>) => beatsFor(...args).map((b) => b.time);

describe('beatsFor', () => {
  it('numbers the first beat of each bar', () => {
    expect(beatsFor([sig(3, 4)], 4)).toEqual([{ time: 0, bar: 1 }, { time: 1 }, { time: 2 }, { time: 3, bar: 2 }]);
  });

  it('counts in four without a time signature', () => {
    expect(bars([], 9)).toEqual([0, 4, 8]);
  });

  it('counts 6/8 in two and 3/8 in three', () => {
    expect(times([sig(6, 8)], 6)).toEqual([0, 1.5, 3, 4.5]);
    expect(times([sig(3, 8)], 1.5)).toEqual([0, 0.5, 1]);
  });

  it('follows changes of time signature', () => {
    expect(bars([sig(4, 4), sig(3, 4, 8)], 15)).toEqual([0, 4, 8, 11, 14]);
  });

  it('keeps the bar line when a signature change sits a grace note early', () => {
    expect(bars([sig(4, 4), sig(2, 4, 7.93), sig(2, 4, 8)], 12)).toEqual([0, 4, 8, 10]);
  });

  it('starts the count after a pickup and again after a short bar', () => {
    expect(bars([sig(3, 4)], 12, [1, 9])).toEqual([1, 4, 7, 9]);
    expect(times([sig(3, 4)], 4, [1])).toEqual([0, 1, 2, 3]);
  });

  it('has no beats when no bar start is known', () => {
    expect(beatsFor([sig(4, 4)], 8, [])).toEqual([]);
  });

  it('ignores signatures that make no sense', () => {
    expect(bars([sig(0, 4)], 5)).toEqual([0, 4]);
  });
});
