import { describe, expect, it } from 'vitest';
import type { Song } from '../song/model';
import { Audition } from './audition';

const song = (midi: number, start = 0): Song => ({
  title: 'Song',
  notes: [0, 1, 2].map((i) => ({ midi: midi + i, time: start + i, duration: 1, hand: 'right' as const })),
  duration: start + 3,
});

function setup() {
  const played: number[] = [];
  const piano = {
    currentTime: 5,
    latency: 0,
    suspended: true,
    load: async () => {},
    resume: async () => void (piano.suspended = false),
    suspend: () => void (piano.suspended = true),
    play: (midi: number) => void played.push(midi),
    stopAll: () => {},
  };
  const audition = new Audition(piano, async () => void (piano.currentTime += 1 / 60));
  return { piano, played, audition };
}

describe('Audition', () => {
  it('plays the whole song, skipping silence before the first note, then rests', async () => {
    const { piano, played, audition } = setup();
    const times: number[] = [];
    const ended = await audition.play(async () => song(60, 4), (t) => times.push(t));
    expect(ended).toBe(true);
    expect(played).toEqual([60, 61, 62]);
    expect(times[0]).toBe(4);
    expect(piano.suspended).toBe(true);
  });

  it('stops when asked', async () => {
    const { piano, played, audition } = setup();
    const ended = await audition.play(async () => song(60), (t) => t > 0.5 && audition.stop());
    expect(ended).toBe(false);
    expect(played).toEqual([60]);
    expect(piano.suspended).toBe(true);
  });

  it('plays only the last song asked for, also when an earlier one loads later', async () => {
    const { played, audition } = setup();
    let finishLoading: (song: Song) => void = () => {};
    const slow = audition.play(() => new Promise((resolve) => (finishLoading = resolve)), () => {});
    const quick = audition.play(async () => song(70), () => {});
    finishLoading(song(60));
    await Promise.all([slow, quick]);
    expect(played).toEqual([70, 71, 72]);
  });

  it('rejects when the song or the sound cannot be loaded', async () => {
    const { piano, audition } = setup();
    await expect(audition.play(() => Promise.reject(new Error('offline')), () => {})).rejects.toThrow('offline');
    expect(piano.suspended).toBe(true);
  });
});
