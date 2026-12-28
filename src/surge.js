// 浪: one wave, as high as a house, that crosses the ground from one side to the other. Red: it cannot be turned, only gone through, against the way it runs.
// The ground on the side it comes from says so first; the wave itself shows its light when it is a third of a second away from her.
import { mark, split } from './drawings/strikes.js';
import { clamp, PI, rnd } from './util.js';
import { tide } from './drawings/marsh.js';
import { M } from './batch.js';

const RED = [1, 0.16, 0.07, 1],
  FOAM = [0.95, 0.98, 1, 1];

export class Surge {
  // dir: the way it runs; o.wait: how long only the ground says it. from.onFoiled(this): she has gone through it
  constructor(from, x, y, dir, o = {}) {
    Object.assign(this, {
      from,
      originMove: from?.action || from?.move || from?.last,
      x,
      y,
      dir,
      v: 1000,
      h: 190,
      w: 34,
      dmg: 13,
      wait: 0,
      lead: 0.34,
      tint: [0.32, 0.74, 0.92, 1],
      t: 0,
      k: 0,
      sd: rnd(9),
      ...o,
    });
    this.x0 = x;
    this.f = dir;
  }

  get cy() {
    return this.y + this.h * 0.45;
  }

  onFoiled() {
    this.met = 1;
    this.from.crest && this.from.crest(this);
  }

  // it falls together
  crash(g) {
    if (this.down) return;
    this.down = 0.001;
    g.sfx('splash');
    g.fx.petals(this.x, this.cy, 12, [FOAM, this.tint], 520, 0.4);
  }

  step(dt, g) {
    this.t += dt;
    if (this.gone) return false;
    if (this.t < this.wait) return;
    if (this.down) return (this.down += dt) < 0.4;
    this.k = clamp(this.k + dt * 7);
    const p = g.player,
      [a, c] = g.bounds(),
      d = (p.x - this.x) * this.dir,
      near = (d - this.w) / this.v;
    if (!this.lit && d > 0 && near < this.lead) {
      this.lit = 1;
      g.sfx('glint');
      g.fx.glint(this.x + this.dir * 20, this.y + this.h * 0.8, RED, 1.35);
    }
    this.x += this.dir * this.v * dt;
    if (!this.done && Math.abs(p.x - this.x) < this.w + 16 && p.y < this.y + this.h * 0.86) {
      const q = p.hurt(this.dmg, this.dir, this, true);
      if (q === 'hit' || q === 'pass') this.done = 1;
    }
    if (this.x < a - 260 || this.x > c + 260) return false;
  }

  draw(b) {
    const { x, y, dir: f, h, tint: c, t } = this;
    if (t < this.wait || this.k < 1) {
      // where it is going to come from
      const u = clamp(t / Math.max(this.wait, 0.01)),
        e = (0.4 + 0.6 * u) * (1 - this.k * 0.8);
      split(b, this.x0, y, 230, u, e);
      for (let i = 0; i < 3; i++) {
        const v = (t * 1.6 + i / 3) % 1;
        b.seam(
          this.x0 + f * v * 260,
          y + 8,
          this.x0 + f * (v * 260 + 70),
          y + 8,
          7,
          [1, 0.2, 0.08, e * Math.sin(v * PI)],
          M.SEAM,
          0.9,
        );
      }
      if (t < this.wait) return;
    }
    if (this.from.g?.level?.id === 'ze') return tide(b, this);
    const k = this.k * (this.down ? 1 - clamp(this.down / 0.4) : 1);
    const H = h * k,
      move = Math.sin(t * 16 + this.sd);
    // Contact remains under the forward curl. The second crest catches
    // up as it breaks, while the base spreads backwards on the floor.
    const w = Math.min(414, 186 + h * 0.71) * (this.down ? 1.15 : 1);
    mark(b, 'surge', x - f * 52, y, f * w * 0.84, H * 0.71, 0.035 * move, k * 0.64, 0.06, c, 0.78, 0.06);
    mark(b, 'surge', x, y, f * w, H * (1.12 + 0.04 * move), 0, clamp(k * 2), 0.12, null, 0.81, 0.065);
    mark(b, 'spray', x - f * 38, y + H * 0.26, f * 152, H * 0.7, -f * 0.13, k * 0.88, 0.09, null, 0.12, 0.09);
    mark(b, 'scarlet', x + f * 10, y + H * 0.48, H * 0.91, 17, -f * PI * 0.5, k * 0.89, 0.28);
  }
}
