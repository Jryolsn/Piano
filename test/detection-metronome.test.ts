import { expect, it } from 'vitest';
import { clickSamples } from '../src/audio/metronome';
import { EVENTS, listen, load, type Recording } from './recordings';

const KEYBOARD = Array.from({ length: 61 }, (_, i) => 36 + i);
/** The click as the phone's microphone may pick it up from its own speaker, louder than most piano notes. */
const GAIN = 0.2;

/** Adds a metronome at 140 beats per minute, off the beat of the playing. */
function withMetronome({ samples, sampleRate }: Recording): Recording {
  const out = samples.slice();
  for (let beat = 0, t = 0.13; t * sampleRate < out.length; beat++, t += 60 / 140) {
    const start = Math.round(t * sampleRate);
    clickSamples(sampleRate, beat % 4 === 0).forEach((v, i) => {
      if (start + i < out.length) out[start + i]! += v * GAIN;
    });
  }
  return { samples: out, sampleRate };
}

it('hears no notes in the metronome', { timeout: 30_000 }, () => {
  expect(listen(withMetronome(load('01-silence')), [], KEYBOARD).heard).toEqual([]);
});

// Twice the steps that are played, so a click taken for a note would show.
it.each(['02-middle-c', '06-chord', '08-repeated'])('counts only the notes played in %s', { timeout: 30_000 }, (take) => {
  const steps = EVENTS[take]!;
  const { played, heard } = listen(withMetronome(load(take)), [...steps, ...steps], KEYBOARD);
  expect(played).toBe(steps.length);
  expect(heard.filter((m) => !steps.flat().includes(m))).toEqual([]);
});
