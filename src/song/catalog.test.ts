import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addCatalogSong, searchCatalog, type CatalogSong } from './catalog';
import { CATALOG } from './catalog-songs';
import { importedEntries, type SongStorage, type StoredSong } from './library';
import { songFromMidi } from './midi';
import { handsIn } from './model';

const file = (id: string) => `public/songs/${id}.mid`;
const files = CATALOG.filter((s) => !s.arrangement);
const titles = (songs: CatalogSong[]) => songs.map((s) => s.title);

function memoryStorage(): SongStorage {
  const songs = new Map<string, StoredSong>();
  return {
    getAll: async () => [...songs.values()],
    put: async (s) => void songs.set(s.id, s),
    delete: async (id) => void songs.delete(id),
  };
}

describe('catalogue files', () => {
  it('has one file per song and no others', () => {
    expect(readdirSync('public/songs').sort()).toEqual(files.map((s) => `${s.id}.mid`).sort());
  });

  it.each(files)('$id is playable with both hands and has the right length', (song) => {
    expect(existsSync(file(song.id))).toBe(true);
    const parsed = songFromMidi(new Uint8Array(readFileSync(file(song.id))), song.title);
    expect(handsIn(parsed)).toEqual(['left', 'right']);
    expect(Math.round(parsed.duration)).toBe(song.seconds);
  });

  it.each([
    // The bass note that opens each of these bars, by bar number.
    ['fur-elise', { 2: 45, 3: 40, 8: 45, 10: 48, 11: 43, 17: 45 }],
    ['waltz-b-minor', { 1: 47, 3: 46, 4: 47 }],
    ['turkish-march', { 1: 57, 3: 57 }],
  ] as const)('%s has its bars where the bass falls', (id, bass) => {
    const { barStarts, title } = CATALOG.find((s) => s.id === id)!;
    const { notes, beats } = songFromMidi(new Uint8Array(readFileSync(file(id))), title, barStarts);
    for (const [bar, midi] of Object.entries(bass)) {
      const start = beats!.find((b) => b.bar === Number(bar))!.time;
      expect(notes.find((n) => Math.abs(n.time - start) < 0.01)?.midi, `bar ${bar}`).toBe(midi);
    }
  });
});

it('has unique ids', () => {
  expect(new Set(CATALOG.map((s) => s.id)).size).toBe(CATALOG.length);
});

describe('searchCatalog', () => {
  it('matches title and composer without case or accents', () => {
    expect(titles(searchCatalog('fur elise'))).toEqual(['Für Elise']);
    expect(titles(searchCatalog('SATIE 2'))).toEqual(['Gymnopédie nr 2']);
    expect(titles(searchCatalog('trolltag'))).toEqual(['Trolltåg']);
  });

  it('filters by level and returns everything for an empty search', () => {
    expect(searchCatalog(' ')).toHaveLength(CATALOG.length);
    expect(searchCatalog('', 1).every((s) => s.level === 1)).toBe(true);
    expect(searchCatalog('elise', 1)).toEqual([]);
  });
});

describe('addCatalogSong', () => {
  afterEach(() => vi.unstubAllGlobals());
  const song = CATALOG.find((s) => s.id === 'fur-elise')!;

  it('saves the song once, with the title and composer from the catalogue', async () => {
    vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(url.replace('/base/', 'public/songs/'))));
    const storage = memoryStorage();
    await addCatalogSong(storage, song, '/base/');
    await addCatalogSong(storage, song, '/base/');
    const entries = await importedEntries(storage);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ title: 'Für Elise', composer: 'Ludwig van Beethoven', source: 'imported' });
  });

  it('saves a song in the project\'s own notation without fetching anything', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('should not fetch')));
    const entry = await addCatalogSong(memoryStorage(), CATALOG.find((s) => s.id === 'amazing-grace')!);
    expect(entry.title).toBe('Amazing Grace');
    expect(handsIn(entry.song)).toEqual(['left', 'right']);
  });

  it('saves nothing when the file is missing', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
    const storage = memoryStorage();
    await expect(addCatalogSong(storage, song)).rejects.toThrow();
    expect(await storage.getAll()).toEqual([]);
  });
});
