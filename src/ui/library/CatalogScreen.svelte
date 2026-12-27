<script lang="ts">
  import { onMount } from 'svelte';
  import { Audition } from '../../audio/audition';
  import type { Piano } from '../../audio/piano';
  import { onHidden } from '../../platform/visibility';
  import {
    addCatalogSong,
    catalogEntryId,
    loadCatalogSong,
    searchCatalog,
    type CatalogSong,
    type Genre,
  } from '../../song/catalog';
  import { importedEntries, type LibraryEntry, type SongStorage } from '../../song/library';
  import { formatTime } from '../format';
  import Icon from '../Icon.svelte';

  interface Props {
    storage: SongStorage;
    piano: Piano;
    onselect: (entry: LibraryEntry) => void;
    onExit: () => void;
  }
  const { storage, piano, onselect, onExit }: Props = $props();

  const LEVELS = [
    { value: undefined, name: 'Alla' },
    { value: 1, name: 'Lättare' },
    { value: 2, name: 'Medel' },
    { value: 3, name: 'Svårare' },
  ];
  const GENRES: { value: Genre; name: string }[] = [
    { value: 'familiar', name: 'Kända melodier' },
    { value: 'swedish', name: 'Svenska låtar' },
    { value: 'ragtime', name: 'Ragtime och marsch' },
    { value: 'classical', name: 'Klassiskt' },
  ];
  let query = $state('');
  let level = $state<number>();
  let added = $state<Record<string, LibraryEntry>>({});
  let adding = $state<string>();
  let failed = $state<{ id: string; message: string }>();
  /** The song being listened to; no time until its sound is ready. */
  let listening = $state<{ id: string; time?: number }>();
  const songs = $derived(searchCatalog(query, level));
  const groups = $derived(
    GENRES.map((g) => ({ ...g, songs: songs.filter((s) => s.genre === g.value) })).filter((g) => g.songs.length),
  );

  // The piano belongs to the app and never changes.
  // svelte-ignore state_referenced_locally
  const audition = new Audition(piano);
  onMount(() => {
    const stopWatching = onHidden(stopListening);
    return () => {
      stopWatching();
      stopListening();
    };
  });

  $effect(() => {
    importedEntries(storage).then(
      (entries) => (added = { ...Object.fromEntries(entries.map((e) => [e.id, e])), ...added }),
      () => {},
    );
  });

  async function add(song: CatalogSong) {
    adding = song.id;
    failed = undefined;
    try {
      const entry = await addCatalogSong(storage, song);
      added[entry.id] = entry;
    } catch {
      failed = { id: song.id, message: 'Låten kunde inte läggas till. Försök igen.' };
    }
    adding = undefined;
  }

  function stopListening() {
    if (!listening) return;
    listening = undefined;
    audition.stop();
  }

  async function listen(song: CatalogSong) {
    const { id } = song;
    failed = undefined;
    listening = { id };
    try {
      const ended = await audition.play(() => loadCatalogSong(song), (time) => (listening = { id, time }));
      if (ended) listening = undefined;
    } catch {
      listening = undefined;
      failed = { id, message: 'Låten kunde inte spelas upp. Försök igen.' };
    }
  }
</script>

<main>
  <header>
    <button class="round-button" onclick={onExit} aria-label="Tillbaka"><Icon name="back" /></button>
    <h1>Hitta fler låtar</h1>
  </header>

  <label class="search">
    <Icon name="search" />
    <input type="search" bind:value={query} placeholder="Sök låt eller kompositör" aria-label="Sök låt eller kompositör" />
  </label>
  <div class="levels" role="group" aria-label="Svårighetsgrad">
    {#each LEVELS as l (l.name)}
      <button aria-pressed={level === l.value} onclick={() => (level = l.value)}>{l.name}</button>
    {/each}
  </div>

  {#each groups as group (group.value)}
    <h2>{group.name}</h2>
    <ul>
      {#each group.songs as song (song.id)}
        {@const entry = added[catalogEntryId(song)]}
        {@const heard = listening?.id === song.id ? listening : undefined}
        <li>
          <button
            class="round-button"
            class:primary={heard}
            onclick={() => (heard ? stopListening() : listen(song))}
            aria-label="{heard ? 'Sluta lyssna' : 'Lyssna'} på {song.title}"
          >
            <Icon name={heard ? 'stop' : 'listen'} />
          </button>
          <div class="text">
            <span class="title">{song.title}</span>
            <span class="meta">
              {song.composer}, {heard?.time === undefined ? '' : `${formatTime(heard.time)} av `}{formatTime(song.seconds)}
            </span>
            {#if song.license}
              <span class="meta credit">
                Noter: {song.license.credit},
                <a href={song.license.url} target="_blank" rel="noreferrer">{song.license.name}</a>
              </span>
            {/if}
            {#if failed?.id === song.id}<span class="error" role="alert">{failed.message}</span>{/if}
          </div>
          {#if entry}
            <button class="button primary" onclick={() => onselect(entry)} aria-label="Spela {song.title}">Spela</button>
          {:else}
            <button
              class="button"
              disabled={adding !== undefined}
              onclick={() => add(song)}
              aria-label="Lägg till {song.title}">Lägg till</button
            >
          {/if}
        </li>
      {/each}
    </ul>
  {:else}
    <p class="empty">Ingen låt matchar. Prova ett annat ord eller en annan svårighetsgrad.</p>
  {/each}
  <p class="meta">
    De klassiska och svenska låtarna och ragtime kommer från <a href="https://www.mutopiaproject.org/" target="_blank" rel="noreferrer">Mutopia Project</a>.
  </p>
</main>

<style>
  main {
    max-width: 48rem;
    margin: 0 auto;
    padding: calc(env(safe-area-inset-top) + clamp(1.5rem, 5vw, 3.5rem))
      calc(env(safe-area-inset-right) + clamp(1.25rem, 4vw, 3rem)) 4rem
      calc(env(safe-area-inset-left) + clamp(1.25rem, 4vw, 3rem));
  }
  header {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  h1 {
    margin: 0;
    font: 500 clamp(1.75rem, 5vw, 2.75rem) / 1.05 var(--font-title);
    letter-spacing: -0.02em;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    height: 52px;
    margin: 1.75rem 0 1rem;
    padding: 0 1.1rem;
    border-radius: 26px;
    background: var(--raised);
    color: var(--muted);
  }
  .search:focus-within {
    outline: 2px solid var(--ivory);
  }
  .search input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ivory);
    font-size: 1.0625rem;
  }
  .search input::placeholder {
    color: var(--muted);
  }
  .levels {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .levels button {
    min-height: 48px;
    padding: 0 1.1rem;
    border-radius: 24px;
    box-shadow: inset 0 0 0 1.5px var(--line);
    font-weight: 600;
  }
  .levels button[aria-pressed='true'] {
    background: var(--ivory);
    color: var(--ink);
  }
  h2 {
    margin: 2rem 0 0.25rem;
    font-size: 1.125rem;
    font-weight: 600;
    color: var(--muted);
  }
  ul {
    list-style: none;
    margin: 0 0 1.25rem;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    padding: 0.6rem 0;
    border-bottom: 1px solid var(--line);
  }
  .text {
    flex: 1;
    display: grid;
    gap: 0.15rem;
    min-width: 0;
  }
  .title {
    font: 500 1.1875rem / 1.25 var(--font-title);
    overflow-wrap: anywhere;
  }
  .meta,
  .empty {
    font-variant-numeric: tabular-nums;
    font-size: 0.9375rem;
    line-height: 1.4;
    color: var(--muted);
  }
  .credit {
    font-size: 0.8125rem;
  }
  a {
    color: inherit;
  }
  .error {
    color: var(--danger);
  }
  li .button {
    flex: none;
    min-width: 7.5rem;
    padding: 0 1rem;
  }
  .button:disabled {
    cursor: default;
  }
</style>
