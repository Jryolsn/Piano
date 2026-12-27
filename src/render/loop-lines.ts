import type { LoopRange } from '../engine/practice';
import { timeToY } from './timeline';

export type LoopEdge = 'from' | 'to';

/** What is needed to place the loop on the roll. */
export interface LoopView {
  time: number;
  lookahead: number;
  loop: LoopRange;
  /** Top of the free part of the roll; the controls cover what is above. */
  top: number;
  hitY: number;
  width: number;
}

export interface LoopLine {
  edge: LoopEdge;
  /** Where the edge is on the roll, in or out of sight. */
  y: number;
  visible: boolean;
  /** The handle waits at the nearest edge of the roll while its line is out of sight. */
  handle: { x: number; y: number; width: number; height: number };
}

const HANDLE_WIDTH = 92;
const HANDLE_HEIGHT = 36;
const HANDLE_GAP = 8;
/** Keeps the handles clear of notches and of the swipe-back area at the screen edge. */
const HANDLE_MARGIN = 44;
/** Extra room around a handle and on both sides of a line where a touch still takes hold of it. */
const GRAB_HANDLE = 6;
const GRAB_LINE = 16;

/** Places both loop lines and their handles, side by side so they never cover each other. */
export function loopLines({ time, lookahead, loop, top, hitY, width }: LoopView): LoopLine[] {
  const right = width - HANDLE_MARGIN - HANDLE_WIDTH;
  return (['from', 'to'] as const).map((edge) => {
    const y = timeToY(loop[edge], time, lookahead, hitY);
    const handleY = Math.max(top, Math.min(hitY - HANDLE_HEIGHT, y - HANDLE_HEIGHT / 2));
    return {
      edge,
      y,
      visible: y >= top && y <= hitY,
      handle: {
        x: edge === 'to' ? right : right - HANDLE_WIDTH - HANDLE_GAP,
        y: handleY,
        width: HANDLE_WIDTH,
        height: HANDLE_HEIGHT,
      },
    };
  });
}

/** The loop line to take hold of at a point: a handle first, otherwise the nearest visible line. */
export function loopLineAt(lines: readonly LoopLine[], x: number, y: number): LoopLine | null {
  const onHandle = lines.find(
    ({ handle: h }) =>
      x >= h.x - GRAB_HANDLE &&
      x <= h.x + h.width + GRAB_HANDLE &&
      y >= h.y - GRAB_HANDLE &&
      y <= h.y + h.height + GRAB_HANDLE,
  );
  if (onHandle) return onHandle;
  const near = lines.filter((l) => l.visible && Math.abs(l.y - y) <= GRAB_LINE);
  return near.sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0] ?? null;
}
