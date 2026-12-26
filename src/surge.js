// 浪: one wave, as high as a house, that crosses the ground from one side to the other. Red: it cannot be turned, only gone through, against the way it runs.
// The ground on the side it comes from says so first; the wave itself shows its light when it is a third of a second away from her.
import { clamp, lerp, PI, rnd } from './util.js';
import { tide } from './drawings/marsh.js';
import { M } from './batch.js';

const RED = [1, 0.16, 0.07, 1],
  FOAM = [0.95, 0.98, 1, 1];

export class Surge {
  // dir: the way it runs; o.wait: how long only the ground says it. from.onFoiled(this): she has gone through it
  constructor(from, x, y, dir, o = {}) {
    Object.assign(this, {
      from,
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
      b.quad(this.x0, y + 5, 230, 26, 0, [RED[0], RED[1], RED[2], e], M.RING, 1.5, 0.4);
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
    const k = this.k * (this.down ? 1 - clamp(this.down / 0.4) : 1),
      H = h * k,
      fall = this.down ? 1.5 : 1,
      n = 12,
      front = [],
      rear = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        curl = Math.pow(u, 3) * 62;
      front.push([
        x + f * (26 - 34 * Math.sin(u * PI) + curl) * fall,
        y + u * H + Math.sin(u * 9 + t * 14 + this.sd) * 3,
      ]);
      rear.push([x - f * (150 * Math.pow(1 - u, 1.7) + 16 - curl * 0.55) * fall, y + u * H * 0.97]);
    }
    b.shape(
      [...front, ...rear.slice().reverse()],
      [c[0], c[1], c[2], 0.6 * k + 0.1],
      M.BODY,
      0.28,
      5,
      x - f * 14,
      y + H * 0.36,
    );
    for (let i = 0; i < 4; i++) {
      // the lines a painter puts into water
      const s = 0.18 + i * 0.2,
        P = front.map(([u, v], j) => [lerp(u, rear[j][0], s), lerp(v, rear[j][1], s)]);
      b.tube(
        P.slice(0, n - 1),
        Array.from({ length: n - 1 }, (_, j) => 1 + j * 0.12),
        [0.9, 0.99, 1, 0.5 * k],
        M.GLOW,
        0.3,
        0,
      );
    }
    b.tube(
      front,
      front.map((_, i) => 2.4 + i * 0.34),
      RED,
      M.GLOW,
      0.95,
      0,
    );
    const [tx, ty] = front[n];
    for (let i = 0; i < 7; i++)
      b.quad(
        tx - f * i * 9,
        ty - 5 + Math.sin(t * 12 + i * 2) * 6,
        26 - i,
        22 - i,
        i,
        [...FOAM.slice(0, 3), k],
        M.DISC,
        0.7,
      );
    b.glow(x, y + H * 0.7, 120, RED, 0.34 * k);
  }
}
