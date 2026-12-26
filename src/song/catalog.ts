import { CATALOG } from './catalog-songs';
import { saveMidi, type LibraryEntry, type SongStorage } from './library';

export interface CatalogSong {
  /** Also the file name in `public/songs/`. */
  id: string;
  title: string;
  composer: string;
  /** 1 (easiest) to 3 (hardest). */
  level: 1 | 2 | 3;
  seconds: number;
  /**
   * Where bars start, in quarter notes, when they don't simply follow from the start of the file:
   * after a pickup and after shortened bars. Empty for a piece without steady bars.
   */
  barStarts?: readonly number[];
  /** Set when the file must be credited. */
  license?: { credit: string; name: string; url: string };
}

/** Id of the song once it is in the user's library. */
export const catalogEntryId = (song: CatalogSong): string => `catalog:${song.id}`;

/** Songs matching every word in the query, in title or composer. Ignores case and accents. */
export function searchCatalog(query: string, level?: number, songs = CATALOG): CatalogSong[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return songs.filter((s) => {
    const text = normalize(`${s.title} ${s.composer}`);
    return (!level || s.level === level) && words.every((w) => text.includes(w));
  });
}

/** Copies a catalogue song to the user's library. */
export async function addCatalogSong(
  storage: SongStorage,
  song: CatalogSong,
  baseUrl = `${import.meta.env.BASE_URL}songs/`,
): Promise<LibraryEntry> {
  const response = await fetch(`${baseUrl}${song.id}.mid`);
  if (!response.ok) throw new Error(`Could not load ${song.id}: ${response.status}`);
  const { title, composer, barStarts } = song;
  return saveMidi(storage, await response.arrayBuffer(), { id: catalogEntryId(song), title, composer, barStarts });
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
