// 日晷和光桥. A dial stands in the river of gold. While a lamp hangs on it, its light lies on the water and carries; the shadows of its spokes do not.
// They come towards her, one after the other: 踩亮的，别踩黑的.
// The open centre travels with the lamp, the rim turns with the shadows.
import { clamp, damp, lerp, smooth } from '../../util.js';
import { cutout } from '../../drawings/cutout.js';
import { M } from '../../batch.js';
import { WATER } from '../../level.js';
import { paintPool } from '../../drawings/parts.js';

const BAR = 128, // how wide a shadow falls
  EVERY = 318, // from one to the next
  PACE = 84, // how fast they come
  R = 176; // of the dial
const LIGHT = [1, 0.8, 0.42, 1],
  DARK = [0.05, 0.09, 0.1, 1];

export class Sun {
  constructor(g, level) {
    this.g = g;
    [this.a, this.b] = level.river;
    this.x = (this.a + this.b) / 2;
    this.y = 430;
    this.t = 0;
    this.lit = 0; // the lamp hangs there and burns
    this.k = 0; // how far its light has come down, 0 to 1
    this.lamp = false;
    // the lit stretches between the shadows are the ground. They move, so nobody may ever wake on one
    const n = Math.ceil((this.b - this.a) / EVERY) + 1;
    this.steps = Array.from({ length: n }, () => ({
      x0: 0,
      x1: 0,
      y: 0,
      h: 12,
      t: 'bone',
      bare: true,
      hide: true,
      move: true,
      off: true,
    }));
    level.plats.push(...this.steps);
  }

  get hub() {
    return [this.x, this.y];
  }

  get whole() {
    return this.k > 0.98;
  }

  update(dt) {
    this.t += dt;
    this.lit = damp(this.lit, this.lamp ? 1 : 0, 4, dt);
    this.k = clamp(this.k + (this.lamp ? dt / 1.1 : -dt / 0.5));
    // where the shadows are: from the far bank to the near one. In between lies what carries
    const s = (this.t * PACE) % EVERY,
      edge = (i) => this.b + BAR - s - i * EVERY;
    this.steps.forEach((q, i) => {
      q.x1 = Math.min(this.b, i ? edge(i - 1) - BAR : this.b);
      q.x0 = Math.max(this.a, edge(i));
      q.off = !this.whole || q.x1 - q.x0 < 6;
    });
  }

  draw(b, x, hw) {
    const { a, b: end, t } = this;
    if (x + hw < a - 300 || x - hw > end + 300) return;
    // the river
    const n = Math.round((end - a) / 236),
      w = (end - a) / n;
    for (let i = 0; i < n; i++)
      paintPool(b, 'hot', a + w * (i + 0.5), WATER - 4 + Math.sin(t * 0.9 + i) * 1.5, {
        left: i > 0,
        right: i < n - 1,
      });
    const m = (a + end) / 2,
      l = end - a;
    b.quad(m, WATER - 60, l * 1.25, 250, 0, [1, 0.42, 0.08, 1], M.DISC, 0.42);
    b.quad(m, WATER - 24, l * 1.15, 110, 0, [1, 0.66, 0.2, 1], M.DISC, 0.38);
    for (let i = 0; i < 5; i++)
      b.glow(a + ((i + 0.5) * (end - a)) / 5, WATER, 210, [1, 0.5, 0.14, 1], 0.34 + 0.06 * Math.sin(t * 1.3 + i * 2));
    this.dial(b);
    if (this.k > 0.01) this.beams(b);
  }

  dial(b) {
    const { x, y, t } = this;
    const top = y - R + 17;
    cutout(b, 'carve', 'dial.stem', x, (top + WATER - 50) / 2, 101, top - WATER + 50);
    cutout(b, 'carve', 'dial.wheel', x, y, 2 * R, 2 * R, { angle: -t * 0.12, e: 0.05 * this.lit });
    if (this.lit > 0.02) {
      b.glow(x, y, 190, LIGHT, 0.5 * this.lit);
      b.glow(x, y, 60, [1, 0.92, 0.7, 1], 1.1 * this.lit);
    }
  }

  // every lit stretch hangs on the lamp by its own light, and what lies between is as black as the river lets it be
  beams(b) {
    const { x, y, k, a, b: end } = this,
      u = smooth(0, 1, k),
      down = (X) => [lerp(x, X, u), lerp(y, 0, u)];
    const L = this.steps.filter((q) => q.x1 > q.x0).sort((p, q) => p.x0 - q.x0);
    for (const q of L) {
      const w = (q.x1 - q.x0) / 2,
        m = (q.x0 + q.x1) / 2;
      b.tube([[x, y - 20], down(m)], [5, w * u], [1, 0.82, 0.46, 0.13 * this.lit], M.GLOW, 0.5, 0);
    }
    if (k < 0.6) return;
    const v = smooth(0.6, 1, k) * this.lit;
    b.tube(
      [
        [a, -9],
        [end, -9],
      ],
      [8, 8],
      [...DARK.slice(0, 3), 0.86 * v],
      M.BODY,
      0,
      0,
    );
    for (const q of L) {
      b.tube(
        [
          [q.x0, -8],
          [q.x1, -8],
        ],
        [8, 8],
        [1, 0.84, 0.5, 0.92 * v],
        M.GLOW,
        0.75,
        0,
      );
      b.tube(
        [
          [q.x0, -1],
          [q.x1, -1],
        ],
        [2, 2],
        [1, 0.97, 0.84, v],
        M.GLOW,
        1.5,
        0,
      );
      b.glow((q.x0 + q.x1) / 2, 0, (q.x1 - q.x0) * 0.6, LIGHT, 0.12 * v);
    }
  }
}
