import type { LoopRange, StepResult } from '../engine/practice';
import type { Beat, Hand, Note } from '../song/model';
import { isBlack, keyRangeFor, layoutKeys, noteName, type KeyRange, type KeyRect } from './keyboard';
import { loopLineAt, loopLines, type LoopLine } from './loop-lines';
import { Sparks } from './sparks';
import { theme } from './theme';
import { firstVisibleIndex, nextOnset, timeToY } from './timeline';

export interface RollFrame {
  /** Current song position in seconds. */
  time: number;
  /** Seconds of music visible above the hit line. */
  lookahead: number;
  /** Hands being practiced; other notes are drawn faded. */
  hands: readonly Hand[];
  /** MIDI numbers the player must play now (wait mode); emphasised on the keyboard. */
  expected?: readonly number[];
  /** MIDI numbers currently played by the player (touch or detected), marked on the keyboard. */
  pressed?: readonly number[];
  /** The player is being judged, so a played key that is not right is marked as wrong. */
  judged?: boolean;
  /** MIDI numbers just played correctly; flashed on the keyboard. */
  hit?: readonly number[];
  /** Practiced loop; its start and end are marked as lines across the roll. */
  loop?: LoopRange | null;
  /** Set while the loop can be changed: top of the free part of the roll, below the controls. */
  loopEditTop?: number;
  /** Width of a notch at the left edge, which the loop handles keep clear of. */
  insetLeft?: number;
  /** Step result per note, for hit/missed feedback. */
  resultOf?: (note: Note) => StepResult | undefined;
}

/** Share of the canvas height used by the keyboard. */
const KEYBOARD_RATIO = 0.24;
const MAX_KEYBOARD_PX = 170;
const BLACK_KEY_RATIO = 0.62;
const NOTE_RADIUS = 7;
const NOTE_GAP = 2;
const KEY_GAP = 0.75;
const KEY_RADIUS = 5;
const FELT_PX = 5;
/** Notes fade in over this distance from the top edge. */
const FADE_PX = 72;
const GLOW_BLUR = 18;
const MARKER_SIZE = 8;
/** Coloured front edge of the keys that come next. */
const NEXT_EDGE_PX = 9;
/** Longer steps than this are jumps in the song, not playing. */
const MAX_PLAY_STEP = 0.2;

/** Falling-note piano roll drawn on a 2D canvas. Call `draw` once per animation frame. */
export class RollRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private notes: readonly Note[] = [];
  /** Times at which a bar starts. */
  private bars: number[] = [];
  private maxDuration = 0;
  private range: KeyRange = keyRangeFor([]);
  private keys: KeyRect[] = [];
  private keyByMidi = new Map<number, KeyRect>();
  private fills!: { white: CanvasGradient; black: CanvasGradient; fade: CanvasGradient };
  /** Rightly played notes that sounded in the previous frame. */
  private glowing = new Set<Note>();
  private lastTime = 0;
  private cssWidth = 0;
  private cssHeight = 0;

  /** Without `sparks` (reduced motion) right notes only glow. */
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly sparks: Sparks | null,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not supported');
    this.ctx = ctx;
    this.relayout();
  }

  setSong(notes: readonly Note[], beats: readonly Beat[] = []): void {
    this.notes = notes;
    this.bars = beats.filter((b) => b.bar !== undefined).map((b) => b.time);
    this.maxDuration = notes.reduce((m, n) => Math.max(m, n.duration), 0);
    this.range = keyRangeFor(notes);
    this.relayout();
  }

  /** Match the backing store to the element's CSS size and device pixel ratio. */
  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void {
    this.cssWidth = cssWidth;
    this.cssHeight = cssHeight;
    this.canvas.width = Math.round(cssWidth * pixelRatio);
    this.canvas.height = Math.round(cssHeight * pixelRatio);
    this.ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    this.relayout();
  }

  /** Draws the frame; `dt` is the real time in seconds since the last one. */
  draw(frame: RollFrame, dt: number): void {
    const { ctx, cssWidth: w, cssHeight: h } = this;
    if (w === 0 || h === 0) return;
    const keyboardHeight = this.keyboardHeight();
    const hitY = h - keyboardHeight;

    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, w, h);
    this.drawLanes(hitY);
    this.drawBarLines(frame, hitY);
    const { sounding, lit, glowing } = this.drawNotes(frame, hitY);
    ctx.fillStyle = this.fills.fade;
    ctx.fillRect(0, 0, w, FADE_PX);
    const handles = this.loopLines(frame);
    if (handles) this.drawLoopEditor(handles, hitY);
    else if (frame.loop) this.drawLoop(frame, frame.loop, hitY);
    this.drawKeyboard(frame, hitY, keyboardHeight, sounding, lit);
    this.drawFlashes(hitY, lit);
    this.updateSparks(frame.time, dt, hitY, glowing);
    this.lastTime = frame.time;
  }

  /** Y of the hit line in CSS pixels. */
  hitLineY(): number {
    return this.cssHeight - this.keyboardHeight();
  }

  /** The loop line that can be dragged from a CSS-pixel point, if any. */
  loopLineAt(frame: RollFrame, x: number, y: number): LoopLine | null {
    const lines = this.loopLines(frame);
    return lines && loopLineAt(lines, x, y);
  }

  /** The draggable loop lines, or null when the loop cannot be changed now. */
  private loopLines({ time, lookahead, loop, loopEditTop: top, insetLeft: left = 0 }: RollFrame): LoopLine[] | null {
    if (!loop || top === undefined) return null;
    return loopLines({ time, lookahead, loop, top, left, hitY: this.hitLineY() });
  }

  /** MIDI number of the keyboard key at a CSS-pixel point, or null outside the keyboard. */
  keyAt(x: number, y: number): number | null {
    const top = this.cssHeight - this.keyboardHeight();
    if (y < top) return null;
    const blackBottom = top + this.keyboardHeight() * BLACK_KEY_RATIO;
    // Black keys sit on top, so they win where they overlap white keys.
    for (let i = this.keys.length - 1; i >= 0; i--) {
      const k = this.keys[i]!;
      if (k.black && y > blackBottom) continue;
      if (x >= k.x && x < k.x + k.width) return k.midi;
    }
    return null;
  }

  private keyboardHeight(): number {
    return Math.min(MAX_KEYBOARD_PX, this.cssHeight * KEYBOARD_RATIO);
  }

  private relayout(): void {
    this.keys = layoutKeys(this.range, this.cssWidth);
    this.keyByMidi = new Map(this.keys.map((k) => [k.midi, k]));
    const top = this.hitLineY();
    const height = this.keyboardHeight();
    this.fills = {
      white: this.shade(top, top + height, theme.whiteKey),
      black: this.shade(top, top + height * BLACK_KEY_RATIO, theme.blackKey),
      fade: this.shade(0, FADE_PX, [theme.background, `${theme.background}00`]),
    };
  }

  private shade(top: number, bottom: number, [from, to]: readonly [string, string]): CanvasGradient {
    const gradient = this.ctx.createLinearGradient(0, top, 0, bottom);
    gradient.addColorStop(0, from);
    gradient.addColorStop(1, to);
    return gradient;
  }

  private drawLanes(hitY: number): void {
    const { ctx } = this;
    for (const k of this.keys) {
      if (k.black) {
        ctx.fillStyle = theme.blackLane;
        ctx.fillRect(k.x, 0, k.width, hitY);
      } else if (k.midi % 12 === 0) {
        ctx.fillStyle = theme.octaveLine;
        ctx.fillRect(Math.round(k.x), 0, 1, hitY);
      }
    }
  }

  /** A thin line where each bar starts, behind the notes. */
  private drawBarLines({ time, lookahead }: RollFrame, hitY: number): void {
    const { ctx } = this;
    ctx.fillStyle = theme.barLine;
    for (const bar of this.bars) {
      if (bar <= time) continue;
      if (bar >= time + lookahead) break;
      ctx.fillRect(0, Math.round(timeToY(bar, time, lookahead, hitY)), this.cssWidth, 1);
    }
  }

  /** Draws visible notes; returns the keys sounding by hand, and the keys and notes sounding after being played right. */
  private drawNotes(
    frame: RollFrame,
    hitY: number,
  ): { sounding: Map<number, Hand>; lit: Set<number>; glowing: Set<Note> } {
    const { ctx, notes } = this;
    const { time, lookahead, hands } = frame;
    const until = time + lookahead;
    const sounding = new Map<number, Hand>();
    const lit = new Set<number>();
    const glowing = new Set<Note>();

    // Black-key notes last so they stay visible over adjacent white-key notes.
    for (const pass of [false, true]) {
      for (let i = firstVisibleIndex(notes, time, this.maxDuration); i < notes.length; i++) {
        const n = notes[i]!;
        if (n.time >= until) break;
        const end = n.time + n.duration;
        if (end <= time || isBlack(n.midi) !== pass) continue;
        const key = this.keyByMidi.get(n.midi);
        if (!key) continue;

        const practiced = hands.includes(n.hand);
        const active = n.time <= time;
        const result = practiced ? frame.resultOf?.(n) : undefined;
        const glows = active && result === 'hit';
        if (active && practiced) sounding.set(n.midi, n.hand);
        if (glows) {
          lit.add(n.midi);
          glowing.add(n);
        }

        const bottom = Math.min(hitY, timeToY(n.time, time, lookahead, hitY));
        const top = Math.max(0, timeToY(end, time, lookahead, hitY));
        const colors = theme.hand[n.hand];
        ctx.globalAlpha = !practiced ? theme.otherHandAlpha : result === 'missed' ? theme.missedAlpha : 1;
        ctx.fillStyle = result === 'hit' ? theme.hit : active ? colors.active : pass ? colors.sharp : colors.note;
        if (glows) {
          ctx.shadowColor = theme.glow;
          ctx.shadowBlur = GLOW_BLUR;
        }
        roundRect(ctx, key.x + NOTE_GAP, top, key.width - NOTE_GAP * 2, bottom - top - NOTE_GAP, NOTE_RADIUS);
        ctx.shadowBlur = 0;
        if (practiced) this.drawNoteName(n.midi, key, top, bottom);
      }
    }
    ctx.globalAlpha = 1;
    return { sounding, lit, glowing };
  }

  /** The note's name at its lower end, where it is read just before it is played. Left out where it does not fit. */
  private drawNoteName(midi: number, key: KeyRect, top: number, bottom: number): void {
    const { ctx } = this;
    const name = noteName(midi);
    const size = Math.min(15, (key.width - NOTE_GAP * 2) / (0.75 * name.length));
    if (size < 9 || bottom - top < size + 6) return;
    ctx.fillStyle = theme.noteLabel;
    ctx.font = `700 ${size}px ${theme.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(name, key.x + key.width / 2, bottom - 4);
  }

  /** A soft light where a rightly played note meets its key. */
  private drawFlashes(hitY: number, lit: Set<number>): void {
    const { ctx } = this;
    for (const midi of lit) {
      const key = this.keyByMidi.get(midi)!;
      const x = key.x + key.width / 2;
      const radius = Math.max(26, key.width * 1.3);
      const light = ctx.createRadialGradient(x, hitY, 0, x, hitY, radius);
      light.addColorStop(0, theme.flash);
      light.addColorStop(0.25, `${theme.hit}aa`);
      light.addColorStop(1, `${theme.hit}00`);
      ctx.fillStyle = light;
      ctx.fillRect(x - radius, hitY - radius, radius * 2, radius * 2);
    }
  }

  private updateSparks(time: number, dt: number, hitY: number, glowing: Set<Note>): void {
    const { sparks, ctx } = this;
    const step = time - this.lastTime;
    if (sparks) {
      for (const n of glowing) {
        const key = this.keyByMidi.get(n.midi)!;
        const x = key.x + key.width / 2;
        if (step > MAX_PLAY_STEP || step < 0) continue;
        if (!this.glowing.has(n)) sparks.burst(x, hitY, key.width);
        else if (step > 0) sparks.hold(x, hitY, key.width, dt);
      }
      sparks.update(dt);
      sparks.draw(ctx, theme.flash);
    }
    this.glowing = glowing;
  }

  /** Dashed lines where the loop starts and ends, so the stop is seen coming. */
  private drawLoop(frame: RollFrame, loop: LoopRange, hitY: number): void {
    const { ctx, cssWidth: w } = this;
    ctx.save();
    ctx.strokeStyle = theme.loop;
    ctx.fillStyle = theme.loop;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.font = `600 13px ${theme.font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    for (const [t, label] of [[loop.from, 'Start'], [loop.to, 'Stopp']] as const) {
      const y = timeToY(t, frame.time, frame.lookahead, hitY);
      if (y < 0 || y > hitY) continue;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.fillText(label, (frame.insetLeft ?? 0) + 8, y - 4);
    }
    ctx.restore();
  }

  /** Solid lines with handles to drag, and the notes outside the loop dimmed. */
  private drawLoopEditor(lines: readonly LoopLine[], hitY: number): void {
    const { ctx, cssWidth: w } = this;
    ctx.fillStyle = theme.outsideLoop;
    for (const { edge, y } of lines) {
      const end = Math.max(0, Math.min(hitY, y));
      if (edge === 'to') ctx.fillRect(0, 0, w, end);
      else ctx.fillRect(0, end, w, hitY - end);
    }
    for (const { edge, y, visible, handle: h } of lines) {
      const middle = h.y + h.height / 2;
      ctx.fillStyle = theme.loop;
      if (visible) ctx.fillRect(0, y - 1.5, w, 3);
      // A tab that grows out of the screen edge.
      ctx.beginPath();
      ctx.roundRect(0, h.y, h.x + h.width, h.height, [0, h.height / 2, h.height / 2, 0]);
      ctx.fill();
      ctx.fillStyle = theme.loopText;
      // Arrows for where the handle can go; only one when the line is further away in that direction.
      if (visible || y < h.y) this.drawArrow(h.x + 10, middle - 2, -1);
      if (visible || y > h.y) this.drawArrow(h.x + 10, middle + 2, 1);
      ctx.font = `700 13px ${theme.font}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(edge === 'from' ? 'Start' : 'Stopp', h.x + 18, middle + 1);
    }
  }

  /** Small triangle from `y`, pointing up (-1) or down (1). */
  private drawArrow(x: number, y: number, direction: 1 | -1): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x + 4, y);
    ctx.lineTo(x, y + 5 * direction);
    ctx.fill();
  }

  private drawKeyboard(frame: RollFrame, top: number, height: number, sounding: Map<number, Hand>, lit: Set<number>): void {
    const { ctx } = this;
    const hint = new Map<number, Hand>();
    for (const n of nextOnset(this.notes, frame.time, frame.hands)) {
      if (n.time - frame.time <= frame.lookahead) hint.set(n.midi, n.hand);
    }
    const expected = new Set(frame.expected ?? []);
    const pressed = new Set(frame.pressed ?? []);
    const hit = new Set(frame.hit ?? []);
    const blackHeight = height * BLACK_KEY_RATIO;

    ctx.fillStyle = theme.keyBed;
    ctx.fillRect(0, top, this.cssWidth, height);

    for (const k of this.keys) {
      const keyHeight = k.black ? blackHeight : height - 2;
      const paint = (fill: string | CanvasGradient) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.roundRect(k.x + KEY_GAP, top, k.width - KEY_GAP * 2, keyHeight, [0, 0, KEY_RADIUS, KEY_RADIUS]);
        ctx.fill();
      };
      paint(k.black ? this.fills.black : this.fills.white);

      const hand = sounding.get(k.midi) ?? hint.get(k.midi);
      const right = hit.has(k.midi) || lit.has(k.midi);
      const playNow = expected.has(k.midi) || sounding.has(k.midi);
      if (right) {
        ctx.shadowColor = theme.glow;
        ctx.shadowBlur = lit.has(k.midi) ? GLOW_BLUR : 0;
        paint(theme.hit);
      } else if (playNow) {
        paint(theme.hand[hand ?? 'right'].key);
      } else if (hand) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(k.x, top + keyHeight - NEXT_EDGE_PX, k.width, NEXT_EDGE_PX);
        ctx.clip();
        paint(theme.hand[hand].key);
        ctx.restore();
      }
      ctx.shadowBlur = 0;

      if (pressed.has(k.midi)) {
        const wrong = frame.judged && !right && !expected.has(k.midi);
        ctx.fillStyle = wrong ? theme.wrong : k.black && !right && !hand ? theme.pressedOnBlack : theme.pressed;
        const w = Math.min(k.width * 0.55, 18);
        const labelSpace = k.black && !playNow ? 14 : 34;
        roundRect(ctx, k.x + (k.width - w) / 2, top + keyHeight - MARKER_SIZE - labelSpace, w, MARKER_SIZE, MARKER_SIZE / 2);
      }
      const labelBottom = top + keyHeight - NEXT_EDGE_PX - 2;
      if (right || playNow) this.drawPlayLabel(k, labelBottom, right ? theme.noteLabel : theme.playLabel);
      else if (k.midi % 12 === 0) this.drawLabel(k, labelBottom);
    }

    ctx.fillStyle = theme.felt;
    ctx.fillRect(0, top, this.cssWidth, FELT_PX);
  }

  /** Large note name on a key to play now. */
  private drawPlayLabel(k: KeyRect, bottom: number, color: string): void {
    const { ctx } = this;
    const name = noteName(k.midi);
    const size = Math.min(20, k.width / (0.7 * name.length));
    if (size < 9) return;
    ctx.fillStyle = color;
    ctx.font = `700 ${size}px ${theme.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(name, k.x + k.width / 2, bottom);
  }

  /** Octave name on C keys (C4 = middle C) to help beginners find their place. */
  private drawLabel(k: KeyRect, bottom: number): void {
    const { ctx } = this;
    const size = Math.max(9, Math.min(14, k.width * 0.45));
    ctx.fillStyle = theme.keyLabel;
    ctx.font = `600 ${size}px ${theme.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`C${k.midi / 12 - 1}`, k.x + k.width / 2, bottom);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  if (w <= 0 || h <= 0) return;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  ctx.fill();
}
