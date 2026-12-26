<script lang="ts">
  import type { LoopRange } from '../../engine/practice';
  import { dragLoopFrom, dragLoopTo } from './loop';
  import { formatTime } from '../format';

  interface Props {
    time: number;
    duration: number;
    loop: LoopRange | null;
    /** While the song plays the bar only shows progress; paused it can be dragged. */
    interactive: boolean;
    onSeek: (seconds: number) => void;
    onLoopChange: (loop: LoopRange) => void;
  }

  let { time, duration, loop, interactive, onSeek, onLoopChange }: Props = $props();

  type Pin = 'from' | 'to';

  let track: HTMLDivElement;
  /** What the active pointer drags: the position or a loop pin. */
  let dragging: 'seek' | Pin | null = null;

  const pct = (t: number) => (duration > 0 ? (t / duration) * 100 : 0);

  function timeAt(e: PointerEvent): number {
    const rect = track.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    return f * duration;
  }

  function down(e: PointerEvent, what: 'seek' | Pin) {
    e.stopPropagation();
    dragging = what;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (what === 'seek') onSeek(timeAt(e));
  }

  function move(e: PointerEvent) {
    if (!dragging) return;
    const t = timeAt(e);
    if (dragging === 'seek') onSeek(t);
    else movePin(dragging, t);
  }

  function movePin(pin: Pin, to: number) {
    if (loop) onLoopChange(pin === 'from' ? dragLoopFrom(loop, to) : dragLoopTo(loop, to, duration));
  }

  function up() {
    dragging = null;
  }

  /** Arrow keys move the position or a pin by a second, so the bar also works without touch. */
  function key(e: KeyboardEvent, moveBy: (seconds: number) => void) {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    moveBy(step);
  }
</script>

<div
  class="progress"
  class:interactive
  bind:this={track}
  role="slider"
  tabindex={interactive ? 0 : -1}
  aria-label="Position i låten"
  aria-valuemin={0}
  aria-valuemax={duration}
  aria-valuenow={time}
  aria-valuetext="{formatTime(time)} av {formatTime(duration)}"
  onpointerdown={(e) => down(e, 'seek')}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={up}
  onkeydown={(e) => key(e, (s) => onSeek(time + s))}
>
  <div class="rail"></div>
  <div class="fill" style:width="{pct(time)}%"></div>
  <div class="thumb" style:left="{pct(time)}%"></div>
  {#if loop}
    {#each [{ id: 'from', at: loop.from, name: 'Avsnittets start' }, { id: 'to', at: loop.to, name: 'Avsnittets slut' }] as const as pin (pin.id)}
      <div
        class="pin"
        style:left="{pct(pin.at)}%"
        role="slider"
        tabindex={interactive ? 0 : -1}
        aria-label={pin.name}
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={pin.at}
        aria-valuetext={formatTime(pin.at)}
        onpointerdown={(e) => down(e, pin.id)}
        onkeydown={(e) => key(e, (s) => movePin(pin.id, pin.at + s))}
      >
        <span class="label">{formatTime(pin.at)}</span>
        <span class="stick"></span>
      </div>
    {/each}
  {/if}
</div>

<style>
  .progress {
    position: relative;
    height: 40px;
    pointer-events: none;
    touch-action: none;
  }
  .progress.interactive {
    pointer-events: auto;
    cursor: pointer;
  }
  .rail,
  .fill {
    position: absolute;
    top: 30px;
    height: 4px;
    margin-top: -2px;
    border-radius: 2px;
  }
  .rail {
    left: 0;
    right: 0;
    background: rgb(244 238 224 / 0.2);
  }
  .fill {
    left: 0;
    background: var(--ivory);
  }
  .thumb {
    position: absolute;
    top: 30px;
    width: 16px;
    height: 16px;
    margin: -8px 0 0 -8px;
    border-radius: 50%;
    background: var(--ivory);
    transform: scale(0);
    transition: transform 0.15s;
  }
  .interactive .thumb {
    transform: none;
  }
  .progress:focus-visible {
    outline: none;
  }
  .progress:focus-visible .thumb {
    outline: 2px solid var(--ivory);
    outline-offset: 3px;
  }
  /* A thin pin with its time on top; the wide transparent box makes it easy to grab. */
  .pin {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 44px;
    margin-left: -22px;
    display: flex;
    flex-direction: column;
    align-items: center;
    cursor: ew-resize;
    touch-action: none;
  }
  .interactive .pin {
    pointer-events: auto;
  }
  .label {
    padding: 0 7px;
    border-radius: 9px;
    background: var(--ivory);
    color: var(--ink);
    font: 600 12px/18px var(--font-text);
    font-variant-numeric: tabular-nums;
  }
  .stick {
    flex: 1;
    width: 3px;
    border-radius: 0 0 2px 2px;
    background: var(--ivory);
  }
</style>
