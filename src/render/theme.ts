import type { Hand } from '../song/model';

/** Colours of the note view. Colour is kept for the hands; everything else is green, ivory or black. */
export const theme = {
  background: '#0f201d',
  /** Lanes above the black keys, so a note is easy to follow down to its key. */
  blackLane: 'rgba(0, 0, 0, 0.17)',
  octaveLine: 'rgba(244, 238, 224, 0.1)',
  /** Loop start and end lines on the roll. */
  loop: '#f4eee0',
  /** Felt strip where the notes meet the keys, like on a grand piano. */
  felt: '#a32a41',
  keyBed: '#060c0b',
  /** Keys are shaded from top to bottom. */
  whiteKey: ['#d9d3c4', '#fbf7ec'],
  blackKey: ['#0b1110', '#2b3533'],
  keyLabel: '#5c5a52',
  pressed: '#14211e',
  pressedOnBlack: '#f4eee0',
  /** Notes and keys played correctly. */
  hit: '#86efac',
  /** Glow around a correctly played note while it is meant to sound. */
  glow: 'rgba(134, 239, 172, 0.9)',
  /** Marker for a key that was played but is not the right note. */
  wrong: '#d9402f',
  /** `sharp` is the darker shade of notes on black keys. */
  hand: {
    right: { note: '#8fb2ff', sharp: '#6a8fe6', active: '#bdd1ff' },
    left: { note: '#f5a860', sharp: '#d9863a', active: '#ffcb98' },
  } satisfies Record<Hand, { note: string; sharp: string; active: string }>,
  /** Opacity of notes for hands not being practiced. */
  otherHandAlpha: 0.25,
  /** Opacity of notes that passed unplayed while listening. */
  missedAlpha: 0.3,
  /** Opacity of the next-onset hint on the keyboard. */
  hintAlpha: 0.4,
  font: 'Figtree, system-ui, sans-serif',
} as const;
