<script lang="ts">
  import { MAX_TEMPO, MIN_TEMPO } from '../../engine/practice';
  import type { Beat } from '../../song/model';
  import Icon, { type IconName } from '../Icon.svelte';
  import { LOOKAHEAD_RANGE, hasBeat, songModes, type HandChoice, type PracticeSettings } from './settings';

  interface Props {
    settings: PracticeSettings;
    /** The song has notes for both hands, so one can be chosen. */
    twoHands: boolean;
    /** The left hand plays chords that can be named. */
    hasChords: boolean;
    /** The song's beats, which the metronome follows. */
    beats: readonly Beat[] | undefined;
    looping: boolean;
    onToggleLoop: () => void;
    onClose: () => void;
  }

  let { settings = $bindable(), twoHands, hasChords, beats, looping, onToggleLoop, onClose }: Props = $props();

  const hasBeats = $derived(!!beats?.length);

  const hands: { value: HandChoice; label: string; icon: IconName }[] = [
    { value: 'left', label: 'Vänster', icon: 'hand-left' },
    { value: 'both', label: 'Båda', icon: 'hand-both' },
    { value: 'right', label: 'Höger', icon: 'hand-right' },
  ];

  /** Fills the slider up to its thumb. */
  const filled = (value: number, min: number, max: number) => `${((value - min) / (max - min)) * 100}%`;
</script>

<div class="panel" role="dialog" aria-label="Inställningar">
  <header>
    <h2>Inställningar</h2>
    <button class="round-button" onclick={onClose} aria-label="Stäng"><Icon name="close" /></button>
  </header>

  <fieldset>
    <legend>Läge</legend>
    <div class="segmented">
      {#each songModes as m (m.value)}
        <button
          class:on={settings.mode === m.value}
          aria-pressed={settings.mode === m.value}
          onclick={() => (settings.mode = m.value)}
        >
          {m.label}
        </button>
      {/each}
    </div>
  </fieldset>

  {#if twoHands}
    <fieldset>
      <legend>Hand</legend>
      <div class="segmented">
        {#each hands as h (h.value)}
          <button
            class="hand"
            class:on={settings.hand === h.value}
            aria-pressed={settings.hand === h.value}
            onclick={() => (settings.hand = h.value)}
          >
            <Icon name={h.icon} size={18} />
            {h.label}
          </button>
        {/each}
      </div>
    </fieldset>
  {/if}

  <label>
    <span class="name">Tempo <output>{Math.round(settings.tempo * 100)} %</output></span>
    <input
      type="range"
      min={MIN_TEMPO}
      max={MAX_TEMPO}
      step={0.05}
      bind:value={settings.tempo}
      style:--filled={filled(settings.tempo, MIN_TEMPO, MAX_TEMPO)}
    />
  </label>

  <label>
    <span class="name">Hur långt fram du ser <output>{settings.lookahead} s</output></span>
    <input
      type="range"
      min={LOOKAHEAD_RANGE.min}
      max={LOOKAHEAD_RANGE.max}
      step={LOOKAHEAD_RANGE.step}
      bind:value={settings.lookahead}
      style:--filled={filled(settings.lookahead, LOOKAHEAD_RANGE.min, LOOKAHEAD_RANGE.max)}
    />
  </label>

  {#if hasChords}
    <button
      class="toggle"
      role="switch"
      aria-checked={settings.chordNames}
      onclick={() => (settings.chordNames = !settings.chordNames)}
    >
      <Icon name="chord" />
      <span class="toggle-text">Visa ackordnamn</span>
      <span class="switch"></span>
    </button>
  {/if}
  <button
    class="toggle"
    role="switch"
    aria-checked={settings.metronome && hasBeats}
    disabled={!hasBeats}
    onclick={() => (settings.metronome = !settings.metronome)}
  >
    <Icon name="metronome" />
    <span class="toggle-text">
      Metronom
      {#if !beats}
        <span class="hint">Ta bort låten och lägg till den igen för att få takten</span>
      {:else if !hasBeats}
        <span class="hint">Låten har ingen fast takt</span>
      {:else if settings.metronome && !hasBeat(settings.mode)}
        <span class="hint">Hörs i Lyssna och Spela med</span>
      {/if}
    </span>
    <span class="switch"></span>
  </button>

  <button class="toggle" role="switch" aria-checked={looping} onclick={onToggleLoop}>
    <Icon name="loop" />
    <span class="toggle-text">
      Upprepa ett avsnitt
      {#if looping}<span class="hint">Dra i pinnarna högst upp</span>{/if}
    </span>
    <span class="switch"></span>
  </button>
</div>

<style>
  .panel {
    display: grid;
    align-content: start;
    gap: 18px;
    padding: 14px 20px 22px;
    background: var(--raised);
  }
  header {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h2 {
    margin: 0;
    font: 500 1.4375rem / 1.2 var(--font-title);
  }
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend,
  .name {
    display: flex;
    justify-content: space-between;
    width: 100%;
    padding: 0;
    margin-bottom: 8px;
    color: var(--muted);
  }
  output {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: var(--ivory);
  }
  .segmented {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    padding: 4px;
    border-radius: 14px;
    background: var(--room);
  }
  .segmented button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 48px;
    padding: 0 4px;
    border-radius: 10px;
    font-weight: 600;
  }
  .segmented .hand {
    flex-direction: column;
    gap: 4px;
    min-height: 58px;
  }
  .segmented button.on {
    background: var(--ivory);
    color: var(--ink);
  }
  input[type='range'] {
    appearance: none;
    display: block;
    width: 100%;
    height: 40px;
    margin: 0;
    background: linear-gradient(
        to right,
        var(--ivory) var(--filled),
        var(--line) var(--filled)
      )
      center / 100% 4px no-repeat;
    cursor: pointer;
  }
  input[type='range']::-webkit-slider-thumb {
    appearance: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--ivory);
  }
  input[type='range']::-moz-range-thumb {
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 50%;
    background: var(--ivory);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 56px;
    text-align: left;
    font-weight: 600;
  }
  .toggle:disabled {
    color: var(--muted);
  }
  .toggle-text {
    flex: 1;
    display: grid;
  }
  .hint {
    font-size: 0.875rem;
    font-weight: 400;
    color: var(--muted);
  }
  .switch {
    flex: none;
    width: 52px;
    height: 30px;
    border-radius: 15px;
    background: var(--room);
    box-shadow: inset 0 0 0 1.5px var(--muted);
    transition: background 0.15s;
  }
  .switch::after {
    content: '';
    display: block;
    width: 22px;
    height: 22px;
    margin: 4px;
    border-radius: 50%;
    background: var(--muted);
    transition: transform 0.15s;
  }
  [aria-checked='true'] .switch {
    background: var(--ivory);
    box-shadow: none;
  }
  [aria-checked='true'] .switch::after {
    background: var(--ink);
    transform: translateX(22px);
  }
  /* A phone held sideways: everything fits without scrolling. */
  @media (max-height: 520px) and (min-width: 600px) {
    .panel {
      grid-template-columns: 1fr 1fr;
      gap: 6px 28px;
      padding-block: 8px;
    }
    legend,
    .name {
      margin-bottom: 4px;
    }
    .segmented .hand {
      gap: 2px;
      min-height: 48px;
    }
    .toggle {
      min-height: 48px;
    }
  }
</style>
