import type { Note } from './model';

export interface Chord {
  /** E.g. `Am` or `G7`. Inversions have the same name as the root position. */
  name: string;
  from: number;
  to: number;
}

interface Quality {
  suffix: string;
  /** Semitones above the root. */
  intervals: readonly number[];
  /** Has another name when inverted, so it is only named with the root lowest. */
  rootLowest?: boolean;
}

/**
 * Diminished triads are left out because they are mostly a seventh chord with its root elsewhere,
 * augmented ones because any of their notes can be the root.
 */
const QUALITIES: readonly Quality[] = [
  { suffix: '', intervals: [0, 4, 7] },
  { suffix: 'm', intervals: [0, 3, 7] },
  { suffix: '7', intervals: [0, 4, 7, 10] },
  { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { suffix: 'm7', intervals: [0, 3, 7, 10], rootLowest: true },
  { suffix: 'm7♭5', intervals: [0, 3, 6, 10], rootLowest: true },
  { suffix: 'dim7', intervals: [0, 3, 6, 9], rootLowest: true },
];

/** Notes starting within this many seconds are struck together. */
const STRIKE_WINDOW = 0.05;
/** An earlier note belongs to the chord only if it is held at least this long into it. */
const MIN_OVERLAP = 0.1;
/** Shorter chords pass too quickly to be read. */
const MIN_LENGTH = 0.25;
/** A name stays through gaps up to this long when the same chord comes back. */
const MAX_GAP = 1;
/** A bass note struck alone still counts for the chords that follow within this time, as in a waltz. */
const BASS_MEMORY = 1.5;
/** Seconds on each side of a chord that decide how it is spelled. */
const KEY_WINDOW = 10;
/** How much the whole song counts for the spelling, next to the music around the chord. */
const SONG_WEIGHT = 0.5;

/**
 * Chords the left hand plays, in time order. Its notes must sound together, and anything that is not
 * clearly a common triad or seventh chord is left out.
 */
export function leftHandChords(notes: readonly Note[]): Chord[] {
  const left = notes.filter((n) => n.hand === 'left');
  const songWeights = pitchWeights(notes);
  const songSignature = keySignature(songWeights);
  const signatureAt = (time: number) => {
    const near = pitchWeights(notes.filter((n) => Math.abs(n.time - time) <= KEY_WINDOW));
    return keySignature(near.map((w, pitch) => w + SONG_WEIGHT * songWeights[pitch]!), songSignature);
  };

  const chords: Chord[] = [];
  let held: Note[] = [];
  let bass: Note | undefined;
  /** Notes struck since the last named chord. */
  let since: Note[] = [];
  for (let i = 0; i < left.length; ) {
    const from = left[i]!.time;
    const struck: Note[] = [];
    while (i < left.length && left[i]!.time - from <= STRIKE_WINDOW) struck.push(left[i++]!);
    held = [...held.filter((n) => endOf(n) >= from + MIN_OVERLAP), ...struck];

    const lowest = struck.reduce((a, b) => (b.midi < a.midi ? b : a));
    if (bass && from - bass.time > BASS_MEMORY) bass = undefined;
    if (!bass || lowest.midi <= bass.midi) bass = pitchClasses(struck).size === 1 ? lowest : undefined;

    const sounding = pitchClasses(held).size > 1 && bass ? [...held, bass] : held;
    const name = chordName(sounding.map((n) => n.midi), () => signatureAt(from));
    if (!name) {
      since.push(...struck);
      continue;
    }
    const to = Math.min(Math.max(...held.map(endOf)), left[i]?.time ?? Infinity);
    const last = chords.at(-1);
    const tones = pitchClasses(sounding);
    if (last?.name === name && from - last.to <= MAX_GAP && since.every((n) => tones.has(n.midi % 12))) last.to = to;
    else chords.push({ name, from, to });
    since = [];
  }
  return chords.filter((c) => c.to - c.from >= MIN_LENGTH);
}

const endOf = (n: Note): number => n.time + n.duration;

const pitchClasses = (notes: readonly Note[]): Set<number> => new Set(notes.map((n) => n.midi % 12));

/** The chord held at `time`, if it has a name. */
export function chordAt(chords: readonly Chord[], time: number): Chord | undefined {
  return chords.find((c) => c.from <= time && time < c.to);
}

/** Name of the chord made up by the notes, or null when they are not clearly one chord. */
export function chordName(midi: readonly number[], signature: () => number = () => 0): string | null {
  const pitchClasses = new Set(midi.map((m) => m % 12));
  const lowest = Math.min(...midi) % 12;
  for (const { suffix, intervals, rootLowest } of QUALITIES) {
    if (intervals.length !== pitchClasses.size) continue;
    for (const root of rootLowest ? [lowest] : pitchClasses) {
      if (intervals.every((i) => pitchClasses.has((root + i) % 12))) {
        return spellRoot(root, intervals, signature()) + suffix;
      }
    }
  }
  return null;
}

/*
 * Spelling (A♯ or B♭) uses the line of fifths: … B♭ = -2, F = -1, C = 0, G = 1, D = 2 …
 * Notes that belong together lie close to each other on it.
 */

const LETTERS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
/** From G♭ to D♯; roots outside this are never used. */
const FLATTEST = -6;
const SHARPEST = 9;
/** Steps on the line of fifths from the root to each chord note. */
const FIFTHS: Record<number, number> = { 0: 0, 3: -3, 4: 4, 6: -6, 7: 1, 9: -9, 10: -2, 11: 5 };

/** Picks the root spelling that puts the chord closest to the key. */
function spellRoot(root: number, intervals: readonly number[], signature: number): string {
  const chordCentre = intervals.reduce((sum, i) => sum + FIFTHS[i]!, 0) / intervals.length;
  const keyCentre = signature + 2;
  const distance = (position: number) => Math.abs(position + chordCentre - keyCentre);
  let best: number | undefined;
  for (let p = FLATTEST; p <= SHARPEST; p++) {
    if (pitchClassAt(p) === root && (best === undefined || distance(p) < distance(best))) best = p;
  }
  const accidental = best! < -1 ? '♭' : best! > 5 ? '♯' : '';
  return LETTERS[(best! + 8) % 7]! + accidental;
}

/** Each pitch class's share of the time the notes sound. */
function pitchWeights(notes: readonly Note[]): number[] {
  const total = notes.reduce((sum, n) => sum + n.duration, 0) || 1;
  const weights = new Array<number>(12).fill(0);
  for (const n of notes) weights[n.midi % 12]! += n.duration / total;
  return weights;
}

/** Sharps (positive) or flats (negative) of the major scale that fits best; ties go to the one nearest `preferred`. */
function keySignature(weights: readonly number[], preferred = 0): number {
  const fit = (signature: number) => {
    let sum = 0;
    for (let p = signature - 1; p <= signature + 5; p++) sum += weights[pitchClassAt(p)]!;
    return sum;
  };
  const signatures = Array.from({ length: 13 }, (_, i) => i - 6);
  const bestFit = Math.max(...signatures.map(fit));
  return signatures
    .filter((s) => bestFit - fit(s) < 1e-6)
    .reduce((a, b) => (Math.abs(b - preferred) < Math.abs(a - preferred) ? b : a));
}

function pitchClassAt(position: number): number {
  return (((position * 7) % 12) + 12) % 12;
}
