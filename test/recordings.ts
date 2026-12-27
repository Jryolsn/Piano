import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PracticeListener } from '../src/audio/practice-listener';
import { levelDb } from '../src/audio/spectrum';
import { FftVerifier } from '../src/audio/verifier';
import { decodeWav } from '../src/audio/wav';

const DIR = resolve(import.meta.dirname, 'fixtures');
const FRAME = 8192;
const FRAMES_PER_SECOND = 60;

/** Expected note events per recording, in playing order. Each event is a set of MIDI notes. */
export const EVENTS: Record<string, number[][]> = {
  '02-middle-c': [[60], [60], [60], [60]],
  '03-low-notes': [[21], [24], [36], [48]],
  '04-high-notes': [[72], [84], [96], [108]],
  '05-scale': [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60].map((m) => [m]),
  '06-chord': Array.from({ length: 4 }, () => [60, 64, 67]),
  '07-two-hands': Array.from({ length: 4 }, () => [48, 60, 64, 67]),
  '08-repeated': Array.from({ length: 8 }, () => [60]),
  '09-pedal': [[60], [64], [67]],
};

export interface Recording {
  samples: Float32Array;
  sampleRate: number;
}

/** One of the piano recordings. */
export const load = (id: string): Recording => read(`mic/${id}.wav`);

/** Swedish speech, a man for 12 s and then a woman, at -26 dBFS. */
export const loadSpeech = (): Recording => read('speech-sv.wav');

function read(file: string): Recording {
  const buf = readFileSync(resolve(DIR, file));
  return decodeWav(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

/** Adds repeatable noise at an RMS level in dBFS: `hiss` is white, `rumble` is mostly below 200 Hz. */
export function withNoise({ samples, sampleRate }: Recording, kind: 'hiss' | 'rumble', db: number): Recording {
  let seed = 7;
  let low = 0;
  const noise = Float32Array.from(samples, () => {
    seed = (seed * 16807) % 2147483647;
    const white = seed / 2147483647 - 0.5;
    low = 0.98 * low + 0.2 * white;
    return kind === 'hiss' ? white : low;
  });
  const gain = 10 ** ((db - levelDb(noise)) / 20);
  return { samples: samples.map((v, i) => v + noise[i]! * gain), sampleRate };
}

/** Adds the woman's speech, `gain` times its recorded level. */
export function withSpeech({ samples, sampleRate }: Recording, gain: number): Recording {
  const speech = loadSpeech().samples.subarray(12 * sampleRate);
  return { samples: samples.map((v, i) => v + speech[i % speech.length]! * gain), sampleRate };
}

/** Waits for all `notes` at once, each on its own, and returns those taken as played. */
export function mistakenFor({ samples, sampleRate }: Recording, notes: number[]): number[] {
  const listener = new PracticeListener(new FftVerifier());
  const taken: number[] = [];
  const target = {
    openSteps: () => notes.filter((m) => !taken.includes(m)).map((m) => ({ index: m, midi: [m] })),
    reportMatch: (index: number) => void taken.push(index),
  };
  for (let end = FRAME; end <= samples.length; end += sampleRate / FRAMES_PER_SECOND) {
    listener.process(samples.subarray(Math.round(end) - FRAME, Math.round(end)), sampleRate, target);
  }
  return taken;
}

/**
 * Plays a recording to the app's listener as the practice screen would, waiting for each step.
 * Returns how many steps were recognised and which `candidates` were heard at any time.
 */
export function listen(recording: Recording, steps: number[][], candidates: number[] = []): { played: number; heard: number[] } {
  const { samples, sampleRate } = recording;
  const listener = new PracticeListener(new FftVerifier());
  listener.setCandidates(candidates);
  const heard = new Set<number>();
  let played = 0;
  const target = {
    openSteps: () => steps.slice(played, played + 1).map((midi) => ({ index: played, midi })),
    reportMatch: () => void played++,
  };
  for (let end = FRAME; end <= samples.length; end += sampleRate / FRAMES_PER_SECOND) {
    listener.process(samples.subarray(Math.round(end) - FRAME, Math.round(end)), sampleRate, target);
    for (const midi of listener.heard) heard.add(midi);
  }
  return { played, heard: [...heard] };
}
