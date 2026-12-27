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
  /** Left edge of the roll that is clear of a notch. */
  left: number;
  hitY: number;
}

export interface LoopLine {
  edge: LoopEdge;
  /** Where the edge is on the roll, in or out of sight. */
  y: number;
  visible: boolean;
  /** The handle waits at the nearest edge of the roll while its line is out of sight. */
  handle: { x: number; y: number; width: number; height: number };
}

const HANDLE_WIDTH = 62;
const HANDLE_HEIGHT = 26;
const HANDLE_GAP = 2;
/** Extra room around a handle and on both sides of a line where a touch still takes hold of it. */
const GRAB_HANDLE = 11;
const GRAB_LINE = 16;

/** Places both loop lines and their handles, small tabs along the left edge with Stopp always above Start. */
export function loopLines({ time, lookahead, loop, top, left, hitY }: LoopView): LoopLine[] {
  const fromY = timeToY(loop.from, time, lookahead, hitY);
  const toY = timeToY(loop.to, time, lookahead, hitY);
  const step = HANDLE_HEIGHT + HANDLE_GAP;
  // Handles that would cover each other move apart by the same amount.
  const apart = Math.max(0, (step - (fromY - toY)) / 2);
  const clamp = (y: number, min: number, max: number) => Math.max(min, Math.min(max, y));
  const lowest = hitY - HANDLE_HEIGHT;
  const line = (edge: LoopEdge, y: number, handleY: number): LoopLine => ({
    edge,
    y,
    visible: y >= top && y <= hitY,
    handle: { x: left, y: handleY, width: HANDLE_WIDTH, height: HANDLE_HEIGHT },
  });
  return [
    line('from', fromY, clamp(fromY - HANDLE_HEIGHT / 2 + apart, top + step, lowest)),
    line('to', toY, clamp(toY - HANDLE_HEIGHT / 2 - apart, top, lowest - step)),
  ];
}

/** The loop line to take hold of at a point: a handle first, otherwise the nearest visible line. */
export function loopLineAt(lines: readonly LoopLine[], x: number, y: number): LoopLine | null {
  const handleDistance = ({ handle: h }: LoopLine) => Math.abs(h.y + h.height / 2 - y);
  const onHandle = lines.filter(
    (l) => x <= l.handle.x + l.handle.width + GRAB_HANDLE && handleDistance(l) <= l.handle.height / 2 + GRAB_HANDLE,
  );
  if (onHandle.length > 0) return nearest(onHandle, handleDistance);
  const lineDistance = (l: LoopLine) => Math.abs(l.y - y);
  return nearest(
    lines.filter((l) => l.visible && lineDistance(l) <= GRAB_LINE),
    lineDistance,
  );
}

function nearest(lines: readonly LoopLine[], distance: (line: LoopLine) => number): LoopLine | null {
  return [...lines].sort((a, b) => distance(a) - distance(b))[0] ?? null;
}
