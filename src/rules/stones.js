// 间: every great stone in the cook's dream has a joint that was always there, a thin gold line.
// Hitting the stone only rings it. A dash that goes in along the line comes out at the other end and costs no butterfly;
// when the blade goes home the stone comes apart along that line, and what is on top has to fall somewhere.
import { clamp, lerp, damp, PI, E, rnd, sign, hash, segBox, HAN } from '../util.js';
import { Batch, M, STRIDE } from '../batch.js';
import { cut, centre, shatter } from '../slice.js';
import { stamp, frameOf } from '../figure.js';
import { gapOf, lies, chord, joint } from '../gap.js';
import { Rule } from './rule.js';

const STONE = [0.62, 0.6, 0.54, 1],
  DUST = [0.86, 0.82, 0.72, 0.4],
  EDGE = [1, 0.82, 0.48, 1];
const MAX = 2600,
  scratch = new Batch(MAX * 3);
export class Thing {
  // k: wall (blocks the road), chime (hangs over it), floor (is the road; plat = its platform). x: middle, y: foot. gap: [right of the middle, above the foot, degrees]
  constructor(g, o) {
    Object.assign(this, {
      g,
      rule: null,
      k: 'wall',
      y: 0,
      w: 150,
      h: 720,
      t: rnd(9),
      show: 0,
      near: 0,
      sh: 0,
      open: false,
      P: [],
      cast: 'ding',
      n: 'slab',
      sway: 0,
      vs: 0,
      note: 0,
      ...o,
    });
    const a = (this.gap[2] * PI) / 180,
      B = this.box,
      [x, y, len] = chord(this.x + this.gap[0], this.y + this.gap[1], a, B[0], B[1], B[2], B[3]);
    this.q = gapOf(this, x, y, a, len);
    this.q.freeQi = !this.temp; // Structural traversals must always be reachable.
    if (this.k === 'floor') {
      this.plat = { x0: B[0], x1: B[2], y: B[3], h: this.h, thin: true, hide: true, t: 'bone' };
      g.level.plats.push(this.plat);
    }
    this.build();
  }

  get box() {
    return [this.x - this.w / 2, this.y, this.x + this.w / 2, this.y + this.h];
  }

  get wall() {
    return this.k === 'wall' && !this.open;
  }

  // the painted stone as triangles, parted by a hair along its joint
  build() {
    const b = scratch,
      B = this.box,
      f = frameOf(this.cast, this.n);
    b.reset();
    if (f) {
      const W = f.r[2],
        H = f.r[3],
        fl = this.flip ? -1 : 1;
      stamp(
        b,
        this.cast,
        this.n,
        (px, py) => [this.x + fl * (px / W - 0.5) * this.w * (this.pad || 1), B[3] - (py / H) * (B[3] - B[1])],
        { tint: this.tint },
      );
    } else {
      const nx = Math.max(1, Math.round(this.w / 60)),
        ny = Math.max(1, Math.round(this.h / 60));
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const x0 = lerp(B[0], B[2], i / nx),
            x1 = lerp(B[0], B[2], (i + 1) / nx),
            y0 = lerp(B[1], B[3], j / ny),
            y1 = lerp(B[1], B[3], (j + 1) / ny),
            k = 0.8 + 0.3 * hash(i * 3.1 + j * 7.7 + this.x);
          b.quad(
            (x0 + x1) / 2,
            (y0 + y1) / 2,
            x1 - x0,
            y1 - y0,
            0,
            [STONE[0] * k, STONE[1] * k, STONE[2] * k, 1],
            M.PAPER,
            0,
          );
        }
    }
    this.whole = b.copy(0, b.n);
    const q = this.q;
    this.half = cut(this.whole, q.x, q.y, q.a, [0, 0, 0, 0]);
    this.off = [-Math.sin(q.a), Math.cos(q.a)];
  }

  ring(v = 1) {
    const g = this.g;
    this.sh = Math.max(this.sh, v);
    this.show = 1.6;
    if (this.k === 'chime') this.vs += (g.player.x < this.x ? 1 : -1) * 0.5 * v;
    g.sfx('qing', this.note || Math.round(hash(this.x) * 5));
  }

  onBonk() {
    this.ring(1);
  }

  onThread(p) {
    this.held = 1;
    this.show = 2;
    this.ring(0.5);
  }

  update(dt, slow) {
    this.t += dt;
    this.show = Math.max(0, this.show - dt);
    this.sh = damp(this.sh, 0, 6, dt);
    this.vs += (-this.sway * 9 - this.vs * 0.9) * dt;
    this.sway += this.vs * dt;
    const p = this.g.player;
    this.near = damp(this.near, !this.open && Math.abs(p.x - this.x) < 560 ? 1 : 0, 4, dt);
    this.held = !this.open && p.seams.some((s) => lies(s, this.q)) ? 1 : 0;
    if (this.up !== undefined && this.up < 1) this.up = Math.min(1, this.up + dt * 5);
    if (this.temp && !this.open && (this.temp -= dt) <= 0) {
      this.open = true;
      this.up = undefined;
      this.P.push({ m: 'sink', v: this.whole, x: 0, y: 0, r: 0, t: 0.3 });
    }
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.come();
    }
    if (this.P.length) this.P = this.P.filter((q) => this.fall(q, dt) !== false);
  }

  // woken up further on: whatever stood behind her is already down
  settle() {
    if (this.open) return;
    const g = this.g;
    g.hush = true;
    this.part(1, 0.001);
    for (let i = 0; i < 260 && (this.wait > 0 || this.P.length); i++) {
      this.wait -= 1 / 60;
      if (!this.P.length) {
        this.come();
        this.wait = 0;
      }
      this.P = this.P.filter((q) => this.fall(q, 1 / 60) !== false);
      if (this.P.every((q) => q.m === 'lie')) break;
    }
    if (!this.bridge) this.P = [];
    g.hush = false;
    g.fx.clear();
    g.cam.sh = 0;
    g.stat.parted = 0;
  }

  stand() {
    this.open = false;
    this.wait = 0;
    this.P = [];
    this.up = 0;
    this.show = 1;
  }

  // ---- 解. dir: the way she went through. at: seconds before this one lets go
  part(dir = 1, at = 0) {
    this.open = true;
    this.dir = dir;
    this.wait = Math.max(0.001, at);
  }

  come() {
    if (this.temp && this.g.bossFoe && !this.g.bossFoe.over) this.dir = sign(this.g.bossFoe.x - this.x || this.dir);
    /* a stone he raised falls on him */ const g = this.g,
      q = this.q,
      H = cut(this.whole, q.x, q.y, q.a, EDGE),
      c = Math.cos(q.a),
      s = Math.sin(q.a);
    if (this.plat) this.plat.off = true;
    g.sfx('jie', this.note);
    g.fx.spark(q.x, q.y, q.a, 16, EDGE, 1300, 0.12);
    g.fx.spark(q.x, q.y, q.a + PI, 16, EDGE, 1300, 0.12);
    g.shake(5);
    this.g.stat.parted = (this.g.stat.parted || 0) + 1;
    if (H.length < 2) return;
    const [up, low] = H;
    let hit = new Set();
    if (this.k === 'wall') {
      const B = this.box,
        d = Math.abs(s) < 0.26 ? this.dir : s > 0 ? -1 : 1,
        y = q.y - (Math.abs(s) < 0.26 ? 0 : (this.w / 2) * Math.abs(s / c));
      this.P.push({
        m: 'slide',
        v: up,
        d,
        c: Math.abs(s) < 0.26 ? 0 : d * c,
        s: Math.abs(s) < 0.26 ? 0 : d * s,
        x: 0,
        y: 0,
        r: 0,
        u: 0,
        vu: 160,
        px: this.x + (d * this.w) / 2,
        py: y,
        H: B[3] - y,
        hit,
      });
      this.P.push({ m: 'sink', v: low, x: 0, y: 0, r: 0, t: 0 });
    } else if (this.k === 'chime')
      for (const [v, e] of [
        [up, 1],
        [low, -1],
      ]) {
        const [ox, oy] = centre(v);
        this.P.push({
          m: 'drop',
          v,
          ox,
          oy,
          x: 0,
          y: 0,
          r: 0,
          vx: this.off[0] * e * 70,
          vy: 40 * e,
          vr: -this.off[0] * e * 0.5,
          hit,
          ...span(v),
        });
      }
    else
      for (const [v, e] of [
        [up, -1],
        [low, 1],
      ]) {
        const S = span(v);
        this.P.push({
          m: 'hinge',
          v,
          ox: this.x + (e * this.w) / 2,
          oy: this.y + this.h,
          x: 0,
          y: 0,
          r: 0,
          e,
          t: 0,
          vr: 0,
          ...S,
        });
      }
    if (this.k === 'floor')
      for (const e of g.foes)
        if (
          !e.gone &&
          !e.lamp &&
          !e.boss &&
          e.x > this.x - this.w / 2 - 20 &&
          e.x < this.x + this.w / 2 + 20 &&
          Math.abs(e.y - this.y - this.h) < 20
        ) {
          e.ground = false;
          e.vy = -60;
          e.open ? e.open(1.8) : 0;
          e.fell = 1;
        }
  }

  crush(e, q) {
    if (q.hit.has(e) || e.gone || e.lamp || e.over || e.hidden) return;
    q.hit.add(e);
    this.rule.crushed(e, this);
  }

  fall(q, dt) {
    const g = this.g;
    if (q.m === 'slide') {
      // the top lets go along the joint, then goes over
      q.vu += 2600 * dt;
      const d = q.vu * dt;
      q.u += d;
      if (q.c || q.s) {
        q.x += q.c * d;
        q.y += q.s * d;
        q.px += q.c * d;
        q.py += q.s * d;
      }
      if (q.u > (q.c || q.s ? 96 : 26)) {
        q.m = 'topple';
        q.ox = q.px - q.x;
        q.oy = q.py - q.y;
        q.vr = 1.1;
        q.vy = q.s * q.vu * 0.5;
        q.th = 0;
      }
      return;
    }
    if (q.m === 'topple') {
      const fl = g.level.floorAt(q.px, q.py + 30);
      if (fl !== null && q.py <= fl + 1) {
        q.py = fl;
        q.vy = 0;
      } else {
        q.vy = (q.vy || 0) - 2600 * dt;
        const o = q.py;
        q.py += q.vy * dt;
        if (fl !== null && q.py < fl) q.py = fl;
        q.y += q.py - o;
      }
      q.vr += (11 * Math.sin(q.th) + 2.6) * dt;
      q.th = Math.min(PI / 2, q.th + q.vr * dt);
      q.r = -q.d * q.th;
      const R = q.H * Math.sin(q.th);
      for (const e of g.foes) {
        const dx = (e.x - q.px) * q.d;
        if (dx > -20 && dx < R + 16 && e.y > q.py - 60 && q.py + dx / Math.max(0.02, Math.tan(q.th)) < e.y + e.h * 0.9)
          this.crush(e, q);
      }
      if (q.th >= PI / 2) {
        const x0 = Math.min(q.px, q.px + q.d * q.H),
          x1 = Math.max(q.px, q.px + q.d * q.H);
        g.sfx('slam');
        g.sfx('beng');
        g.shake(20, 0, -14);
        for (let i = 0; i < 16; i++) g.fx.dust(lerp(x0, x1, (i + rnd()) / 16), q.py + 4, 1, rnd(-1, 1), DUST);
        g.fx.ring((x0 + x1) / 2, q.py + 8, q.H * 0.62, EDGE, 1.3, 0.5, 0.12);
        if (this.bridge) {
          const p = g.player,
            top = q.py + this.w * 0.86;
          if (p.x > x0 - 10 && p.x < x1 + 10 && p.y < top && p.y > q.py - 420 && !g.hush) {
            p.y = top + 2;
            p.vy = 0;
            p.jumps = 1;
          }
          /* she ran ahead of it: it catches her */ q.m = 'lie';
          g.level.plats.push({
            x0: x0 + 6,
            x1: x1 - 6,
            y: q.py + this.w * 0.86,
            h: this.w,
            thin: true,
            hide: true,
            t: 'bone',
          });
          return;
        }
        this.break(q, 5, 260);
        return false;
      }
      return;
    }
    if (q.m === 'drop') {
      q.vy -= 2900 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.r += q.vr * dt;
      const cx = q.ox + q.x,
        lo = q.y0 + q.y,
        fl = g.level.floorAt(cx, lo + 60);
      for (const e of g.foes)
        if (q.vy < -200 && Math.abs(e.x - cx) < (q.x1 - q.x0) / 2 + e.w * 0.6 && lo < e.y + e.h && q.y1 + q.y > e.y)
          this.crush(e, q);
      if (fl !== null && lo <= fl + 4) {
        g.sfx('slam');
        g.shake(13, 0, -10);
        g.fx.dust(cx, fl + 4, 12, 0, DUST);
        g.fx.ring(cx, fl + 6, 190, EDGE, 1.3, 0.4, 0.2);
        this.break(q, 4, 200);
        return false;
      }
      return lo > g.level.deep;
    }
    if (q.m === 'hinge') {
      q.t += dt;
      q.vr += 9 * dt;
      q.r += q.e * q.vr * dt * -1;
      if (q.t > 0.42) {
        q.vy = (q.vy || 0) - 2400 * dt;
        q.y += q.vy * dt;
      }
      if (q.oy + q.y < g.level.deep) return false;
      return q.t < 2.2;
    }
    if (q.m === 'sink') {
      q.t += dt;
      if (q.t > 0.5) {
        this.break(q, 6, 60);
        return false;
      }
    }
  }

  // what is left comes down like earth onto earth
  break(q, n, sp) {
    const v = scratch;
    v.reset();
    v.put(q.v, q.x, q.y, q.r, q.ox || 0, q.oy || 0);
    const w = v.copy(0, v.n),
      [cx] = centre(w),
      S = span(w),
      L = Array.from({ length: n }, () => [
        lerp(S.x0, S.x1, rnd(0.15, 0.85)),
        lerp(S.y0, S.y1, rnd(0.15, 0.85)),
        rnd(PI),
      ]);
    for (const z of shatter(w, L, n + 2)) {
      const [ox, oy] = centre(z.v);
      this.g.fx.shed(z.v, {
        ox,
        oy,
        half: 16,
        wait: 0,
        hold: 0,
        vx: (ox - cx) * 0.7 + rnd(-sp, sp) * 0.5,
        vy: rnd(40, sp + 60),
        vr: rnd(-1.6, 1.6),
        life: rnd(1.1, 1.8),
        g: 2100,
        fc: [1, 0.86, 0.55, 1],
      });
    }
  }

  tilt(b, v, dx, dy) {
    if (this.up !== undefined && this.up < 1) dy -= (1 - E.out(this.up)) * this.h;
    b.put(v, dx, dy, this.sway * 0.16, this.x, this.y + this.h + 420);
  }

  draw(b) {
    if (this.k === 'chime' && (!this.open || this.wait > 0)) {
      const c = Math.sin(this.sway * 0.16) * (420 + this.h * 0.3),
        top = this.y + this.h;
      for (const e of [-1, 1])
        b.tube(
          [
            [this.x + e * 2, top + 420],
            [this.x + c * 0.5 + e * 2.5, top + 200],
            [this.x + c + e * 5, top - this.h * 0.12],
          ],
          [2, 2, 2.6],
          [0.42, 0.04, 0.03, 1],
          M.BODY,
          0.05,
        );
    }
    if (!this.open || this.wait > 0) {
      if (this.k === 'floor') {
        const fr = frameOf(this.cast, 'beam');
        if (!fr) b.quad(this.x, this.y + this.h / 2, this.w, this.h, 0, STONE, M.PAPER, 0);
      }
      const j = Math.sin(this.t * 60) * this.sh * 2.4,
        e = 1.3 + this.near * 0.9 + (this.held ? 2.2 : 0),
        S = this.half;
      if (S.length < 2) this.tilt(b, this.whole, j, 0);
      else {
        this.tilt(b, S[0], this.off[0] * e + j, this.off[1] * e);
        this.tilt(b, S[1], -this.off[0] * e + j, -this.off[1] * e);
      }
    }
    for (const q of this.P) b.put(q.v, q.x, q.y, q.r, q.ox || 0, q.oy || 0);
  }

  overlay(b) {
    if (!this.open) joint(b, this.q, this.near, this.show, this.held, this.t, this.g.env.ink);
  }
}

const span = (v) => {
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  for (let i = 0; i < v.length; i += STRIDE) {
    x0 = Math.min(x0, v[i]);
    x1 = Math.max(x1, v[i]);
    y0 = Math.min(y0, v[i + 1]);
    y1 = Math.max(y1, v[i + 1]);
  }
  return { x0, x1, y0, y1 };
};

// 间 as a rule: the stones of one dream, and what becomes of whoever stands below them
export class Stones extends Rule {
  constructor(g, level) {
    super(g, level);
    this.chain = { n: 0, t: 0 }; // gone through one after another
    this.pile = { n: 0, t: 0 }; // broken by the same fall
    this.list = [];
    for (const o of level.things) this.raise(o);
  }

  raise(o) {
    const q = new Thing(this.g, { ...o, rule: this });
    this.list.push(q);
    return q;
  }

  block(ox, x, y, w) {
    for (const q of this.list) {
      if (!q.wall) continue;
      const [a, lo, b, hi] = q.box;
      if (y > hi - 10 || y + 150 < lo) continue;
      const r =
        ox <= a ? (x > a - w ? a - w : null) : ox >= b ? (x < b + w ? b + w : null) : ox - a < b - ox ? a - w : b + w;
      if (r !== null) return { x: r, by: q };
    }
    return null;
  }

  // A stone he has raised stands loose: her heavy blow, held to the full, pushes it over. One blow, one stone; those that belong to the place still want their gold line
  onChargedStrike(p, attack, x, y) {
    if (attack.pushedStone) return;
    let nearest = null;
    for (const stone of this.list) {
      if (!stone.wall || !stone.temp || attack.hits.has(stone) || stone.up < 0.99) continue;
      const [left, bottom, right, top] = stone.box;
      if (
        x + attack.box[2] < left ||
        x - attack.box[2] > right ||
        y + attack.box[3] < bottom ||
        y - attack.box[3] > top
      )
        continue;
      if (!nearest || Math.abs(stone.x - p.x) < Math.abs(nearest.x - p.x)) nearest = stone;
    }
    if (!nearest) return;
    attack.pushedStone = true;
    attack.hits.add(nearest);
    this.g.sfx('hitBig');
    this.g.stop(0.08);
    this.g.shake(11);
    nearest.ring(1);
    nearest.part(sign(nearest.x - p.x), 0.06); // away from her, and down on him if he is behind it (come)
  }

  gaps(list) {
    const x = this.g.player.x;
    for (const q of this.list) if (!q.open && Math.abs(q.x - x) < 900) list.push(q.q);
  }

  threaded(p, q) {
    const c = this.chain;
    c.n = c.t > 0 ? c.n + 1 : 1;
    c.t = 1.5;
    q.src.note = c.n - 1;
    if (c.n === 7)
      this.g.ui.pop(0.5, 0.26, '恢恢乎', {
        size: 11,
        color: '#ffe9b8',
        life: 1300,
        ls: '.3em',
        glow: '0 0 24px #ffb84d, 0 0 4px #7a4300',
      });
  }

  // every stone with a seam lying in its line comes apart, in the order she went through them
  sheath(S) {
    const g = this.g,
      p = g.player,
      parts = this.list
        .filter((q) => !q.open)
        .map((q) => ({ q, s: S.find((s) => lies(s, q.q)) }))
        .filter((v) => v.s)
        .sort((a, b) => S.indexOf(a.s) - S.indexOf(b.s));
    if (parts.length >= 4) {
      const xs = parts.map((v) => v.q.x),
        x0 = Math.min(...xs, p.x) - 330,
        x1 = Math.max(...xs, p.x) + 420,
        m = (x0 + x1) / 2,
        many = parts.length > 5;
      g.cam.view = {
        x: m,
        a: m,
        b: lerp(m, p.x + 260 * sign(p.x - m), 0.7),
        z: clamp((g.r.halfW * 2) / (x1 - x0), 0.56, 1),
        t: many ? 3.9 : 3.1,
        T: many ? 3.9 : 3.1,
        rest: many ? 0.44 : 0.17, // all seven, and she sees every one of them go
      };
    }
    return parts.length ? parts : null;
  }

  click(seq, parts) {
    if (parts) parts.forEach((v, i) => v.q.part(sign(v.s.b[0] - v.s.a[0]), 0.05 + i * 0.1));
    else
      for (const w of this.list)
        if (!w.open && seq.S.some((s) => segBox(s.a[0], s.a[1], s.b[0], s.b[1], ...w.box))) w.ring(1);
  }

  // the floor opened under e: he and whoever stood below break on each other
  landed(e) {
    const g = this.g;
    g.sfx('hitBig');
    g.shake(8, 0, -8);
    g.fx.dust(e.x, e.y, 9, 0);
    for (const o of g.foes)
      if (o !== e && !o.gone && !o.lamp && !o.boss && !o.over && Math.abs(o.x - e.x) < 105 && Math.abs(o.y - e.y) < 60)
        this.crushed(o, e);
    this.crushed(e, e);
  }

  crushed(e, src) {
    const g = this.g,
      a = rnd(-0.6, 0.6),
      dir = sign(e.x - g.player.x),
      u = this.pile;
    if (e.boss) {
      if (!e.over) e.crush(src, a, dir);
      return;
    }
    g.stop(0.03);
    if (e.crush(src, a, dir)) {
      u.n++;
      u.t = 0.55;
    }
  }

  // the road over the water stands again
  fell(p) {
    for (const q of this.list) if (q.rib && q.open && q.x > p.safeX) q.stand();
  }
  enter(at) {
    // remembered from before this road was built anew, and there is water there now: she wakes on the last ground before it
    const lv = this.level,
      dry = (x) => lv.floorAt(x, (at.y || 0) + 60) !== null || lv.floorAt(x, lv.top) !== null;
    for (let i = 0; !dry(at.x) && at.x > lv.x0 && i < 300; i++) at.x -= 40;
    for (const q of this.list) if (q.x < at.x - 30) q.settle();
  }

  step(dt) {
    const g = this.g,
      u = this.pile,
      ink = g.env && g.env.ink > 0.5;
    this.chain.t -= dt;
    if (u.n && (u.t -= dt) < 0) {
      if (u.n > 1) {
        g.stat.best = Math.max(g.stat.best, u.n);
        g.ui.pop(0.5, 0.27, HAN[Math.min(u.n, 10)] + '断', {
          size: 17,
          color: ink ? '#0b0a0c' : '#f6f1e4',
          glow: ink ? 'none' : '0 0 18px #000a',
          life: 1000,
        });
      }
      u.n = 0;
    }
    for (const q of this.list) q.update(dt);
  }

  draw(b, x, hw) {
    for (const q of this.list) if (Math.abs(q.x - x) < hw + 1000) q.draw(b);
  }

  overlay(b, x, hw) {
    for (const q of this.list) if (Math.abs(q.x - x) < hw + 400) q.overlay(b);
  }
}
