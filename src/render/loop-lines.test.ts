import { describe, expect, it } from 'vitest';
import { loopLineAt, loopLines } from './loop-lines';

/** 100 px per second; the free part of the roll is y 100 to 400. */
const view = { time: 10, lookahead: 4, top: 100, left: 0, hitY: 400, loop: { from: 11, to: 12 } };

describe('loopLines', () => {
  it('centres the handles on visible lines', () => {
    const [from, to] = loopLines(view);
    expect(from).toMatchObject({ edge: 'from', y: 300, visible: true });
    expect(from!.handle.y + from!.handle.height / 2).toBe(300);
    expect(to).toMatchObject({ edge: 'to', y: 200, visible: true });
  });

  it('keeps the handles in sight when their lines are not', () => {
    const [from, to] = loopLines({ ...view, loop: { from: 2, to: 30 } });
    expect(from!.visible).toBe(false);
    expect(from!.handle.y + from!.handle.height).toBe(400);
    expect(to!.visible).toBe(false);
    expect(to!.handle.y).toBe(100);
  });

  it.each([
    ['close together', { from: 11, to: 11.1 }],
    ['both above the roll', { from: 20, to: 30 }],
    ['both below the roll', { from: 2, to: 5 }],
  ])('stacks the handles without overlap when they are %s', (_, loop) => {
    const [from, to] = loopLines({ ...view, loop });
    expect(to!.handle.y + to!.handle.height).toBeLessThan(from!.handle.y);
    expect(to!.handle.y).toBeGreaterThanOrEqual(view.top);
    expect(from!.handle.y + from!.handle.height).toBeLessThanOrEqual(view.hitY);
  });
});

describe('loopLineAt', () => {
  const lines = loopLines(view);

  it('finds a line anywhere along its width', () => {
    expect(loopLineAt(lines, 500, 310)?.edge).toBe('from');
    expect(loopLineAt(lines, 500, 195)?.edge).toBe('to');
    expect(loopLineAt(lines, 500, 250)).toBeNull();
  });

  it('only takes the handle of a line out of sight', () => {
    const hidden = loopLines({ ...view, loop: { from: 2, to: 30 } });
    const { x, y } = hidden[1]!.handle;
    expect(loopLineAt(hidden, x + 5, y + 5)?.edge).toBe('to');
    expect(loopLineAt(hidden, 300, y + 5)).toBeNull();
  });
});
