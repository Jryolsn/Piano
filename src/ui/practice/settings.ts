import type { PracticeOptions } from '../../engine/practice';
import type { Hand } from '../../song/model';

export type HandChoice = 'left' | 'right' | 'both';

/** How a song is played: heard only, played along with while the mic listens, or waiting for each note. */
export type SongMode = 'listen' | 'along' | 'wait';

export const songModes: { value: SongMode; label: string; hint: string }[] = [
  { value: 'listen', label: 'Lyssna', hint: 'Hör hur låten låter' },
  { value: 'along', label: 'Spela med', hint: 'Följ med, appen lyssnar' },
  { value: 'wait', label: 'Vänta', hint: 'Låten väntar på dig' },
];

/** User-adjustable practice settings shown in the collapsible panel. */
export interface PracticeSettings {
  mode: SongMode;
  /** Playback speed, 1 = 100 %. */
  tempo: number;
  hand: HandChoice;
  /** Seconds of music visible ahead. */
  lookahead: number;
  /** Show the name of the chord the left hand plays. */
  chordNames: boolean;
  /** Click on every beat. */
  metronome: boolean;
}

export const LOOKAHEAD_RANGE = { min: 1, max: 10, step: 0.5 } as const;

export const defaultSettings: PracticeSettings = {
  mode: 'wait',
  tempo: 1,
  hand: 'both',
  lookahead: 4,
  chordNames: true,
  metronome: false,
};

export function handsFor(choice: HandChoice): Hand[] {
  return choice === 'both' ? ['left', 'right'] : [choice];
}

export function engineModeFor(mode: SongMode): Pick<PracticeOptions, 'mode' | 'listening'> {
  return { mode: mode === 'wait' ? 'wait' : 'flow', listening: mode !== 'listen' };
}

export function usesMic(mode: SongMode): boolean {
  return mode !== 'listen';
}

/** The app sounds the song only in Lyssna, so the detector never hears the app itself. */
export function playsSound(mode: SongMode): boolean {
  return !usesMic(mode);
}

/** Vänta stands still between the notes, so there is no steady beat to click. */
export function hasBeat(mode: SongMode): boolean {
  return mode !== 'wait';
}

const MODE_KEY = 'pianoapp.mode';
const CHORD_NAMES_KEY = 'pianoapp.chordNames';
const METRONOME_KEY = 'pianoapp.metronome';

/** Last chosen mode, so it is preselected next time. */
export function loadSongMode(storage?: Pick<Storage, 'getItem'>): SongMode {
  const v = read(MODE_KEY, storage);
  return songModes.some((m) => m.value === v) ? (v as SongMode) : defaultSettings.mode;
}

export function saveSongMode(mode: SongMode, storage?: Pick<Storage, 'setItem'>): void {
  write(MODE_KEY, mode, storage);
}

export function loadChordNames(storage?: Pick<Storage, 'getItem'>): boolean {
  const v = read(CHORD_NAMES_KEY, storage);
  return v === null ? defaultSettings.chordNames : v === 'on';
}

export function saveChordNames(on: boolean, storage?: Pick<Storage, 'setItem'>): void {
  write(CHORD_NAMES_KEY, on ? 'on' : 'off', storage);
}

export function loadMetronome(storage?: Pick<Storage, 'getItem'>): boolean {
  return read(METRONOME_KEY, storage) === 'on';
}

export function saveMetronome(on: boolean, storage?: Pick<Storage, 'setItem'>): void {
  write(METRONOME_KEY, on ? 'on' : 'off', storage);
}

// Storage may be unavailable (private mode); then nothing is remembered.
function read(key: string, storage?: Pick<Storage, 'getItem'>): string | null {
  try {
    return (storage ?? globalThis.localStorage)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(key: string, value: string, storage?: Pick<Storage, 'setItem'>): void {
  try {
    (storage ?? globalThis.localStorage)?.setItem(key, value);
  } catch {
    // Not remembering is fine.
  }
}
