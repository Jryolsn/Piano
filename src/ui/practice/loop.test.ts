import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOOP_SECONDS,
  dragLoopEdge,
  edgeLimits,
  MIN_LOOP_SECONDS,
  MIN_NEW_LOOP_SECONDS,
  snapTime,
  startLoop,
} from './loop';

const D = 60;

describe('startLoop', () => {
  it('starts at the given time with the default length', () => {
    expect(startLoop(5, D)).toEqual({ from: 5, to: 5 + DEFAULT_LOOP_SECONDS });
  });

  it('stays inside the song near the end', () => {
    expect(startLoop(59, D)).toEqual({ from: D - MIN_NEW_LOOP_SECONDS, to: D });
  });
});

describe('dragging an edge', () => {
  const loop = { from: 10, to: 20 };

  it('moves freely within limits', () => {
    expect(dragLoopEdge(loop, 'from', 12, D)).toEqual({ from: 12, to: 20 });
    expect(dragLoopEdge(loop, 'to', 40, D)).toEqual({ from: 10, to: 40 });
  });

  it('stops at the minimum length', () => {
    expect(dragLoopEdge(loop, 'from', 25, D)).toEqual({ from: 20 - MIN_LOOP_SECONDS, to: 20 });
    expect(dragLoopEdge(loop, 'to', 5, D)).toEqual({ from: 10, to: 10 + MIN_LOOP_SECONDS });
  });

  it('stops at the song edges', () => {
    expect(dragLoopEdge(loop, 'from', -5, D).from).toBe(0);
    expect(dragLoopEdge(loop, 'to', 99, D).to).toBe(D);
  });
});

describe('edgeLimits', () => {
  it('keeps the edges inside the song and apart from each other', () => {
    expect(edgeLimits({ from: 10, to: 20 }, 'from', D)).toEqual({ min: 0, max: 20 - MIN_LOOP_SECONDS });
    expect(edgeLimits({ from: 10, to: 20 }, 'to', D)).toEqual({ min: 10 + MIN_LOOP_SECONDS, max: D });
  });
});

describe('snapTime', () => {
  const targets = [1, 1.1, 2];

  it('goes to the nearest target within reach', () => {
    expect(snapTime(1.07, targets, 0.2)).toBe(1.1);
    expect(snapTime(1.95, targets, 0.1)).toBe(2);
  });

  it('leaves other times alone', () => {
    expect(snapTime(1.5, targets, 0.1)).toBe(1.5);
  });
});
