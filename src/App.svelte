<script lang="ts">
  import { Piano } from './audio/piano';
  import { connectBackButton } from './platform/back-button';
  import type { LibraryEntry } from './song/library';
  import { indexedDbStorage } from './song/storage';
  import { BackStack } from './ui/back-stack';
  import LibraryScreen from './ui/library/LibraryScreen.svelte';
  import PracticeScreen from './ui/practice/PracticeScreen.svelte';

  const storage = indexedDbStorage();
  const back = new BackStack();
  const piano = new Piano();
  // A failure is shown, and can be retried, when the sound is needed.
  piano.load().catch(() => {});
  let selected = $state<LibraryEntry>();
  let leaveSong = $state<() => void>();
  connectBackButton();

  function openSong(entry: LibraryEntry) {
    selected = entry;
    leaveSong = back.open(() => (selected = undefined));
  }
</script>

{#if selected}
  <PracticeScreen song={selected.song} composer={selected.composer} {piano} {back} onExit={leaveSong} />
{:else}
  <LibraryScreen {storage} onselect={openSong} />
{/if}
