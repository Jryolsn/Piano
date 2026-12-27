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

  function focus(element: HTMLElement) {
    element.focus();
  }

  function focusSelect(input: HTMLInputElement) {
    input.focus();
    input.select();
  }

  function meta({ composer, song }: LibraryEntry): string {
    const hands = handsIn(song);
    // Most songs use both hands, so only one hand is worth a mention.
    const handText = hands.length === 2 ? '' : hands[0] === 'left' ? 'vänster hand' : 'höger hand';
    const text = [composer, handText, formatTime(song.duration)].filter(Boolean).join(', ');
    return text[0]!.toUpperCase() + text.slice(1);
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
    {:else}
      <button class="song" onclick={() => onselect(entry)}>
        <span class="preview"><SongPreview song={entry.song} /></span>
        <span class="text">
          <span class="title">{entry.title}</span>
          <span class="meta">{meta(entry)}</span>
        </span>
      </button>
      {#if confirmDelete === entry.id}
        <div class="confirm" role="group" aria-label="Ta bort {entry.title}?">
          <span>Ta bort låten?</span>
          <div class="answers">
            <button class="button primary" onclick={() => remove(entry.id)}>Ta bort</button>
            <button class="button" use:focus onclick={() => (confirmDelete = undefined)}>Behåll</button>
          </div>
        </div>
      {:else if entry.source === 'imported'}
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
        <Icon name="add" />
        <span class="text">
          <span class="add-title">Lägg till egen låt</span>
          <span class="meta">Välj en MIDI-fil</span>
        </span>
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
    font: 500 clamp(1.75rem, 6vw, 3.5rem) / 1.05 var(--font-title);
    letter-spacing: -0.02em;
  }
  header .button {
    padding: 0 1.1rem;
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
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6rem;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    min-height: 4.75rem;
    border-radius: var(--radius);
    background: var(--raised);
    transition: background 0.2s;
  }
  .song,
  .add button {
    flex: 1;
    align-self: stretch;
    display: flex;
    align-items: center;
    gap: 1rem;
    min-width: 0;
    padding: 0.7rem 1rem;
    border-radius: var(--radius);
    text-align: left;
  }
  .preview {
    flex: none;
    width: 4rem;
    height: 2rem;
  }
  .text {
    display: grid;
    gap: 0.15rem;
    min-width: 0;
  }
  .title {
    font: 500 1.125rem / 1.2 var(--font-title);
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }
  .meta {
    font-size: 0.875rem;
    line-height: 1.35;
    color: var(--muted);
  }
  .actions {
    display: flex;
    padding-right: 0.4rem;
  }
  /* A row of its own inside the card, so the song it is about stays in view. */
  .confirm {
    flex-basis: 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.6rem 1rem;
    padding: 0.2rem 1rem 0.9rem;
    font-weight: 600;
  }
  form {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    padding: 0.75rem;
  }
  .answers {
    display: flex;
    gap: 0.6rem;
  }
  li .button {
    min-height: 48px;
    padding: 0 1.25rem;
  }
  form input {
    flex: 1 1 10rem;
    min-width: 0;
    height: 48px;
    box-sizing: border-box;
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
  .add-title {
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
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
