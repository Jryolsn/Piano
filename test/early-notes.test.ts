import { expect, it } from 'vitest';
import { PracticeListener } from '../src/audio/practice-listener';
import { FftVerifier } from '../src/audio/verifier';
import { PracticeSession } from '../src/engine/practice';
import type { Note } from '../src/song/model';
import { EVENTS, load } from './recordings';

const FRAME = 8192;
/** Seconds into `05-scale` at which each note is recognised. */
const PLAYED_AT = [1.69, 2.39, 3.09, 3.89, 4.7, 5.45, 6.24, 7.05, 7.97, 8.77, 9.64, 10.39, 11.14, 11.9, 12.75];

it('accepts a scale played half a second early in wait mode', { timeout: 30_000 }, () => {
  const { samples, sampleRate } = load('05-scale');
  const notes = EVENTS['05-scale']!.map(([midi], i): Note => ({ midi: midi!, time: PLAYED_AT[i]! + 0.5, duration: 0.3, hand: 'right' }));
  const session = new PracticeSession({ title: 'scale', notes, duration: 20 });
  const listener = new PracticeListener(new FftVerifier());
  session.play();
  session.tick(FRAME / sampleRate);
  for (let end = FRAME; end <= samples.length; end += sampleRate / 60) {
    session.tick(1 / 60);
    listener.process(samples.subarray(Math.round(end) - FRAME, Math.round(end)), sampleRate, session);
  }
  expect(session.summary().hit).toBe(notes.length);
});
