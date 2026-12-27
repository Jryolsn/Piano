<script lang="ts" module>
  export type IconName =
    | 'back'
    | 'play'
    | 'stop'
    | 'settings'
    | 'loop'
    | 'chord'
    | 'metronome'
    | 'edit'
    | 'delete'
    | 'close'
    | 'add'
    | 'search'
    | 'listen'
    | 'along'
    | 'wait'
    | 'hand-left'
    | 'hand-right'
    | 'hand-both';
</script>

<script lang="ts">
  import { theme } from '../render/theme';

  interface Props {
    name: IconName;
    size?: number;
  }

  let { name, size = 24 }: Props = $props();
  const hand = $derived(name.startsWith('hand-') ? name.slice(5) : null);
</script>

{#if hand}
  <!-- A small keyboard; each half has the colour of that hand's notes on the board. -->
  <svg width={size * 1.4} height={size * 0.9} viewBox="0 0 28 18" aria-hidden="true">
    <path
      d="M4 1h10v16H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z"
      fill={theme.hand.left.note}
      opacity={hand === 'right' ? 0.25 : 1}
    />
    <path
      d="M14 1h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H14z"
      fill={theme.hand.right.note}
      opacity={hand === 'left' ? 0.25 : 1}
    />
    <path d="M7.5 1v16M20.5 1v16M14 1v16" stroke={theme.background} stroke-width="1.5" />
  </svg>
{:else}
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#if name === 'back'}
      <path d="M15 5l-7 7 7 7" />
    {:else if name === 'play'}
      <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
    {:else if name === 'stop'}
      <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" />
    {:else if name === 'settings'}
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.5" />
      <circle cx="8" cy="17" r="2.5" />
    {:else if name === 'loop'}
      <path d="M17 3l3.5 3.5L17 10" />
      <path d="M4 11V9.5A3 3 0 0 1 7 6.5h13.5" />
      <path d="M7 21l-3.5-3.5L7 14" />
      <path d="M20 13v1.5a3 3 0 0 1-3 3H3.5" />
    {:else if name === 'chord'}
      <path d="M15.5 17.5V3.5" />
      <ellipse cx="11.5" cy="18" rx="4" ry="2.6" />
      <ellipse cx="11.5" cy="12" rx="4" ry="2.6" />
      <ellipse cx="11.5" cy="6" rx="4" ry="2.6" />
    {:else if name === 'metronome'}
      <path d="M9.5 3.5h5l4 17h-13zM6.7 15.5h10.6M12 15.5l6.5-9" />
    {:else if name === 'edit'}
      <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" />
      <path d="M14.5 6.5l3 3" />
    {:else if name === 'delete'}
      <path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 11v5M13.5 11v5" />
    {:else if name === 'close'}
      <path d="M6 6l12 12M18 6L6 18" />
    {:else if name === 'add'}
      <path d="M12 5v14M5 12h14" />
    {:else if name === 'search'}
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5 5" />
    {:else if name === 'listen'}
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    {:else if name === 'along'}
      <path d="M9 17.5V6l9-2v11.5" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="15.5" cy="15.5" r="2.5" />
    {:else if name === 'wait'}
      <path d="M6.5 3.5h11M6.5 20.5h11M8 3.5c0 5 8 6 8 11v6M16 3.5c0 5-8 6-8 11v6" />
    {/if}
  </svg>
{/if}
