import type { Hand, Note } from '../song/model';

/** Seconds of the song shown in its preview. */
const PREVIEW_SECONDS = 16;
/** Smallest pitch span, so a melody of a few notes does not look wild. */
const MIN_SPAN = 14;
/** Share of a note left empty at its end, so repeated notes stay apart. */
const NOTE_GAP = 0.25;

export interface SongPreview {
  width: number;
  height: number;
  /** SVG path per hand: one horizontal line per note, high notes at the top. */
  paths: Record<Hand, string>;
}

/** The opening of a song as line drawings, one per hand. */
export function songPreview(notes: readonly Note[]): SongPreview {
  const start = notes[0]?.time ?? 0;
  const shown = notes.filter((n) => n.time < start + PREVIEW_SECONDS);
  const pitches = shown.map((n) => n.midi);
  const low = Math.min(...pitches);
  const high = Math.max(...pitches);
  const height = Math.max(MIN_SPAN, high - low);
  const top = (height + high + low) / 2;
  const paths = { left: '', right: '' };
  for (const n of shown) {
    const x = n.time - start;
    const length = Math.min(n.duration, PREVIEW_SECONDS - x) * (1 - NOTE_GAP);
    paths[n.hand] += `M${x.toFixed(2)} ${top - n.midi}h${length.toFixed(2)}`;
  }
  return { width: PREVIEW_SECONDS, height, paths };
}
