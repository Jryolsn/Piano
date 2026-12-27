import { describe, expect, it } from 'vitest';
import { EVENTS, listen, load, loadSpeech, mistakenFor, withSpeech } from './recordings';

const KEYBOARD = Array.from({ length: 37 }, (_, i) => 48 + i);

describe('detection while someone talks', { timeout: 30_000 }, () => {
  it('marks no keys when nobody plays', () => {
    expect(listen(loadSpeech(), [], KEYBOARD).heard).toEqual([]);
  });

  it('takes speech for few of the 25 notes from C3 to C5', () => {
    expect(mistakenFor(loadSpeech(), KEYBOARD.slice(0, 25)).length).toBeLessThanOrEqual(3);
  });

  it.each(['02-middle-c', '05-scale', '06-chord', '07-two-hands', '09-pedal'])(
    'still recognises every step of %s and marks no other keys',
    (take) => {
      const steps = EVENTS[take]!;
      const { played, heard } = listen(withSpeech(load(take), 1), steps, KEYBOARD);
      expect(played).toBe(steps.length);
      expect(heard.filter((m) => !steps.flat().includes(m))).toEqual([]);
    },
  );
});
