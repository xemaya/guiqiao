// Dangers that live on their own once they have been let loose. Each has step(dt, g) -> false when it is over, and draw(b, g).
import { mark, missile, split, incoming } from './drawings/strikes.js';
import { clamp, lerp, hyp, PI, E, rnd, sign } from './util.js';
import { M } from './batch.js';
import { omen } from './combat/omens.js';
import { cutout } from './drawings/cutout.js';

const RED = [1, 0.12, 0.05, 1],
  PALE = [1, 0.9, 0.7, 1];
export class Fall {
  // an arrow on its way down; the ground says where
  constructor(x, y, wait, dmg, from) {
    Object.assign(this, { x, y, wait, dmg, from, t: 0, originMove: from?.move || from?.last });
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
        p.hurt(this.dmg, sign(p.x - this.x), this.from, true, false, this.originMove);
    }
    return k < 0.5;
  }

  draw(b) {
    const k = this.t - this.wait,
      u = clamp(this.t / this.wait);
    if (k < 0) {
      split(b, this.x, this.y, lerp(104, 69, u), u);
      b.seam(this.x, this.y, this.x, this.y + 465, 2.4, [1, 0.12, 0.05, 0.14 + 0.32 * u], M.FAN, 0);
      const y = this.y - k * 2600;
      if (y < this.y + 1050) missile(b, 'arrow', this.x, y, -PI / 2, 110);
    } else {
      const a = clamp((0.5 - k) * 5);
      missile(b, 'arrow', this.x, this.y - 4, -PI / 2 + 0.042 * Math.sin(k * 45) * a, 98, false, a);
      if (k < 0.24) mark(b, 'dust', this.x, this.y, 85, 51, 0, (1 - k / 0.24) * 0.85, 0, null, 0.12, 0.09);
    }
  }
}

export class Burst {
  // the ground opens: a tongue of lamp fire
  constructor(x, y, dmg, h = 210, w = 46, wait = 0.18, move = 'fire') {
    Object.assign(this, { x, y, dmg, h, w, wait, move, t: 0, s: rnd(9) });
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
      if (p.hurt(this.dmg, sign(p.x - this.x), null, true, false, this.move)) this.hit = 1;
    }
    return k < 0.4;
  }

  draw(b) {
    const k = this.t - this.wait;
    if (k < 0) {
      split(b, this.x, this.y, this.w * 2.4, clamp(this.t / this.wait));
      return;
    }
    // The damaging foot stays put. Each tongue tears off separately.
    const fade = 1 - E.in(clamp((k - 0.14) / 0.26));
    const rise = 0.5 + 0.5 * E.out(clamp(k / 0.085));
    const h = this.h * rise * fade;
    const l = Math.sin(this.s + k * 37);
    for (const d of [-1, 1]) {
      mark(
        b,
        'flareUp',
        this.x + d * this.w * 0.57,
        this.y + 4,
        d * this.w * (1.46 + 0.11 * l),
        h * (0.56 + d * 0.09 * l),
        -d * 0.15,
        0.79 * fade,
        0.34,
        null,
        0.5,
        0.045,
      );
    }
    mark(b, 'flareUp', this.x, this.y, this.w * 2.3, h, 0.04 * l, fade, 0.36, null, 0.5, 0.04);
    b.glow(this.x, this.y + h * 0.32, 69 * fade, RED, 0.26);
  }
}

export class Moth {
  // a red butterfly, or a petal off a sleeve, that has picked a side. A cut sends it back.
  constructor(x, y, a, v, dmg, from, o = {}) {
    this.originMove = from?.action || from?.move || from?.last;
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

  get reflectable() {
    return true;
  }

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
        if (this.petal && this.from.returnedPetal) this.from.returnedPetal(this);
        else if (this.from.bladeDamage) this.from.bladeDamage(14);
        else this.from.hurtBy?.(14);
        this.from.rig && (this.from.rig.flash = 0.06);
        this.from.poise += 0.35;
        g.fx.spark(this.x, this.y, rnd(6), 9, [0.6, 0.95, 1, 1], 700, 3);
        g.sfx('hit');
        return false;
      }
    } else {
      if (
        p.turningBlade &&
        p.t < p.atk.t1 + 0.05 &&
        hyp(this.x - p.x - p.f * 44, this.y - p.cy) < 118
      ) {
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
    if (this.petal) {
      const r = this.t * 5.5 + this.ph;
      cutout(b, 'festival', 'flower.peach', this.x, this.y, 49, 34 + 9 * Math.sin(r * 2), {
        angle: r,
        tint: this.back ? [0.46, 1.46, 1.8, 1] : [1, 1, 1, 1],
        e: this.back ? 0.42 : 0.065,
      });
    } else g.fx.butterfly(b, this.x, this.y, s, this.t * 19 + this.ph, clamp(this.vx * 0.0008, -0.6, 0.6), c, 1.5);
    if (this.t > (this.wait || 0))
      b.seam(
        this.x - this.vx * 0.09,
        this.y - this.vy * 0.09,
        this.x,
        this.y,
        5,
        [c[0], c[1], c[2], 0.6],
        M.TRACE,
        0.3,
      );
  }
}

export class Sent {
  // something thrown that is still his: white, and a cut sends it home. from.gotBack(this) is what it does to him there; paint(b, this) is what it looks like
  constructor(from, x, y, vx, vy, dmg, o = {}) {
    this.originMove = from?.action || from?.move || from?.last;
    Object.assign(this, { from, x, y, vx, vy, dmg, t: 0, r: 46, g: 0, life: 1.6, home: 1700, ...o });
  }

  get cy() {
    return this.y;
  }

  onParry(p, fine) {
    // A continuous flurry can brush aside a sealed edict. Sending
    // one back takes a fresh stroke, like meeting the drummer's ring.
    if (this.single && p && !fine && !p.fine) {
      this.spent = true;
      this.life = 0;
      this.from.g.fx.ink(this.x, this.y, 4, 90);
      return;
    }
    this.back = true;
    this.t = 0;
  }

  step(dt, g) {
    this.t += dt;
    const o = this.from,
      p = g.player;
    if (this.back) {
      if (o.gone) return false;
      const dx = o.x - this.x,
        dy = o.cy - this.y,
        d = hyp(dx, dy) || 1;
      this.vx = (dx / d) * this.home;
      this.vy = (dy / d) * this.home;
      if (d < 70) {
        o.gotBack(this);
        return false;
      }
    } else {
      this.vy -= this.g * dt;
      if (!this.spent && hyp(p.x - this.x, (p.cy - this.y) * 0.6) < this.r) {
        const q = p.hurt(this.dmg, sign(this.vx), this, false);
        if (q === 'hit') return false;
        if (q === 'pass') this.spent = 1;
      }
      const f = this.g && g.level.floorAt(this.x, this.y + 30);
      if (this.g && f !== null && this.y < f + 16) {
        g.fx.dust(this.x, f, 4, 0);
        return false;
      }
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    return this.t < this.life;
  }

  draw(b, g) {
    this.paint(b, this);
    incoming(b, this, g?.player || this.from.g?.player);
  }
}

export class Ring {
  // 音环: a beat that runs along the ground, always at the same speed. It shows its light when it is LEAD away from her; one clean cut then sends it home.
  // Whoever hews about her blunts it, no more.
  // Low enough to be jumped over. Close to him there is a calm eye: a ring that starts with her inside it never bites.
  // from.gotBack(this) is what it does to him who beat it
  constructor(from, x, y, dir, v, dmg, o = {}) {
    this.originMove = from?.action || from?.move || from?.last;
    Object.assign(this, { from, x, y, dir, v, dmg, t: 0, h: 118, home: 1700, lead: 0.34, ...o });
    this.x0 = x;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  onParry(p, fine) {
    if (!fine) {
      this.spent = this.dull = 1;
      return;
    }
    this.back = true;
    this.t = 0;
  }

  step(dt, g) {
    this.t += dt;
    if (this.gone || this.dull) return false;
    const p = g.player,
      o = this.from,
      [a, b] = g.bounds();
    if (this.back) {
      this.x += (sign(o.x - this.x) || 1) * this.home * dt;
      if (Math.abs(o.x - this.x) < 60) {
        if (!o.gone && !o.over) o.gotBack(this);
        return false;
      }
      return this.t < 2;
    }
    const d = (p.x - this.x) * this.dir;
    if (this.calm === undefined) this.calm = d < this.v * this.lead + 40;
    const near = (d - 34) / clamp(this.v - p.vx * this.dir, this.v * 0.6, this.v * 2);
    if (!this.lit && !this.calm && d > 0 && near < this.lead) {
      this.lit = 1;
      g.sfx('glint');
      g.fx.glint(this.x, this.y + this.h * 0.55, PALE, 1.3, true);
    }
    this.x += this.dir * this.v * dt;
    if (!this.calm && !this.spent && Math.abs(p.x - this.x) < 34 && p.y < this.y + this.h * 0.72) {
      const q = p.hurt(this.dmg, this.dir, this, false);
      if (q === 'hit' || q === 'pass') this.spent = 1;
    }
    return this.x > a - 40 && this.x < b + 40;
  }

  // Keep the convex edge at the contact point. Its echo trails behind it.
  draw(b, g) {
    const room = (g || this.from.g).dream.id,
      sheet = room === 'four' ? 'festival' : room === 'kun' ? 'sky' : 'bronze',
      k = clamp(Math.abs(this.x - this.x0) / (this.v * this.lead)),
      f = this.back ? sign(this.from.x - this.x) : this.dir,
      alpha = this.calm ? 0.22 : this.spent ? 0.32 : 0.68 + 0.32 * k,
      h = this.h * (0.5 + 0.5 * k),
      y = this.y + 5 + h * 0.5,
      tint = this.back ? [0.32, 1.24, 1.8, 1] : this.lit ? [0.94, 1.16, 1.61, 1] : [1, 0.93, 0.89, 1],
      angle = (-f * PI) / 2;
    cutout(b, sheet, 'bell.wave', this.x - f * 29, y, h, 65, { alpha, angle, tint, e: this.lit ? 0.42 : 0.14 });
    if (this.calm || this.spent) return;
    // This is a parry, unlike the circling halo of a projectile.
    if (this.lit && !this.back) omen(b, 'pearl', this.x, y, 107, 49, 0.93, 0.21);
    cutout(b, sheet, 'bell.wave', this.x - f * (42 + 6 * Math.sin(this.t * 13)), y, h * 0.96, 43, {
      alpha: 0.4 * k,
      angle,
      tint,
      e: 0.17,
    });
    b.glow(this.x, this.y + 9, 52, tint, 0.44 * k);
  }
}
