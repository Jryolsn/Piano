export type Hand = 'left' | 'right';

export interface Note {
  /** MIDI note number, 21 (A0) to 108 (C8). */
  midi: number;
  /** Start time in seconds from song start, at 100 % tempo. */
  time: number;
  duration: number;
  hand: Hand;
}

export interface Beat {
  /** Seconds from song start, at 100 % tempo. */
  time: number;
  /** Number of the bar that starts on this beat; the other beats of the bar have none. */
  bar?: number;
}

export interface Song {
  title: string;
  /** Sorted by time. */
  notes: Note[];
  /** Sorted by time; empty when the song has no steady beat. Missing in songs imported before beats were read. */
  beats?: Beat[];
  duration: number;
}

/** Number of the bar at `time` and how many the song has, or null when the bars are not known. */
export function barAt({ beats = [] }: Song, time: number): { bar: number; of: number } | null {
  const bars = beats.filter((b) => b.bar !== undefined);
  const of = bars.at(-1)?.bar;
  if (of === undefined) return null;
  return { bar: bars.filter((b) => b.time <= time).at(-1)?.bar ?? 1, of };
}

/** The hands that have something to play in the song. */
export function handsIn(song: Song): Hand[] {
  return (['left', 'right'] as const).filter((hand) => song.notes.some((n) => n.hand === hand));
}
