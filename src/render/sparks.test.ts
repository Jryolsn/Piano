import { describe, expect, it } from 'vitest';
import { Sparks } from './sparks';

describe('Sparks', () => {
  it('bursts and burns out', () => {
    const sparks = new Sparks();
    sparks.burst(100, 200, 30);
    expect(sparks.count).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) sparks.update(1 / 60);
    expect(sparks.count).toBe(0);
  });

  it('adds a few while a note is held', () => {
    const sparks = new Sparks(() => 0);
    sparks.hold(100, 200, 30, 1 / 60);
    expect(sparks.count).toBe(1);
  });

  it('has a limit', () => {
    const sparks = new Sparks();
    for (let i = 0; i < 100; i++) sparks.burst(100, 200, 30);
    const { count } = sparks;
    sparks.burst(100, 200, 30);
    expect(sparks.count).toBe(count);
  });
});
