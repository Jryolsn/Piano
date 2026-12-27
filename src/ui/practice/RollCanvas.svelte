<script lang="ts">
  import { onMount } from 'svelte';
  import { RollRenderer, type RollFrame } from '../../render/roll';
  import { Sparks } from '../../render/sparks';
  import type { LoopEdge } from '../../render/loop-lines';
  import { dragToSeconds, yToTime } from '../../render/timeline';
  import { isTap, TAP_MAX_DISTANCE } from './gestures';
  import { edgeLimits } from './loop';
  import type { Song } from '../../song/model';

  interface Props {
    song: Song;
    /** Name for screen readers. */
    label: string;
    /** Called once per animation frame with the elapsed seconds; returns what to draw. */
    frame: (dt: number) => RollFrame;
    onKeyDown?: (midi: number) => void;
    onKeyUp?: (midi: number) => void;
    /** Seconds visible above the hit line, which sets how far a drag moves the song. */
    lookahead: number;
    /** Short tap on the note area (above the keyboard); never fires for a drag or a long press. */
    onTap?: () => void;
    /** Dragging or wheeling over the note area: `start`, then `move` with the song seconds to shift by, then `end`. */
    onScrub?: (phase: 'start' | 'move' | 'end', seconds?: number) => void;
    /** Dragging a loop line to a song time. `reach` is the seconds within which it may snap; `scroll` moves the song along. */
    onLoopDrag?: (edge: LoopEdge, to: number, reach: number, scroll: number) => void;
  }

  let { song, label, frame, lookahead, onKeyDown, onKeyUp, onTap, onScrub, onLoopDrag }: Props = $props();
  /** Key held by each active pointer, so multi-touch chords work. */
  const held = new Map<number, number>();

  /** Wheel lines are converted to pixels with this factor. */
  const WHEEL_LINE_PX = 16;
  /** The wheel counts as released after this many ms without events. */
  const WHEEL_IDLE_MS = 180;

  /** A dragged loop line snaps to notes and bar lines this close. */
  const SNAP_PX = 8;
  /** Dragged this far past the edge of the roll, a loop line scrolls the song at full speed: one screen per second. */
  const SCROLL_PX = 80;

  interface Drag {
    id: number;
    startX: number;
    startY: number;
    lastY: number;
    startedAt: number;
    moved: boolean;
    /** The loop line taken hold of, and how far above the pointer it is. */
    line?: { edge: LoopEdge; offset: number };
  }

  /** The pointer dragging the note area or a loop line, if any. */
  let drag: Drag | null = null;
  /** What was last drawn. */
  let shown: RollFrame | undefined;
  /** The mouse is over a loop line. */
  let overLine = $state(false);
  let wheelTimer: ReturnType<typeof setTimeout> | undefined;

  function secondsFor(dy: number): number {
    return dragToSeconds(dy, lookahead, renderer?.hitLineY() ?? 0);
  }

  /** The loop line under the pointer, with its position on the canvas; a line out of sight is held by its handle. */
  function lineUnder(e: PointerEvent): Drag['line'] {
    const { left, top } = canvas.getBoundingClientRect();
    const line = shown && renderer?.loopLineAt(shown, e.clientX - left, e.clientY - top);
    if (!line) return undefined;
    const lineY = line.visible ? line.y : line.handle.y + line.handle.height / 2;
    return { edge: line.edge, offset: lineY - (e.clientY - top) };
  }

  /** Runs once per frame, so a line held past the edge of the roll keeps scrolling while the pointer is still. */
  function dragLine(dt: number) {
    if (!drag?.line || !drag.moved || !renderer || !shown?.loop || shown.loopEditTop === undefined) return;
    const { edge, offset } = drag.line;
    const { time, loop, lookahead, loopEditTop: top } = shown;
    const hitY = renderer.hitLineY();
    const wanted = drag.lastY - canvas.getBoundingClientRect().top + offset;
    const y = Math.max(top, Math.min(hitY, wanted));
    const to = yToTime(y, time, lookahead, hitY);
    const speed = Math.max(-1, Math.min(1, (y - wanted) / SCROLL_PX));
    const { min, max } = edgeLimits(loop, edge, song.duration);
    // Scrolling stops where the line does.
    const scroll =
      speed > 0 ? Math.max(0, Math.min(max - to, speed * lookahead * dt)) : Math.min(0, Math.max(min - to, speed * lookahead * dt));
    onLoopDrag?.(edge, to + scroll, dragToSeconds(SNAP_PX, lookahead, hitY), scroll);
  }

  function pointerDown(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    const midi = renderer?.keyAt(e.clientX - rect.left, e.clientY - rect.top);
    canvas.setPointerCapture(e.pointerId);
    if (midi == null) {
      drag ??= {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastY: e.clientY,
        startedAt: e.timeStamp,
        moved: false,
        line: lineUnder(e),
      };
      return;
    }
    held.set(e.pointerId, midi);
    onKeyDown?.(midi);
  }

  function pointerMove(e: PointerEvent) {
    if (!drag) overLine = e.pointerType === 'mouse' && !!lineUnder(e);
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < TAP_MAX_DISTANCE) return;
      drag.moved = true;
      if (!drag.line) onScrub?.('start');
    }
    if (!drag.line) onScrub?.('move', secondsFor(e.clientY - drag.lastY));
    drag.lastY = e.clientY;
  }

  function pointerUp(e: PointerEvent) {
    if (drag?.id === e.pointerId) {
      const { moved, line, startX, startY, startedAt } = drag;
      drag = null;
      if (moved) {
        if (!line) onScrub?.('end');
      }
      else if (e.type === 'pointerup' && isTap(e.clientX - startX, e.clientY - startY, e.timeStamp - startedAt)) onTap?.();
      return;
    }
    const midi = held.get(e.pointerId);
    if (midi == null) return;
    held.delete(e.pointerId);
    onKeyUp?.(midi);
  }

  /** Content follows the wheel: scrolling down moves the notes up, which is back in the song. */
  function wheel(e: WheelEvent) {
    if (drag?.line) return;
    if (wheelTimer === undefined) onScrub?.('start');
    else clearTimeout(wheelTimer);
    const px = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * WHEEL_LINE_PX : e.deltaY;
    onScrub?.('move', secondsFor(-px));
    wheelTimer = setTimeout(() => {
      wheelTimer = undefined;
      onScrub?.('end');
    }, WHEEL_IDLE_MS);
  }
  let canvas: HTMLCanvasElement;
  let renderer: RollRenderer | undefined;

  $effect(() => {
    renderer?.setSong(song.notes, song.beats);
  });

  onMount(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = new RollRenderer(canvas, reducedMotion ? null : new Sparks());
    renderer = r;
    r.setSong(song.notes, song.beats);

    const observer = new ResizeObserver(() => {
      r.resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1);
    });
    observer.observe(canvas);

    let last = performance.now();
    let raf = requestAnimationFrame(function loop(now) {
      // Clamp so a backgrounded tab does not jump the song forward.
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      dragLine(dt);
      shown = frame(dt);
      r.draw(shown, dt);
      raf = requestAnimationFrame(loop);
    });

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(wheelTimer);
      observer.disconnect();
    };
  });
</script>

<canvas
  class:over-line={overLine}
  bind:this={canvas}
  onpointerdown={pointerDown}
  onpointermove={pointerMove}
  onpointerup={pointerUp}
  onpointercancel={pointerUp}
  onwheel={wheel}
>{label}</canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
  }
  .over-line {
    cursor: ns-resize;
  }
</style>
