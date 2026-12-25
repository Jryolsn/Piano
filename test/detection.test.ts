import { describe, expect, it } from 'vitest';
import { EVENTS, listen, load } from './recordings';

// Every step in these recordings of a real piano is recognised today; none may be lost.
// Low (03) and high (04) notes are left out: known limitations, see BACKLOG.md.
const TAKES = ['02-middle-c', '05-scale', '06-chord', '07-two-hands', '08-repeated', '09-pedal'];

describe('detection of a recorded piano', () => {
  it.each(TAKES)('recognises every step of %s', { timeout: 30_000 }, (take) => {
    const steps = EVENTS[take]!;
    expect(listen(load(take), steps).played).toBe(steps.length);
  });
});
