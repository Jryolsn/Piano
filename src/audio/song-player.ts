import type { Note } from '../song/model';
import { TimedPlayer, type SoundOutput } from './timed-player';

export interface NoteOutput extends SoundOutput {
  play(midi: number, when: number, duration: number): void;
}

/** Plays a song's notes in step with the practice position. */
export class SongPlayer extends TimedPlayer<Note> {
  constructor(notes: readonly Note[], out: NoteOutput) {
    super(notes, out, (note, when, tempo) => out.play(note.midi, when, note.duration / tempo));
  }
}
