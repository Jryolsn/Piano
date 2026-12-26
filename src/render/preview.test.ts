import { describe, expect, it } from 'vitest';
import type { Note } from '../song/model';
import { songPreview } from './preview';

const note = (midi: number, time: number, hand: Note['hand'] = 'right', duration = 1): Note => ({
  midi,
  time,
  duration,
  hand,
});

describe('songPreview', () => {
  it('draws each hand in its own path, high notes at the top', () => {
    const { paths, height } = songPreview([note(60, 0, 'left'), note(80, 1)]);
    expect(height).toBe(20);
    expect(paths.left).toBe('M0.00 20h0.75');
    expect(paths.right).toBe('M1.00 0h0.75');
  });

  it('centres a melody with a small range', () => {
    const { paths, height } = songPreview([note(60, 0)]);
    expect(paths.right).toBe(`M0.00 ${height / 2}h0.75`);
  });

  it('starts at the first note and leaves out what comes after the opening', () => {
    const { paths, width } = songPreview([note(60, 5), note(62, 5 + 100)]);
    expect(paths.right.match(/M/g)).toHaveLength(1);
    expect(paths.right.startsWith('M0.00')).toBe(true);
    expect(width).toBeLessThan(100);
  });

  it('is empty for a song without notes', () => {
    expect(songPreview([]).paths).toEqual({ left: '', right: '' });
  });
});
