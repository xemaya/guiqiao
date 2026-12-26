// A standing figure gives way to wings, starting at her collar. The
// remaining ink stays in place while each butterfly takes its own path.
import { Batch } from '../../batch.js';
import { hash, smooth, clamp } from '../../util.js';
import { wing } from '../../opening/wings.js';
import { CYAN } from '../../player.js';

function flight(r, x, y, size, beat, tilt, bank, alpha = 1) {
  const [u, v] = r.cam.project(r, x, y);
  if (u < -0.08 || u > 1.08 || v < -0.08 || v > 1.08) return;
  const scale = r.cam.zoom * r.H / (2 * r.halfH);
  wing(r, u, 1 - v, size * scale, beat, tilt, bank, alpha, 0, false, true);
}

export function overTheLake(r, one) {
  if (!one?.on || !r.tex['opening/wing']) return;
  const { t, still, x, y, progress } = one;
  const near = Math.sin(progress * Math.PI);
  const beat = still ? 1.1 + Math.sin(t * 3) * 0.45 : t * 12;
  const tilt = still ? -0.28 : (one.returning ? 0.47 : -0.47) + Math.sin(t * 2.3) * 0.24;
  const alpha = one.returning ? smooth(0, 0.12, progress) * (1 - smooth(0.9, 1, progress)) : 1;
  flight(r, x, y, 44 + 35 * near, beat, tilt, Math.sin(t * 1.8) * 0.32, alpha);
}

export class Depart {
  constructor(g, draw, x, y, count) {
    this.g = g;
    this.t = 0;
    const b = new Batch(9000);
    draw(b);
    this.body = b.copy(0, b.n);
    this.x = x;
    this.y = y;
    this.wings = Array.from({ length: count }, (_, i) => {
      const z = hash(5.39 * i + 3);
      const dy = 143 * z - 64;
      // Sleeves billow left, the mask is to the right of the spine.
      const dx = 0.21 * dy + (hash(3.72 * i + 2) - 0.6) * (dy > 43 ? 25 : 94);
      return {
        x: x + dx, y: y + dy, delay: this.release(dx, dy),
        size: 20 + hash(i + 18) * 27, speed: 13 + hash(i + 33) * 7,
        climb: 70 + hash(i + 9) * 174, run: 271 + 213 * hash(8 * i),
        phase: hash(11.7 * i) * 6.28,
      };
    });
  }

  release(dx, dy) {
    const distance = Math.hypot(dx - 14, dy - 28);
    return 0.05 + 0.81 * clamp(distance / 111) + 0.065 * Math.sin(dx * 0.12 + dy * 0.17);
  }

  update(dt) {
    this.t += dt;
    if (this.t > 1.43) this.body = null;
  }

  draw(b) {
    if (!this.body) return;
    b.put(this.body, 0, 0, 0, 0, 0, (d, k) => {
      const t = this.t - this.release(d[k] - this.x, d[k + 1] - this.y);
      if (t <= 0) return;
      d[k + 9] *= 1 - smooth(0, 0.44, t);
      if (this.wings.length) d[k + 11] = Math.sin(Math.PI * clamp(t / 0.44)) * 0.37;
    });
  }

  travel(draw) {
    for (const a of this.wings) {
      const t = this.t - a.delay;
      if (t <= 0) continue;
      const lift = 1 - Math.exp(-2.25 * t);
      const sweep = t * t / (t + 0.82);
      const x = a.x + a.run * sweep + 72 * Math.sin(a.phase + 3.4 * t) * lift;
      const y = a.y + lift * (a.climb + Math.sin(a.phase + 5.6 * t) * 20) + 20 * sweep;
      const alpha = smooth(0, 0.13, t) * (1 - smooth(2.82, 3.58, this.t));
      draw(x, y, a.size, a.phase + t * a.speed, 0.42 + 0.38 * Math.sin(3.4 * t + a.phase), Math.sin(t * 3 + a.phase) * 0.57, alpha);
    }
  }

  front(b) {
    if (this.g.r.tex['opening/wing']) return;
    this.travel((x, y, size, phase, tilt, bank, alpha) =>
      this.g.fx.butterfly(b, x, y, size * 0.48, phase, tilt, [...CYAN.slice(0, 3), alpha], 0.3));
  }

  fore(r) {
    if (r.tex['opening/wing']) this.travel((...pose) => flight(r, ...pose));
  }
}
