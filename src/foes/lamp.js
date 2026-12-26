// An exploration lantern may pay back one actual crossing. Never a combat resource.
import { grant, inCombat } from '../combat/qi.js';
import { damp, rnd } from '../util.js';
import { M } from '../batch.js';
import { Foe } from './foe.js';

export class Lamp extends Foe {
  constructor(g, o) {
    super(g, o);
    this.lamp = true;
    this.w = 26;
    this.h = 58;
    this.y0 = this.y;
    this.x0 = this.x;
    this.off = 0;
    this.ph = rnd(6);
    this.k = 1;
  }

  get aim() {
    return this.off <= 0 && !inCombat(this.g, this.g.player);
  }

  onPass(p) {
    if (!this.aim) return;
    this.off = this.stay ? 2.6 : 3;
    if (p.dashing && p.dashCost) {
      grant(p, p.dashCost);
      p.dashCost = 0;
    }
    this.g.sfx('lamp');
    this.g.fx.petals(this.x, this.cy, 10, [1, 0.55, 0.15, 1], 300, 0.8);
    this.g.fx.ring(this.x, this.cy, 70, [1, 0.6, 0.2, 1], 1.8, 0.35);
    this.pop = 1;
  }

  onHit(a) {
    if (this.off > 0) return false;
    this.onPass(this.g.player);
    return true;
  }

  onCut() {
    return false;
  }

  update(dt) {
    this.t += dt;
    this.off -= dt;
    this.x = this.x0 + Math.sin(this.t * 0.5 + this.ph) * 14;
    this.y = this.y0 + Math.sin(this.t * 0.8 + this.ph) * 12;
    this.k = damp(this.k, this.off > 0 ? 0 : 1, this.off > 0 ? 16 : 5, dt);
  }

  draw(b) {
    const k = this.k,
      x = this.x,
      y = this.cy;
    if (k < 0.03) return;
    const w = 23 * k,
      h = 30 * k,
      sw = Math.sin(this.t * 1.1 + this.ph) * 0.08,
      c = Math.cos(sw),
      s = Math.sin(sw),
      at = (u, v) => [x + u * c - v * s, y + u * s + v * c];
    b.glow(x, y - 8 * k, 105 * k, [1, 0.5, 0.15, 1], 0.5);
    b.shape(
      [
        at(-w * 0.72, -h),
        at(w * 0.72, -h),
        at(w, -h * 0.1),
        at(w * 0.95, h * 0.55),
        at(w * 0.6, h * 0.95),
        at(0, h * 1.08),
        at(-w * 0.6, h * 0.95),
        at(-w * 0.95, h * 0.55),
        at(-w, -h * 0.1),
      ],
      [1, 0.46, 0.14, 1],
      M.PAPER,
      0.75 + Math.sin(this.t * 9) * 0.05,
      9 * k,
      x,
      y,
    );
    b.quad(x, y - h * 0.8, 20 * k, 26 * k, 0, [1, 0.7, 0.25, 1], M.FLAME, 2.2, this.ph);
    b.tube([at(-w * 0.72, -h), at(w * 0.72, -h)], [1.6, 1.6], [0.2, 0.06, 0.02, 1]);
  }

  overlay() {}
}
