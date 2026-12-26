// 泡: slow, round, and it does not give up. It comes after her for as long as it holds, and goes through her dash and turns round. A cut in time sends it home.
// from.gotBack(this) is what it does to him who blew it.
import { clamp, damp, hyp, PI, rnd, sign, chance } from './util.js';
import { M } from './batch.js';

const PALE = [0.94, 0.98, 1, 1],
  BACK = [0.36, 0.92, 1, 1];

export class Bubble {
  constructor(from, x, y, o = {}) {
    Object.assign(this, {
      from,
      x,
      y,
      a: 0,
      v: 215,
      turn: 2.6,
      life: 4,
      dmg: 12,
      r: 31,
      wait: 0,
      home: 1250,
      t: 0,
      ph: rnd(9),
      k: 0,
      spent: 0,
      ...o,
    });
    this.vx = Math.cos(this.a) * this.v;
    this.vy = Math.sin(this.a) * this.v;
  }

  get cy() {
    return this.y;
  }

  get reflectable() {
    return !this.back;
  }

  onParry() {
    this.turnBack();
  }

  turnBack() {
    if (this.back) return;
    this.back = 1;
    this.t = 0;
    this.k = 1;
  }

  pop(g) {
    g.sfx('drip');
    g.fx.ring(this.x, this.y, this.r * 1.7, this.back ? BACK : PALE, 0.9, 0.25);
    g.fx.petals(this.x, this.y, 5, [PALE, BACK], 190, 0.4);
    this.gone = 1;
    return false;
  }

  step(dt, g) {
    if (this.gone) return false;
    this.t += dt;
    const p = g.player,
      o = this.from;
    if (this.back) {
      if (o.gone || o.over || this.t > 2.4) return this.pop(g);
      const [tx, ty] = o.mouth || [o.x, o.cy],
        d = hyp(tx - this.x, ty - this.y) || 1;
      this.vx = damp(this.vx, ((tx - this.x) / d) * this.home, 14, dt);
      this.vy = damp(this.vy, ((ty - this.y) / d) * this.home, 14, dt);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (d < 74) {
        o.gotBack(this);
        return this.pop(g);
      }
      return;
    }
    this.k = damp(this.k, 1, 6, dt);
    this.spent = Math.max(0, this.spent - dt);
    if (o.gone) return this.pop(g);
    if (this.t < this.wait) {
      this.x += this.vx * 0.35 * dt;
      this.y += this.vy * 0.35 * dt;
      return;
    }
    // it turns towards her, never quickly
    const a = Math.atan2(this.vy, this.vx),
      w = Math.atan2(p.cy - this.y, p.x - this.x),
      s = this.turn * dt,
      n = a + clamp(Math.atan2(Math.sin(w - a), Math.cos(w - a)), -s, s);
    this.vx = Math.cos(n) * this.v;
    this.vy = Math.sin(n) * this.v;
    this.x += this.vx * dt;
    this.y += this.vy * dt + Math.sin(this.t * 3 + this.ph) * 0.4;
    if (this.t > this.life + this.wait) return this.pop(g);
    // her blade
    if (
      p.atk &&
      p.atk.hits &&
      !p.atk.committed &&
      p.t < p.atk.t1 + 0.05 &&
      hyp(this.x - p.x - p.f * 44, this.y - p.cy) < 92 + this.r
    ) {
      this.turnBack();
      g.combat.reflect(this);
      g.sfx('clang');
      g.stop(0.025);
      g.fx.spark(this.x, this.y, rnd(6), 9, PALE, 600, 3);
      return;
    }
    if (!this.spent && hyp(p.x - this.x, (p.cy - this.y) * 0.62) < this.r + 8) {
      const q = p.hurt(this.dmg, sign(p.x - this.x || this.vx), this, false, true);
      if (q === 'hit') return this.pop(g);
      if (q === 'pass') this.spent = 0.45;
    }
  }

  draw(b) {
    if (this.gone) return;
    const late = clamp((this.t - this.wait - this.life + 0.9) / 0.9),
      c = this.back ? BACK : PALE,
      r = this.r * clamp(this.k) * (1 + 0.06 * Math.sin(this.t * 7 + this.ph) + late * 0.1 * Math.sin(this.t * 50));
    b.glow(this.x, this.y, r * 2.3, c, this.back ? 0.9 : 0.42);
    b.disc(this.x, this.y, r, [c[0] * 0.7, c[1] * 0.92, c[2], 0.3], M.GLOW, 0.35, 22);
    const P = Array.from({ length: 19 }, (_, i) => {
      const u = (i / 18) * PI * 2,
        q = r * (1 + 0.05 * Math.sin(u * 3 + this.t * 6 + this.ph));
      return [this.x + Math.cos(u) * q, this.y + Math.sin(u) * q];
    });
    b.tube(P, Array(19).fill(2.6), [c[0], c[1], c[2], 1], M.GLOW, 0.9, 0);
    b.quad(this.x - r * 0.36, this.y + r * 0.4, r * 0.55, r * 0.34, 0.6, [1, 1, 1, 0.95], M.DISC, 1.1);
  }
}
// a few of them for nobody, when something of foam falls apart
export const froth = (g, x, y, n = 8, c = PALE) => {
  for (let i = 0; i < n; i++)
    g.fx.add({
      x: x + rnd(-40, 40),
      y: y + rnd(-60, 60),
      vx: rnd(-70, 70),
      vy: rnd(40, 200),
      g: -60,
      drag: 1,
      life: rnd(0.5, 1.3),
      size: rnd(12, 34),
      c,
      m: M.RING,
      e: 0.6,
      u: 0.4,
    });
  if (chance(1)) g.sfx('splash');
};
