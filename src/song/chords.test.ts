import { describe, expect, it } from 'vitest';
import { chordAt, chordName, leftHandChords } from './chords';
import type { Hand, Note } from './model';
import { pitchToMidi } from './notation';

const midi = (names: string) => names.split(' ').map(pitchToMidi);
const strike = (names: string, time: number, duration = 1, hand: Hand = 'left'): Note[] =>
  midi(names).map((m) => ({ midi: m, time, duration, hand }));
const names = (...strikes: Note[][]) => leftHandChords(strikes.flat()).map((c) => c.name);

describe('chordName', () => {
  it.each([
    ['C3 E3 G3', 'C'],
    ['A2 C3 E3', 'Am'],
    ['G2 B2 D3 F3', 'G7'],
    ['F2 A2 C3 E3', 'Fmaj7'],
    ['D3 F3 A3 C4', 'Dm7'],
    ['B2 D3 F3 A3', 'Bm7♭5'],
    ['C3 Eb3 Gb3 A3', 'Cdim7'],
  ])('names %s as %s', (notes, name) => {
    expect(chordName(midi(notes))).toBe(name);
  });

  it('gives inversions and doubled notes the same name', () => {
    expect(chordName(midi('E3 G3 C4'))).toBe('C');
    expect(chordName(midi('G2 C3 E3'))).toBe('C');
    expect(chordName(midi('C2 G2 C3 E3 G3'))).toBe('C');
    expect(chordName(midi('B2 D3 F3 G3'))).toBe('G7');
  });

  it.each([
    ['one note', 'C3'],
    ['an octave', 'C3 C4'],
    ['a fifth', 'C3 G3'],
    ['a cluster', 'C3 D3 E3'],
    ['a suspended chord', 'C3 F3 G3'],
    ['C6 or Am7', 'C3 E3 G3 A3'],
    ['a diminished triad', 'B2 D3 F3'],
    ['an augmented triad', 'C3 E3 G#3'],
    ['a chord with an added note', 'C3 D3 E3 G3'],
  ])('leaves %s unnamed', (_, notes) => {
    expect(chordName(midi(notes))).toBeNull();
  });

  it('spells the root to fit the key', () => {
    expect(chordName(midi('Bb2 D3 F3'))).toBe('B♭');
    expect(chordName(midi('Eb3 G3 Bb3'))).toBe('E♭');
    expect(chordName(midi('F#2 A2 C#3'))).toBe('F♯m');
    expect(chordName(midi('C#3 F3 G#3'), () => 4)).toBe('C♯');
    expect(chordName(midi('C#3 F3 G#3'), () => -4)).toBe('D♭');
  });
});

describe('leftHandChords', () => {
  it('ignores the right hand', () => {
    expect(names(strike('C4 E4 G4', 0, 1, 'right'))).toEqual([]);
    expect(names(strike('C3 E3 G3', 0), strike('A4', 0, 1, 'right'))).toEqual(['C']);
  });

  it('lasts until the next strike or until the notes end', () => {
    const chords = leftHandChords([...strike('C3 E3 G3', 0, 1.05), ...strike('F3 A3 C4', 1, 2)]);
    expect(chords).toEqual([
      { name: 'C', from: 0, to: 1 },
      { name: 'F', from: 1, to: 3 },
    ]);
  });

  it('counts notes that are held while others are added', () => {
    expect(names(strike('C3', 0, 3), strike('E3', 1, 2), strike('G3', 2, 1))).toEqual(['C']);
  });

  it('ignores a slight overlap with the previous chord', () => {
    expect(names(strike('C3 E3 G3', 0, 1.05), strike('F3 A3 C4', 1))).toEqual(['C', 'F']);
  });

  it('does not name broken chords whose notes do not sound together', () => {
    expect(names(strike('C3', 0, 0.5), strike('E3', 0.5, 0.5), strike('G3', 1, 0.5))).toEqual([]);
  });

  it('keeps one name through a waltz bar', () => {
    const chords = leftHandChords([
      ...strike('C2', 0, 0.5), ...strike('E3 G3 C4', 0.5, 0.5), ...strike('E3 G3 C4', 1, 0.5),
      ...strike('G2', 1.5, 0.5), ...strike('E3 G3 C4', 2, 0.5), ...strike('E3 G3 C4', 2.5, 0.5),
    ]);
    expect(chords).toEqual([{ name: 'C', from: 0.5, to: 3 }]);
  });

  it('includes a bass note struck just before the chord', () => {
    expect(names(strike('G2', 0, 0.5), strike('B2 D3 F3', 0.5, 0.5))).toEqual(['G7']);
    expect(names(strike('C2', 0, 0.5), strike('E3 G3 B3', 0.5, 0.5))).toEqual(['Cmaj7']);
    expect(names(strike('F2', 0, 0.5), strike('C3 E3 G3', 0.5, 0.5))).toEqual([]);
  });

  it('forgets the bass note after a while', () => {
    expect(names(strike('F2', 0, 0.5), strike('C3 E3 G3', 3))).toEqual(['C']);
  });

  it('leaves out chords that pass too quickly to read', () => {
    expect(names(strike('C3 E3 G3', 0, 0.2))).toEqual([]);
  });

  it('spells chords by the music around them', () => {
    const scale = (notes: string) => midi(notes).map((m, i): Note => ({ midi: m, time: i / 4, duration: 0.25, hand: 'right' }));
    const chord = strike('C#3 F3 G#3', 2, 0.5);
    const inKey = (notes: string) => names([...scale(notes), ...chord].sort((a, b) => a.time - b.time));
    expect(inKey('Ab4 Bb4 C5 Db5 Eb5 F5 G5 Ab5')).toEqual(['D♭']);
    expect(inKey('F#4 G#4 A4 B4 C#5 D5 E5 F#5')).toEqual(['C♯']);
  });
});

describe('chordAt', () => {
  it('finds the chord held at a time', () => {
    const chords = leftHandChords(strike('C3 E3 G3', 1));
    expect(chordAt(chords, 0.9)).toBeUndefined();
    expect(chordAt(chords, 1)?.name).toBe('C');
    expect(chordAt(chords, 2)).toBeUndefined();
  });
});
