// Anything that can be cut: the marks and cracks her blade leaves on it, how it notices her, how it falls and lands.
import { clamp, damp, PI, rnd, sign, chance, mix, inHull } from '../util.js';
import { Batch, M } from '../batch.js';

export const AMBER = [1, 0.45, 0.1, 1],
  RED = [1, 0.07, 0.03, 1],
  PALE = [1, 0.93, 0.78, 1],
  CRACK = [1, 0.66, 0.18, 1],
  HOT = [1, 0.3, 0.12, 1];
export class Foe {
  constructor(g, o) {
    this.g = g;
    this.rig = null;
    this.own = new Batch(o.big ? 9000 : 5200);
    this.w = 22;
    this.h = 150;
    this.f = -1;
    this.vx = 0;
    this.vy = 0;
    this.t = 0;
    this.st = 'calm';
    this.aware = 0;
    this.awake = false;
    this.ground = true;
    this.marks = [];
    this.cracks = [];
    this.stun = 0;
    this.cool = rnd(0.2, 0.9);
    this.home = o.x;
    this.hp = 40;
    this.heavy = false;
    this.gone = false;
    Object.assign(this, o);
    this.maxHp = this.hp;
    this.tag = o.tag;
  }

  get cx() {
    return this.x;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  // passing through leaves a mark and, if it is still dreaming, wakes nobody
  onPass(p, a) {
    this.marks.push({ a, x: rnd(-4, 4), y: rnd(-12, 12), t: 0 });
    if (this.marks.length > 9) this.marks.shift();
    this.g.sfx('mark');
    this.g.fx.petals(this.x, this.cy, 3, [0.6, 0.95, 1, 1], 160, 0.7);
    if (this.awake && !this.heavy && !this.boss) {
      this.stun = Math.max(this.stun, 0.32);
      if (this.st === 'wind') this.to('fight');
    }
    return true;
  }

  // 裂: every cut of hers leaves a crack; the sheathed blade breaks them all open at once
  crack(n = 1, dir = 1) {
    const max = this.boss ? 9 : 5;
    for (let i = 0; i < n; i++)
      this.cracks.push({
        x: rnd(-0.55, 0.55) * this.w,
        y: rnd(-0.22, 0.3) * this.h,
        a: rnd(-0.9, 0.9) + (chance(0.5) ? 0 : PI / 2.4),
        k: rnd(-14, 14),
        t: 0,
      });
    while (this.cracks.length > max) this.cracks.shift();
  }

  mend(dt) {
    for (const c of this.cracks) c.t += dt;
    const c = this.cracks;
    if (c.length && c[c.length - 1].t > 5) c.length = 0;
  }

  spend() {
    const C = this.cracks.splice(0),
      g = this.g;
    for (const c of C) {
      g.fx.spark(this.x + c.x, this.cy + c.y, c.a, 7, [1, 0.75, 0.3, 1], 1000, 3);
      g.fx.burst(this.x + c.x, this.cy + c.y, 60, [1, 0.62, 0.2, 1], 0.9, 0.16);
    }
    if (C.length > 2) g.sfx('hitBig');
    return C.length;
  }

  // is it really inside the closed ring, and not just touched by one of its seams?
  get ringed() {
    const q = this.g.seq;
    return !!(q && q.H && inHull(q.H, this.x, this.cy, -20));
  }

  // she has tried something that does not work on this one: say so at once, but not every time
  refuse(s, h = this.h + 60, every = 2.2) {
    const g = this.g;
    if (g.t < (this.saidAt || -9) + every) return;
    this.saidAt = g.t;
    g.popAt(this.x, this.y + h, s, { size: 6, color: '#f6f1e4', glow: '0 0 14px #000', life: 700 });
  }

  // something heavy has come down on this one. -> true if that was the end of it
  crush(src, a, dir) {
    return false;
  }

  to(st) {
    if (this.st === 'wind' || this.st === 'hit') this.g.combat.cancelWhite(this);
    this.st = st;
    this.t = 0;
  }

  wake(delay = 0) {
    if (this.awake || this.gone) return;
    this.awake = true;
    this.to('notice');
    this.t = -delay;
  }

  see(dt) {
    const p = this.g.player;
    if (p.dead) return;
    if (Math.abs(p.x - this.x) < 700 && this.g.block(this.x, p.x, this.y, 0) !== null) {
      this.aware = 0;
      return;
    }
    const dx = p.x - this.x,
      dy = p.cy - this.cy,
      d = Math.abs(dx);
    if (Math.sign(dx) === this.f && d < 430 && Math.abs(dy) < 130 && p.st !== 'dash')
      this.aware += dt * (d < 170 ? 4.5 : 1.7);
    else if (d < 58 && Math.abs(dy) < 90 && p.st !== 'dash' && p.st !== 'sheath') this.aware += dt * 1.4;
    else this.aware = Math.max(0, this.aware - dt * 0.8);
    if (this.aware >= 1) this.g.alarm(this);
  }

  base(dt) {
    this.t += dt;
    this.mend(dt);
    for (const m of this.marks) m.t += dt;
    if (
      !this.g.player.seams.length &&
      this.marks.length &&
      this.g.player.st !== 'sheath' &&
      this.g.player.st !== 'dash'
    )
      this.marks.length = 0;
    const r = this.rig;
    if (r) {
      r.flash = Math.max(0, (r.flash || 0) - dt);
      r.heat = damp(r.heat || 0, this.awake ? 1 : clamp(this.aware) * 0.6, 9, dt);
      r.hot = damp(r.hot || 0, 0, 5, dt);
    }
  }

  fallTo(dt, grav = 2600) {
    const o = this.y,
      ox = this.x;
    // sure: this one knows where the boards end, and is not carried over the edge by a rush of his own
    if (this.sure && this.ground && this.g.level.floorAt(ox + this.vx * dt + sign(this.vx) * 24, o + 14) === null)
      this.vx = 0;
    if (!this.ground) {
      this.vy -= grav * dt;
      this.y += this.vy * dt;
    }
    this.x += this.vx * dt;
    if (!this.boss) {
      const wx = this.g.block(ox, this.x, this.y, this.w);
      if (wx !== null) {
        this.x = wx;
        this.vx = 0;
      }
    }
    const [a, b] = this.g.bounds(this);
    this.x = clamp(this.x, a + 20, b - 20);
    const pl = this.g.level.floorAt(this.x, Math.max(o, this.y) + 10, 0, true);
    if (this.vy <= 0 && pl && this.y <= pl.y + (this.ground ? 12 : 0)) {
      const v = this.vy;
      this.y = pl.y;
      this.vy = 0;
      if (!this.ground) {
        this.ground = true;
        this.onLand && this.onLand(v);
      }
    } else if (this.ground && (!pl || this.y > pl.y + 12)) {
      this.ground = false;
    }
    if (this.y < this.g.level.deep) {
      this.dead();
    }
  }

  strike(box, dmg, red) {
    const p = this.g.player;
    if (Math.abs(p.x - box[0]) < box[2] + 14 && Math.abs(p.cy - box[1]) < box[3] + 56)
      return p.hurt(dmg, sign(p.x - this.x), this, red);
    return null;
  }

  glow(b) {
    const r = this.rig,
      h = r.heat,
      e = 0.42 + h * 0.3 + Math.sin(r.t * 13) * 0.03;
    const [x, y] = r.artHead || r.j.head;
    b.glow(x, y, 84 * r.S, mix(AMBER, RED, h), e * (r.lampOff ? 0.2 : 1));
  }

  // the pieces keep the painting, not the white of the blow
  repaint() {
    if (!this.rig || !this.rig.sheet) return;
    const r = this.rig,
      f = r.flash;
    this.own.reset();
    r.flash = 0;
    r.clean = true;
    r.draw(this.own);
    r.clean = false;
    r.flash = f;
  }
  glint(red, remaining = this.act?.wind - this.t) {
    const tracked=this.kind !== 'bow' && this.as !== 'bow';
    if(tracked) this.g.combat.signal(this, red, remaining > 0 ? remaining : 0.34);
    const t = this.rig.j.tip;
    this.g.sfx('glint');
    this.g.fx.glint(t[0], t[1], red ? RED : PALE, 1.25,tracked);
    this.rig.hot = 2;
  }

  dead() {
    this.gone = true;
  }

  ring(b) {
    for (const c of this.cracks) {
      const k = clamp(c.t * 12),
        L = (15 + this.h * 0.045) * k,
        w = 3.6 * (0.8 + 0.3 * Math.sin(this.g.t * 9 + c.k)) * clamp((5 - c.t) * 2),
        x = this.x + c.x,
        y = this.cy + c.y,
        co = Math.cos(c.a),
        si = Math.sin(c.a),
        mx = x - si * c.k * 0.4,
        my = y + co * c.k * 0.4;
      b.seam(x - co * L, y - si * L, mx, my, w, CRACK, M.SEAM, 0.9, 1, c.k);
      b.seam(mx, my, x + co * L, y + si * L, w, CRACK, M.SEAM, 0.9, 1, c.k + 1);
    }
    for (const m of this.marks) {
      const L = 46 + this.h * 0.22,
        k = clamp(m.t * 14),
        c = Math.cos(m.a),
        s = Math.sin(m.a),
        x = this.x + m.x,
        y = this.cy + m.y;
      b.seam(x - c * L * k, y - s * L * k, x + c * L * k, y + s * L * k, 7, [0.35, 0.95, 1, 1], M.SEAM, 0.5, 1, m.x);
    }
  }
}
