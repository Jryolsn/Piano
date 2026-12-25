import { describe, expect, it } from 'vitest';
import { concerns, countInFor, micProblem, RESUME_COUNT_IN, SOUND_PROBLEM, START_COUNT_IN } from './start';

describe('countInFor', () => {
  it('counts in only in Spela med, shorter in the middle of a song', () => {
    expect(countInFor('along', 0)).toBe(START_COUNT_IN);
    expect(countInFor('along', 4.2)).toBe(RESUME_COUNT_IN);
    expect(countInFor('wait', 0)).toBe(0);
    expect(countInFor('listen', 0)).toBe(0);
  });
});

describe('start problems', () => {
  it.each([
    ['NotAllowedError', 'Appen får inte använda mikrofonen. Slå på den i telefonens inställningar.'],
    ['NotFoundError', 'Hittar ingen mikrofon.'],
    ['NotReadableError', 'Mikrofonen gick inte att starta.'],
  ])('explains %s', (name, text) => {
    expect(micProblem(new DOMException('', name))).toEqual({ source: 'mic', text });
  });

  it('has a general text for unknown errors', () => {
    expect(micProblem(undefined).text).toBe('Mikrofonen gick inte att starta.');
  });

  it('only concerns the modes that need what failed', () => {
    const mic = micProblem(new Error());
    expect([concerns(mic, 'wait'), concerns(mic, 'along'), concerns(mic, 'listen')]).toEqual([true, true, false]);
    expect([concerns(SOUND_PROBLEM, 'wait'), concerns(SOUND_PROBLEM, 'listen')]).toEqual([false, true]);
  });
});
