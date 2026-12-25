// Dangers that live on their own once they have been let loose. Each has step(dt, g) -> false when it is over, and draw(b, g).
import { clamp, lerp, hyp, PI, E, rnd, sign } from './util.js';
import { M } from './batch.js';

const RED = [1, 0.12, 0.05, 1],
  PALE = [1, 0.9, 0.7, 1];
export class Fall {
  // an arrow on its way down; the ground says where
  constructor(x, y, wait, dmg, from) {
    Object.assign(this, { x, y, wait, dmg, from, t: 0 });
  }

  step(dt, g) {
    this.t += dt;
    const p = g.player,
      k = this.t - this.wait;
    if (k > 0 && !this.hit) {
      this.hit = 1;
      g.fx.spark(this.x, this.y + 6, PI / 2, 7, [1, 0.7, 0.4, 1], 700, 0.7);
      g.fx.dust(this.x, this.y, 3, 0);
      g.sfx('bow');
      if (Math.abs(p.x - this.x) < 30 && p.y < this.y + 380 && p.y > this.y - 30)
        p.hurt(this.dmg, sign(p.x - this.x), this.from, true);
    }
    return k < 0.5;
  }

  draw(b) {
    const k = this.t - this.wait,
      u = clamp(this.t / this.wait);
    if (k < 0) {
      b.quad(this.x, this.y + 4, lerp(130, 50, u), 16, 0, RED, M.RING, 1.4, 0.4);
      b.seam(this.x, this.y, this.x, this.y + 520, 2.4, [1, 0.12, 0.05, 0.16 + 0.4 * u], M.SEAM, 0);
      const y = this.y + 60 + -k * 2600;
      if (y < this.y + 1100) {
        b.seam(this.x, y, this.x, y + 190, 6, [1, 0.2, 0.08, 0.9], M.SEAM, 0.8);
        b.quad(this.x, y, 4, 60, 0, [0.05, 0.02, 0.02, 1], M.GLOW, 0);
      }
    } else
      b.quad(
        this.x,
        this.y + 26,
        4,
        62,
        0.06 * Math.sin(k * 40) * (1 - k * 2),
        [0.06, 0.02, 0.02, clamp((0.5 - k) * 5)],
        M.GLOW,
        0,
      );
  }
}

export class Burst {
  // the ground opens: a tongue of lamp fire
  constructor(x, y, dmg, h = 210, w = 46, wait = 0.18) {
    Object.assign(this, { x, y, dmg, h, w, wait, t: 0, s: rnd(9) });
  }

  step(dt, g) {
    this.t += dt;
    const p = g.player,
      k = this.t - this.wait;
    if (k > 0 && !this.on) {
      this.on = 1;
      g.fx.dust(this.x, this.y, 5, 0, [0.9, 0.5, 0.25, 0.5]);
      g.fx.petals(this.x, this.y + 30, 4, RED, 380, 0.7);
      g.shake(3);
    }
    if (
      k > 0 &&
      k < 0.18 &&
      !this.hit &&
      Math.abs(p.x - this.x) < this.w &&
      p.y < this.y + this.h * 0.8 &&
      p.y > this.y - 40
    ) {
      if (p.hurt(this.dmg, sign(p.x - this.x), null, true)) this.hit = 1;
    }
    return k < 0.4;
  }

  draw(b) {
    const k = this.t - this.wait;
    if (k < 0) {
      b.quad(this.x, this.y + 4, this.w * 2.6, 18, 0, RED, M.RING, 1.6, 0.3);
      return;
    }
    const u = E.out(clamp(k / 0.09)) * (1 - E.in(clamp((k - 0.14) / 0.26))),
      h = this.h * u;
    for (let i = 0; i < 4; i++)
      b.quad(
        this.x + Math.sin(this.s + i * 2 + k * 30) * 7,
        this.y + h * (0.5 - i * 0.1),
        this.w * (2.1 - i * 0.35),
        h * (1.25 - i * 0.22),
        0,
        [1, 0.36 + i * 0.12, 0.1, 1],
        M.FLAME,
        2.6 - i * 0.3,
        this.s + i * 3,
      );
    b.glow(this.x, this.y + h * 0.4, 130 * u, RED, 0.5);
  }
}

export class Moth {
  // a red butterfly, or a petal off a sleeve, that has picked a side. A cut sends it back.
  constructor(x, y, a, v, dmg, from, o = {}) {
    Object.assign(this, {
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      v,
      dmg,
      from,
      t: 0,
      turn: 1.6,
      life: 3.2,
      ph: rnd(6),
      ...o,
    });
  }

  get cy() {
    return this.y;
  }

  get reflectable() { return true; }

  onParry() {
    this.back = 1;
  }

  step(dt, g) {
    this.t += dt;
    const p = g.player,
      tx = this.back ? this.from.x : p.x,
      ty = this.back ? this.from.cy : p.cy;
    if (this.t > (this.wait || 0) && (this.t < 1.7 || this.back)) {
      const a = Math.atan2(this.vy, this.vx),
        w = Math.atan2(ty - this.y, tx - this.x),
        d = Math.atan2(Math.sin(w - a), Math.cos(w - a)),
        n = a + clamp(d, -this.turn * dt * (this.back ? 5 : 1), this.turn * dt * (this.back ? 5 : 1)),
        v = this.back ? 1500 : this.v;
      this.vx = Math.cos(n) * v;
      this.vy = Math.sin(n) * v;
    }
    if (this.t > (this.wait || 0)) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
    const d = hyp(p.x - this.x, (p.cy - this.y) * 0.62);
    if (this.back) {
      if (this.from.over || this.from.hidden) return false;
      if (hyp(this.x - this.from.x, this.y - this.from.cy) < 70) {
        this.from.hurtBy && this.from.hurtBy(14);
        this.from.rig && (this.from.rig.flash = 0.06);
        this.from.poise += 0.35;
        g.fx.spark(this.x, this.y, rnd(6), 9, [0.6, 0.95, 1, 1], 700, 3);
        g.sfx('hit');
        return false;
      }
    } else {
      if (p.atk && p.atk.hits && !p.atk.committed && p.t < p.atk.t1 + 0.05 && hyp(this.x - p.x - p.f * 44, this.y - p.cy) < 118) {
        this.back = 1;
        g.combat.reflect(this);
        this.t = Math.max(this.t, 0.2);
        g.sfx('clang');
        g.stop(0.025);
        g.fx.spark(this.x, this.y, rnd(6), 8, PALE, 600, 3);
        return true;
      }
      if (d < 34) {
        const q = p.hurt(this.dmg, sign(this.vx), this, !this.petal, true);
        if (q === 'hit') {
          g.fx.petals(this.x, this.y, 5, RED, 260, 0.6);
          return false;
        }
        if (q === 'pass') return false;
      }
    }
    return this.t < this.life && this.y > -140;
  }

  draw(b, g) {
    const s = clamp(this.t * 5) * 25,
      c = this.back ? [0.35, 0.9, 1, 1] : this.petal ? PALE : RED;
    if (this.petal)
      b.quad(
        this.x,
        this.y,
        46,
        30,
        Math.atan2(this.vy, this.vx) + Math.sin(this.t * 16 + this.ph) * 0.5,
        this.back ? c : [1, 0.62, 0.66, 1],
        M.PETAL,
        0.12,
      );
    else g.fx.butterfly(b, this.x, this.y, s, this.t * 19 + this.ph, clamp(this.vx * 0.0008, -0.6, 0.6), c, 1.5);
    if (this.t > (this.wait || 0))
      b.seam(this.x - this.vx * 0.09, this.y - this.vy * 0.09, this.x, this.y, 5, [c[0], c[1], c[2], 0.6], M.SEAM, 0.3);
  }
}
