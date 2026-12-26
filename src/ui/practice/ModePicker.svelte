<script lang="ts">
  import Icon from '../Icon.svelte';
  import { songModes, type SongMode } from './settings';

  interface Props {
    selected: SongMode;
    onPick: (mode: SongMode) => void;
  }

  let { selected, onPick }: Props = $props();
</script>

<div class="modes" role="group" aria-label="Läge">
  {#each songModes as m (m.value)}
    <button class:on={selected === m.value} aria-pressed={selected === m.value} onclick={() => onPick(m.value)}>
      <Icon name={m.value} size={30} />
      <span class="text">
        <span class="label">{m.label}</span>
        <span class="hint">{m.hint}</span>
      </span>
    </button>
  {/each}
</div>

<style>
  .modes {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    width: 100%;
  }
  button {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    min-height: 124px;
    padding: 16px 18px;
    border-radius: var(--radius);
    background: var(--raised-high);
    text-align: left;
    transition: transform 0.12s;
  }
  button.on {
    background: var(--ivory);
    color: var(--ink);
  }
  button:active {
    transform: scale(0.98);
  }
  .text {
    display: grid;
    gap: 2px;
  }
  .label {
    font-size: 1.25rem;
    font-weight: 650;
  }
  .hint {
    font-size: 0.9375rem;
    line-height: 1.3;
    color: var(--muted);
  }
  .on .hint {
    color: #4c5c56;
  }
  @media (max-width: 560px) {
    .modes {
      grid-template-columns: 1fr;
    }
    button {
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
      gap: 18px;
      min-height: 84px;
    }
  }
</style>
