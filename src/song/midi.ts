import { Midi } from '@tonejs/midi';
import { beatsFor } from './beats';
import type { Beat, Hand, Note, Song } from './model';

const PERCUSSION_CHANNEL = 9;
const MIDDLE_C = 60;
const LEFT_NAME = /\b(left|lh|bass|links|vänster)\b/i;
const RIGHT_NAME = /\b(right|rh|treble|melody|höger)\b/i;

interface Part {
  name: string;
  notes: { midi: number; time: number; duration: number }[];
}

export class MidiImportError extends Error {}

/**
 * Parses a Standard MIDI File into a Song. Times are in seconds with all tempo changes applied.
 * Hands come from track/channel names, otherwise from pitch: with two parts the higher one is the
 * right hand; a single part is split at middle C. `barStarts` corrects the bars, see `beatsFor`.
 */
export function songFromMidi(data: ArrayBuffer | Uint8Array, fallbackTitle: string, barStarts?: readonly number[]): Song {
  let midi: Midi;
  try {
    midi = new Midi(data);
  } catch {
    throw new MidiImportError('Not a valid MIDI file');
  }

  const parts: Part[] = midi.tracks
    .filter((t) => t.channel !== PERCUSSION_CHANNEL && t.notes.length > 0)
    .map((t) => ({ name: t.name, notes: t.notes }));
  if (parts.length === 0) throw new MidiImportError('The file has no playable notes');

  const notes: Note[] = [];
  const hands = assignHands(parts);
  parts.forEach((part, i) => {
    const hand = hands[i];
    for (const n of part.notes) {
      notes.push({
        midi: n.midi,
        time: n.time,
        duration: n.duration,
        hand: hand ?? (n.midi < MIDDLE_C ? 'left' : 'right'),
      });
    }
  });
  notes.sort((a, b) => a.time - b.time || a.midi - b.midi);

  return {
    title: midi.name.trim() || fallbackTitle,
    notes,
    beats: readBeats(midi, barStarts),
    duration: Math.max(...notes.map((n) => n.time + n.duration)),
  };
}

/** The beats up to the last note; none when the file has neither tempo nor time signature, as in free recordings. */
function readBeats({ header, tracks }: Midi, barStarts?: readonly number[]): Beat[] {
  if (header.timeSignatures.length === 0 && header.tempos.length === 0) return [];
  const signatures = header.timeSignatures.map(({ ticks, timeSignature: [beats = 4, unit = 4] }) => ({
    at: ticks / header.ppq,
    beats,
    unit,
  }));
  const lastTick = Math.max(...tracks.flatMap((t) => t.notes.map((n) => n.ticks + n.durationTicks)));
  return beatsFor(signatures, lastTick / header.ppq, barStarts).map((beat) => ({
    ...beat,
    time: header.ticksToSeconds(Math.round(beat.time * header.ppq)),
  }));
}

/** One hand per part, or undefined to split that part per note at middle C. */
function assignHands(parts: Part[]): (Hand | undefined)[] {
  const named = parts.map((p): Hand | undefined =>
    LEFT_NAME.test(p.name) ? 'left' : RIGHT_NAME.test(p.name) ? 'right' : undefined,
  );
  if (parts.length === 1 && named[0] === undefined) return [undefined];

  const unnamed = parts.flatMap((p, i) => (named[i] ? [] : [{ i, pitch: averagePitch(p) }]));
  const [a, b] = unnamed;
  if (parts.length === 2 && a && b) {
    const aHigher = a.pitch >= b.pitch;
    named[a.i] = aHigher ? 'right' : 'left';
    named[b.i] = aHigher ? 'left' : 'right';
  } else {
    for (const u of unnamed) named[u.i] = u.pitch < MIDDLE_C ? 'left' : 'right';
  }
  return named;
}

function averagePitch(part: Part): number {
  return part.notes.reduce((sum, n) => sum + n.midi, 0) / part.notes.length;
}
