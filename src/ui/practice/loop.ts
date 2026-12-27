import type { LoopRange } from '../../engine/practice';
import type { LoopEdge } from '../../render/loop-lines';

/** Shortest loop the user can make. */
export const MIN_LOOP_SECONDS = 0.5;
/** A new loop is at least this long, also when it is made at the end of the song. */
export const MIN_NEW_LOOP_SECONDS = 2;
/** Length of a loop created without an end point. */
export const DEFAULT_LOOP_SECONDS = 10;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A new loop starting at `time`. */
export function startLoop(time: number, duration: number): LoopRange {
  const from = clamp(time, 0, Math.max(0, duration - MIN_NEW_LOOP_SECONDS));
  return { from, to: Math.min(duration, from + DEFAULT_LOOP_SECONDS) };
}

/** How far an edge can be dragged: within the song, and never closer to the other edge than the minimum length. */
export function edgeLimits(loop: LoopRange, edge: LoopEdge, duration: number): { min: number; max: number } {
  return edge === 'from'
    ? { min: 0, max: Math.max(0, loop.to - MIN_LOOP_SECONDS) }
    : { min: Math.min(duration, loop.from + MIN_LOOP_SECONDS), max: duration };
}

/** Moves one edge to `time`, or as close as its limits allow. */
export function dragLoopEdge(loop: LoopRange, edge: LoopEdge, time: number, duration: number): LoopRange {
  const { min, max } = edgeLimits(loop, edge, duration);
  return { ...loop, [edge]: clamp(time, min, max) };
}

/** The nearest of `targets` (sorted) if it is within `reach` seconds, otherwise `time` itself. */
export function snapTime(time: number, targets: readonly number[], reach: number): number {
  let best = time;
  let distance = reach;
  for (const t of targets) {
    if (t > time + reach) break;
    if (Math.abs(t - time) <= distance) {
      best = t;
      distance = Math.abs(t - time);
    }
  }
  return best;
}
