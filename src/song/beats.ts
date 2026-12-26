import type { Beat } from './model';

export interface TimeSignature {
  /** Where it starts to apply, in quarter notes from the start of the file. */
  at: number;
  /** 3 and 8 for 3/8. */
  beats: number;
  unit: number;
}

/** Signature changes this close to a bar line belong to it: some files place them a grace note early. */
const SNAP = 0.25;
const EPSILON = 1e-6;

/** Length of a beat in quarter notes. 6/8, 9/8 and 12/8 are counted in groups of three eighths. */
function beatLength({ beats, unit }: TimeSignature): number {
  const compound = unit >= 8 && beats > 3 && beats % 3 === 0;
  return (4 / unit) * (compound ? 3 : 1);
}

/**
 * The beats of a piece `length` quarter notes long, with times still in quarter notes.
 * `barStarts` says where the count of bars starts, and starts over: after a pickup, or after a bar
 * that is shorter than the signature says. Bars run on from each of them.
 */
export function beatsFor(signatures: readonly TimeSignature[], length: number, barStarts: readonly number[] = [0]): Beat[] {
  const first = barStarts[0];
  if (first === undefined) return [];
  const changes = signatures.filter((s) => s.beats >= 1 && s.unit >= 1).sort((a, b) => a.at - b.at);
  const signatureAt = (at: number) => changes.filter((s) => s.at <= at + SNAP).at(-1) ?? { at: 0, beats: 4, unit: 4 };

  const beats: Beat[] = [];
  const pickup = beatLength(signatureAt(first));
  for (let n = Math.floor(first / pickup + EPSILON); n > 0; n--) beats.push({ time: first - n * pickup });

  let bar = 1;
  let start = first;
  while (start < length - EPSILON) {
    const signature = signatureAt(start);
    const step = beatLength(signature);
    let end = start + signature.beats * (4 / signature.unit);
    for (const at of [...barStarts, ...changes.map((s) => s.at)]) {
      if (at > start + SNAP && at < end - SNAP) end = at;
    }
    for (let time = start; time < Math.min(end, length) - EPSILON; time += step) {
      beats.push(time === start ? { time, bar } : { time });
    }
    start = end;
    bar++;
  }
  return beats;
}
