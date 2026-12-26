interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
}

const BURST_COUNT = 16;
/** Sparks per second and key while a right note is held. */
const HOLD_RATE = 22;
const MAX_SPARKS = 240;
const GRAVITY = 420;

/** Sparks that fly up from the keys when the right note is played. Positions are CSS pixels. */
export class Sparks {
  private sparks: Spark[] = [];

  constructor(private readonly random: () => number = Math.random) {}

  get count(): number {
    return this.sparks.length;
  }

  /** A note was just hit. */
  burst(x: number, y: number, width: number): void {
    for (let i = 0; i < BURST_COUNT; i++) this.add(x, y, width, 1);
  }

  /** The hit note is still sounding. */
  hold(x: number, y: number, width: number, dt: number): void {
    if (this.random() < HOLD_RATE * dt) this.add(x, y, width, 0.6);
  }

  update(dt: number): void {
    for (const s of this.sparks) {
      s.age += dt;
      s.vy += GRAVITY * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    this.sparks = this.sparks.filter((s) => s.age < s.life);
  }

  draw(ctx: CanvasRenderingContext2D, color: string): void {
    ctx.fillStyle = color;
    for (const s of this.sparks) {
      const left = 1 - s.age / s.life;
      ctx.globalAlpha = left;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.4 + 0.6 * left), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private add(x: number, y: number, width: number, force: number): void {
    if (this.sparks.length >= MAX_SPARKS) return;
    const { random } = this;
    this.sparks.push({
      x: x + (random() - 0.5) * width * 0.7,
      y,
      vx: (random() - 0.5) * 190 * force,
      vy: -(90 + random() * 210) * force,
      size: 1.2 + random() * 1.8,
      age: 0,
      life: 0.4 + random() * 0.5,
    });
  }
}
