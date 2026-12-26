<script lang="ts">
  import {
    builtinEntries,
    importedEntries,
    importMidiFile,
    MAX_TITLE_LENGTH,
    renameImported,
    type LibraryEntry,
    type SongStorage,
  } from '../../song/library';
  import { MidiImportError } from '../../song/midi';
  import { handsIn } from '../../song/model';
  import { formatTime } from '../format';
  import Icon from '../Icon.svelte';
  import SongPreview from './SongPreview.svelte';

  interface Props {
    storage: SongStorage;
    onselect: (entry: LibraryEntry) => void;
    onfindmore: () => void;
  }
  const { storage, onselect, onfindmore }: Props = $props();

  const LEVELS = [
    { name: 'Lätt', test: (d: number) => d <= 1 },
    { name: 'Lite svårare', test: (d: number) => d === 2 },
    { name: 'Utmaning', test: (d: number) => d >= 3 },
  ];
  const builtin = builtinEntries();
  const levels = LEVELS.map((l) => ({
    name: l.name,
    entries: builtin.filter((e) => l.test(e.difficulty ?? 1)),
  })).filter((l) => l.entries.length);
  let imported = $state<LibraryEntry[]>([]);
  let error = $state('');
  let confirmDelete = $state<string>();
  let renaming = $state<{ id: string; title: string }>();
  let fileInput: HTMLInputElement;

  $effect(() => {
    importedEntries(storage).then(
      (entries) => (imported = entries),
      () => (error = 'Kunde inte läsa dina sparade låtar.'),
    );
  });

  async function onFiles(files: FileList | null) {
    error = '';
    for (const file of files ?? []) {
      try {
        const entry = await importMidiFile(storage, { name: file.name, data: await file.arrayBuffer() });
        imported = [entry, ...imported];
      } catch (e) {
        error =
          e instanceof MidiImportError
            ? `${file.name}: filen gick inte att läsa som MIDI.`
            : `${file.name}: kunde inte sparas.`;
      }
    }
    fileInput.value = '';
  }

  async function remove(id: string) {
    await storage.delete(id);
    imported = imported.filter((e) => e.id !== id);
    confirmDelete = undefined;
  }

  async function saveRename() {
    if (!renaming) return;
    const { id, title } = renaming;
    renaming = undefined;
    try {
      const updated = await renameImported(storage, id, title);
      if (updated) imported = imported.map((e) => (e.id === id ? updated : e));
    } catch {
      error = 'Kunde inte byta namn.';
    }
  }

  function focusSelect(input: HTMLInputElement) {
    input.focus();
    input.select();
  }

  function meta({ song }: LibraryEntry): string {
    const hands = handsIn(song);
    const handText = hands.length === 2 ? 'Båda händerna' : hands[0] === 'left' ? 'Vänster hand' : 'Höger hand';
    return `${handText}, ${formatTime(song.duration)}`;
  }
</script>

{#snippet card(entry: LibraryEntry)}
  <li>
    {#if renaming?.id === entry.id}
      <form onsubmit={(e) => (e.preventDefault(), saveRename())}>
        <input
          bind:value={renaming.title}
          use:focusSelect
          maxlength={MAX_TITLE_LENGTH}
          aria-label="Nytt namn"
          onkeydown={(e) => e.key === 'Escape' && (renaming = undefined)}
        />
        <div class="answers">
          <button class="button primary" type="submit">Spara</button>
          <button class="button" type="button" onclick={() => (renaming = undefined)}>Avbryt</button>
        </div>
      </form>
    {:else if confirmDelete === entry.id}
      <div class="confirm">
        <p>Ta bort {entry.title}?</p>
        <div class="answers">
          <button class="button primary" onclick={() => remove(entry.id)}>Ta bort</button>
          <button class="button" onclick={() => (confirmDelete = undefined)}>Behåll</button>
        </div>
      </div>
    {:else}
      <button class="song" onclick={() => onselect(entry)}>
        <span class="preview"><SongPreview song={entry.song} /></span>
        <span class="title">{entry.title}</span>
        {#if entry.composer}<span class="meta">{entry.composer}</span>{/if}
        <span class="meta">{meta(entry)}</span>
      </button>
      {#if entry.source === 'imported'}
        <div class="actions">
          <button
            class="round-button quiet"
            aria-label="Byt namn på {entry.title}"
            onclick={() => (renaming = { id: entry.id, title: entry.title })}
          >
            <Icon name="edit" size={22} />
          </button>
          <button
            class="round-button quiet"
            aria-label="Ta bort {entry.title}"
            onclick={() => (confirmDelete = entry.id)}
          >
            <Icon name="delete" size={22} />
          </button>
        </div>
      {/if}
    {/if}
  </li>
{/snippet}

{#snippet own()}
  <h2>Mina låtar</h2>
  <ul>
    {#each imported as entry (entry.id)}{@render card(entry)}{/each}
    <li class="add">
      <button onclick={() => fileInput.click()}>
        <Icon name="add" size={28} />
        <span class="add-title">Lägg till egen låt</span>
        <span class="meta">Välj en MIDI-fil</span>
      </button>
    </li>
  </ul>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
{/snippet}

<main>
  <header>
    <h1>Välj en låt</h1>
    <button class="button" onclick={onfindmore}>Hitta fler låtar</button>
  </header>

  {#if imported.length}{@render own()}{/if}
  {#each levels as level (level.name)}
    <h2>{level.name}</h2>
    <ul>
      {#each level.entries as entry (entry.id)}{@render card(entry)}{/each}
    </ul>
  {/each}
  {#if !imported.length}{@render own()}{/if}

  <input
    bind:this={fileInput}
    type="file"
    accept=".mid,.midi,audio/midi,audio/x-midi"
    multiple
    hidden
    onchange={(e) => onFiles(e.currentTarget.files)}
  />
</main>

<style>
  main {
    max-width: 68rem;
    margin: 0 auto;
    padding: calc(env(safe-area-inset-top) + clamp(1.5rem, 5vw, 3.5rem))
      calc(env(safe-area-inset-right) + clamp(1.25rem, 4vw, 3rem)) 4rem
      calc(env(safe-area-inset-left) + clamp(1.25rem, 4vw, 3rem));
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  h1 {
    margin: 0;
    font: 500 clamp(2.25rem, 6vw, 3.5rem) / 1.05 var(--font-title);
    letter-spacing: -0.02em;
  }
  h2 {
    margin: 2.25rem 0 0.9rem;
    font-size: 1.125rem;
    font-weight: 600;
    color: var(--muted);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
  }
  li {
    position: relative;
    display: grid;
    min-height: 12.5rem;
    border-radius: var(--radius);
    background: var(--raised);
    transition: background 0.2s;
  }
  .song {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 1.4rem 1.25rem 1.1rem;
    border-radius: var(--radius);
    text-align: left;
  }
  .preview {
    height: 4rem;
    margin-bottom: auto;
    padding: 0 3px;
  }
  .title {
    margin: 1.25rem 0 0.3rem;
    font: 500 1.3125rem / 1.2 var(--font-title);
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }
  .meta {
    font-size: 0.9375rem;
    line-height: 1.4;
    color: var(--muted);
  }
  /* Beside the text, below the preview, so the song's own shape stays clear. */
  .actions {
    position: absolute;
    right: 0.4rem;
    bottom: 0.4rem;
    display: flex;
    gap: 0.5rem;
  }
  li:has(.actions) .song {
    padding-bottom: 3.75rem;
  }
  form,
  .confirm {
    display: grid;
    align-content: center;
    gap: 1rem;
    padding: 1.25rem;
  }
  .confirm p {
    margin: 0;
    font: 500 1.375rem / 1.2 var(--font-title);
    overflow-wrap: anywhere;
  }
  .answers {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }
  form input {
    min-width: 0;
    height: 52px;
    padding: 0 1rem;
    border: 1px solid var(--muted);
    border-radius: 12px;
    background: var(--room);
    font-size: 1.125rem;
  }
  .add {
    background: none;
    box-shadow: inset 0 0 0 1.5px var(--line);
  }
  .add button {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.3rem;
    border-radius: var(--radius);
  }
  .add-title {
    margin-top: 0.4rem;
    font-size: 1.0625rem;
    font-weight: 600;
  }
  .error {
    color: var(--danger);
  }
  @media (hover: hover) {
    li:has(.song:hover) {
      background: var(--raised-high);
    }
    .add:hover {
      background: var(--raised);
    }
  }
  @media (max-width: 44rem) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 34rem) {
    ul {
      grid-template-columns: 1fr;
    }
    li {
      min-height: 9rem;
    }
    .preview {
      height: 2.75rem;
    }
  }
</style>
