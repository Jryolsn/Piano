import type { Arrangement } from './builtin';

/**
 * Well-known melodies for the catalogue: public-domain works in the project's own simple
 * arrangements (MIT), in the notation from `notation.ts`.
 */
export const FAMILIAR: readonly Arrangement[] = [
  {
    id: 'london-bridge',
    title: 'London Bridge',
    composer: 'Traditionell',
    difficulty: 1,
    bpm: 110,
    beatsPerBar: 4,
    right: `G4:1.5 A4:.5 G4 F4 | E4 F4 G4:2 | D4 E4 F4:2 | E4 F4 G4:2 |
            G4:1.5 A4:.5 G4 F4 | E4 F4 G4:2 | D4:2 G4:2 | E4 C4:3`,
    left: `C3:4 | C3:4 | G2:4 | C3:4 | C3:4 | C3:4 | G2:4 | C3:4`,
  },
  {
    id: 'row-your-boat',
    title: 'Ro, ro, ro din båt',
    composer: 'Traditionell',
    difficulty: 1,
    // Beat = eighth note.
    bpm: 200,
    beatsPerBar: 6,
    right: `C4:3 C4:3 | C4:2 D4 E4:3 | E4:2 D4 E4:2 F4 | G4:6 |
            C5 C5 C5 G4 G4 G4 | E4 E4 E4 C4 C4 C4 | G4:2 F4 E4:2 D4 | C4:6`,
    left: `C3:6 | C3:6 | C3:6 | C3:6 | C3:6 | C3:6 | G2:6 | C3:6`,
  },
  {
    id: 'old-macdonald',
    title: 'Old MacDonald Had a Farm',
    composer: 'Traditionell',
    difficulty: 1,
    bpm: 120,
    beatsPerBar: 4,
    right: `G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:3 D4 |
            G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:3 D4:.5 D4:.5 |
            G4 G4 G4 D4:.5 D4:.5 | G4 G4 G4:2 | G4:.5 G4:.5 G4 G4:.5 G4:.5 G4 | G4:.5 G4:.5 G4:.5 G4:.5 G4 G4 |
            G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:4`,
    left: `G2:4 | C3:2 G2:2 | G2:2 D3:2 | G2:4 | G2:4 | C3:2 G2:2 | G2:2 D3:2 | G2:4 |
           G2:4 | G2:4 | G2:4 | G2:4 | G2:4 | C3:2 G2:2 | G2:2 D3:2 | G2:4`,
  },
  {
    id: 'happy-birthday',
    title: 'Happy Birthday',
    composer: 'Mildred och Patty Hill',
    difficulty: 1,
    bpm: 100,
    beatsPerBar: 3,
    right: `G4:.75 G4:.25 | A4 G4 C5 | B4:2 G4:.75 G4:.25 | A4 G4 D5 | C5:2 G4:.75 G4:.25 |
            G5 E5 C5 | B4 A4 F5:.75 F5:.25 | E5 C5 D5 | C5:2`,
    left: `r | C3:3 | G2:3 | G2:3 | C3:3 | C3:3 | F3:3 | C3:2 G2 | C3:2`,
  },
  {
    id: 'amazing-grace',
    title: 'Amazing Grace',
    composer: 'Traditionell',
    difficulty: 1,
    bpm: 80,
    beatsPerBar: 3,
    right: `D4 | G4:2 B4:.5 G4:.5 | B4:2 A4 | G4:2 E4 | D4:2 D4 |
            G4:2 B4:.5 G4:.5 | B4:2 A4 | D5:3 | r:2 B4 |
            D5:1.5 B4:.5 D5:.5 B4:.5 | G4:2 D4 | E4:1.5 G4:.5 G4:.5 E4:.5 | D4:2 D4 |
            G4:2 B4:.5 G4:.5 | B4:2 A4 | G4:3`,
    left: `r | G2:3 | G2:3 | C3:3 | G2:3 | G2:3 | G2:3 | D3:3 | D3:3 |
           G2:3 | G2:3 | C3:3 | G2:3 | G2:3 | D3:3 | G2:3`,
  },
  {
    id: 'aura-lee',
    title: 'Aura Lee',
    composer: 'George R. Poulton, melodin i Love Me Tender',
    difficulty: 1,
    bpm: 90,
    beatsPerBar: 4,
    right: `G4 C5 B4 C5 | D5 A4 D5:2 | C5 B4 A4 B4 | C5:4 |
            G4 C5 B4 C5 | D5 A4 D5:2 | C5 B4 A4 B4 | C5:4 |
            E5 E5 E5:2 | E5 E5 E5:2 | E5 D5 C5 D5 | E5:4 |
            E5 E5 F5 E5 | D5 A4 D5:2 | C5 B4 A4 B4 | C5:4`,
    left: `C3:4 | D3:4 | G2:4 | C3:4 | C3:4 | D3:4 | G2:4 | C3:4 |
           C3:4 | E3:4 | A2:4 | C3:4 | A2:4 | D3:4 | G2:4 | C3:4`,
  },
  {
    id: 'silent-night',
    title: 'Stilla natt',
    composer: 'Franz Xaver Gruber',
    difficulty: 1,
    bpm: 84,
    beatsPerBar: 3,
    right: `G4:1.5 A4:.5 G4 | E4:3 | G4:1.5 A4:.5 G4 | E4:3 | D5:2 D5 | B4:3 | C5:2 C5 | G4:3 |
            A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 |
            A4:2 A4 | C5:1.5 B4:.5 A4 | G4:1.5 A4:.5 G4 | E4:3 |
            D5:2 D5 | F5:1.5 D5:.5 B4 | C5:3 | E5:3 | C5 G4 E4 | G4:1.5 F4:.5 D4 | C4:3`,
    left: `C3:3 | C3:3 | C3:3 | C3:3 | G2:3 | G2:3 | C3:3 | C3:3 |
           F3:3 | F3:3 | C3:3 | C3:3 | F3:3 | F3:3 | C3:3 | C3:3 |
           G2:3 | G2:3 | C3:3 | C3:3 | C3:3 | G2:3 | C3:3`,
  },
  {
    id: 'oh-susanna',
    title: 'Oh! Susanna',
    composer: 'Stephen Foster',
    difficulty: 2,
    bpm: 130,
    beatsPerBar: 4,
    right: `C4:.5 D4:.5 | E4 G4 G4:1.5 A4:.5 | G4 E4 C4:1.5 D4:.5 | E4 E4 D4 C4 | D4:3 C4:.5 D4:.5 |
            E4 G4 G4:1.5 A4:.5 | G4 E4 C4:1.5 D4:.5 | E4 E4 D4 D4 | C4:4 |
            F4:2 F4:2 | A4 A4:2 A4 | G4 G4 E4 C4 | D4:3 C4:.5 D4:.5 |
            E4 G4 G4:1.5 A4:.5 | G4 E4 C4:1.5 D4:.5 | E4 E4 D4 D4 | C4:3`,
    left: `r | C3:4 | C3:4 | C3:4 | G2:4 | C3:4 | C3:4 | C3:2 G2:2 | C3:4 |
           F3:4 | F3:4 | C3:4 | G2:4 | C3:4 | C3:4 | C3:2 G2:2 | C3:3`,
  },
  {
    id: 'yankee-doodle',
    title: 'Yankee Doodle',
    composer: 'Traditionell',
    difficulty: 2,
    bpm: 130,
    beatsPerBar: 4,
    right: `C5 C5 D5 E5 | C5 E5 D5 G4 | C5 C5 D5 E5 | C5:2 B4:2 |
            C5 C5 D5 E5 | F5 E5 D5 C5 | B4 G4 A4 B4 | C5:2 C5:2 |
            A4:1.5 B4:.5 A4 G4 | A4 B4 C5:2 | G4:1.5 A4:.5 G4 F4 | E4:2 G4:2 |
            A4:1.5 B4:.5 A4 G4 | A4 B4 C5 A4 | G4 C5 B4 D5 | C5:2 C5:2`,
    left: `C3:4 | C3:2 G3:2 | C3:4 | C3:2 G3:2 | C3:4 | F3:4 | G3:4 | C3:4 |
           F3:4 | F3:4 | C3:4 | C3:4 | F3:4 | F3:4 | C3:2 G3:2 | C3:4`,
  },
  {
    id: 'auld-lang-syne',
    title: 'Auld Lang Syne',
    composer: 'Traditionell',
    difficulty: 2,
    bpm: 96,
    beatsPerBar: 4,
    right: `C4 | F4:1.5 F4:.5 F4 A4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 F4:.5 A4 C5 | D5:3 D5 |
            C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 D4:.5 D4 C4 | F4:3 D5 |
            C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 D5 | C5:1.5 A4:.5 A4 C5 | D5:3 D5 |
            C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 D4:.5 D4 C4 | F4:3`,
    left: `r | F3:4 | C3:4 | F3:4 | Bb2:4 | F3:4 | C3:4 | Bb2:2 C3:2 | F3:4 |
           F3:4 | C3:4 | F3:4 | Bb2:4 | F3:4 | C3:4 | Bb2:2 C3:2 | F3:3`,
  },
  {
    id: 'merry-christmas',
    title: 'We Wish You a Merry Christmas',
    composer: 'Traditionell',
    difficulty: 2,
    bpm: 130,
    beatsPerBar: 3,
    right: `D4 | G4 G4:.5 A4:.5 G4:.5 F#4:.5 | E4 E4 E4 | A4 A4:.5 B4:.5 A4:.5 G4:.5 | F#4 D4 D4 |
            B4 B4:.5 C5:.5 B4:.5 A4:.5 | G4 E4 D4:.5 D4:.5 | E4 A4 F#4 | G4:2 D4 |
            G4 G4 G4 | F#4:2 F#4 | G4 F#4 E4 | D4:2 A4 |
            B4 A4 G4 | D5 D4 D4:.5 D4:.5 | E4 A4 F#4 | G4:2`,
    left: `r | G3:3 | C3:3 | A2:3 | D3:3 | B2:3 | E3:3 | C3 D3:2 | G2:3 |
           G3:3 | D3:3 | A2:3 | D3:3 | G2:3 | D3:3 | C3 D3:2 | G2:2`,
  },
  {
    id: 'deck-the-halls',
    title: 'Deck the Halls',
    composer: 'Traditionell',
    difficulty: 2,
    bpm: 130,
    beatsPerBar: 4,
    right: `G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4 B3 C4:2 |
            G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4 B3 C4:2 |
            D4:1.5 E4:.5 F4 D4 | E4:1.5 F4:.5 G4 D4 | E4:.5 F#4:.5 G4 A4:.5 B4:.5 C5 | B4 A4 G4:2 |
            G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 | E4 D4 C4:2`,
    left: `C3:4 | C3:4 | G2:2 C3:2 | G2:2 C3:2 | C3:4 | C3:4 | G2:2 C3:2 | G2:2 C3:2 |
           G2:4 | C3:4 | C3:4 | D3:2 G2:2 | C3:4 | C3:4 | F3:2 C3:2 | G2:2 C3:2`,
  },
  {
    id: 'greensleeves',
    title: 'Greensleeves',
    composer: 'Traditionell',
    difficulty: 2,
    bpm: 120,
    beatsPerBar: 3,
    right: `A4 | C5:2 D5 | E5:1.5 F5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 |
            C5:2 A4 | A4:1.5 G#4:.5 A4 | B4:2 G#4 | E4:2 A4 |
            C5:2 D5 | E5:1.5 F5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 |
            C5:1.5 B4:.5 A4 | G#4:1.5 F#4:.5 G#4 | A4:3 | A4:3 |
            G5:3 | G5:1.5 F#5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 |
            C5:2 A4 | A4:1.5 G#4:.5 A4 | B4:2 G#4 | E4:3 |
            G5:3 | G5:1.5 F#5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 |
            C5:1.5 B4:.5 A4 | G#4:1.5 F#4:.5 G#4 | A4:3 | A4:3`,
    left: `r | A2:3 | A2:3 | G2:3 | G2:3 | A2:3 | A2:3 | E3:3 | E3:3 |
           A2:3 | A2:3 | G2:3 | G2:3 | A2:3 | E3:3 | A2:3 | A2:3 |
           C3:3 | C3:3 | G2:3 | G2:3 | A2:3 | A2:3 | E3:3 | E3:3 |
           C3:3 | C3:3 | G2:3 | G2:3 | A2:3 | E3:3 | A2:3 | A2:3`,
  },
];
