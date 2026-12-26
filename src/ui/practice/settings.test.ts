import { describe, expect, it } from 'vitest';
import {
  engineModeFor,
  handsFor,
  loadChordNames,
  loadMetronome,
  loadSongMode,
  playsSound,
  saveChordNames,
  saveMetronome,
  saveSongMode,
} from './settings';

describe('handsFor', () => {
  it('maps the hand choice to engine hands', () => {
    expect(handsFor('both')).toEqual(['left', 'right']);
    expect(handsFor('left')).toEqual(['left']);
  });
});

describe('engineModeFor', () => {
  it('maps song modes to engine timing and listening', () => {
    expect(engineModeFor('listen')).toEqual({ mode: 'flow', listening: false });
    expect(engineModeFor('along')).toEqual({ mode: 'flow', listening: true });
    expect(engineModeFor('wait')).toEqual({ mode: 'wait', listening: true });
  });
});

describe('song mode storage', () => {
  it('remembers the chosen mode and ignores unknown values', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    expect(loadSongMode(storage)).toBe('wait');
    saveSongMode('along', storage);
    expect(loadSongMode(storage)).toBe('along');
    data.set('pianoapp.mode', 'bogus');
    expect(loadSongMode(storage)).toBe('wait');
  });

  it('falls back to the default when storage throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadSongMode(broken)).toBe('wait');
  });
});

describe('chord names storage', () => {
  it('shows them until they are turned off, and remembers that', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    expect(loadChordNames(storage)).toBe(true);
    saveChordNames(false, storage);
    expect(loadChordNames(storage)).toBe(false);
  });
});

describe('metronome storage', () => {
  it('is off until it is switched on, and then remembered', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    expect(loadMetronome(storage)).toBe(false);
    saveMetronome(true, storage);
    expect(loadMetronome(storage)).toBe(true);
    saveMetronome(false, storage);
    expect(loadMetronome(storage)).toBe(false);
  });
});

describe('sound', () => {
  it('is only heard in Lyssna, so the mic never hears the app', () => {
    expect(playsSound('listen')).toBe(true);
    expect(playsSound('along')).toBe(false);
    expect(playsSound('wait')).toBe(false);
  });
});
