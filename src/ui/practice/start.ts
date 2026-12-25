import { usesMic, type SongMode } from './settings';

/** Count-in from the start of a song: time to move from the phone to the piano. */
export const START_COUNT_IN = 3;
/** Shorter count-in when continuing in the middle of a song. */
export const RESUME_COUNT_IN = 1;

/** Seconds to count in before the song moves. Only Spela med needs it: Vänta stands still at the first note. */
export function countInFor(mode: SongMode, time: number): number {
  if (mode !== 'along') return 0;
  return time === 0 ? START_COUNT_IN : RESUME_COUNT_IN;
}

/** Why a song could not start or had to stop. */
export interface StartProblem {
  source: 'mic' | 'sound';
  text: string;
}

export function micProblem(error: unknown): StartProblem {
  const name = error instanceof Error ? error.name : '';
  const text =
    name === 'NotAllowedError'
      ? 'Appen får inte använda mikrofonen. Slå på den i telefonens inställningar.'
      : name === 'NotFoundError'
        ? 'Hittar ingen mikrofon.'
        : 'Mikrofonen gick inte att starta.';
  return { source: 'mic', text };
}

export const MIC_LOST: StartProblem = {
  source: 'mic',
  text: 'Mikrofonen kopplades bort. Kontrollera att den sitter i.',
};

export const SOUND_PROBLEM: StartProblem = { source: 'sound', text: 'Ljudet gick inte att ladda.' };

/** A problem only matters in the modes that need what failed. */
export function concerns(problem: StartProblem, mode: SongMode): boolean {
  return (problem.source === 'mic') === usesMic(mode);
}
