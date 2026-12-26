// 曳: he throws a hook at whatever is nearest. If it is a seam, the seam moves: one end of it now hangs where he stands
import { clamp, lerp, damp, hyp, PI, rnd, sign, segDist } from '../util.js';
import { M } from '../batch.js';
import { hanging } from '../gap.js';
import { Soldier } from './soldier.js';

const N = { hp: 46, w: 22, h: 162, dmg: 11, sp: 340, want: 420, cast: 'ding', fig: { lamp: 26 } };
const BLOW = {
  fling: { wind: 0.8, time: 1.15, rest: 0.55, d: 9, v: 1500, haul: 980, reach: 660 }, // the hook: how fast it flies, how fast it comes back with a seam on it, how far it goes
  rake: { wind: 0.46, time: 0.34, rest: 0.6, push: 700 },
};

const PALE = [1, 0.93, 0.78, 1],
  ROPE = [0.86, 0.82, 0.72, 1],
  IRON = [0.2, 0.2, 0.22, 1];
export class Hook extends Soldier {
  static is = { name: '曳', moves: { fling: ['抛钩', '白'], rake: ['回耙', '白'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
  }

  begin(d) {
    if (d < 170 && this.lastMove !== 'rake') {
      this.lastMove = 'rake';
      this.rake();
    } else {
      this.lastMove = 'fling';
      this.fling();
    }
  }

  aimPt() {
    const p = this.g.player,
      S = hanging(p);
    let best = null,
      bd = 640;
    for (const s of S)
      for (const k of ['a', 'b']) {
        const d = hyp(s[k][0] - this.x, s[k][1] - this.cy);
        if (d > 90 && d < bd) {
          bd = d;
          best = { s, k, p: s[k] };
        }
      }
    return best || { p: [p.x, p.cy + 10] };
  }

  fling() {
    const g = this.g;
    this.do(BLOW.fling, {
      w: [
        [0.3, 'wind', { x: 0 }, { x: -10, k: -0.04 }],
        [0.8, 'wind', { x: -10, k: -0.04 }, { x: -18, k: -0.07, r: 0.05 }],
      ],
      aim: () => {
        const q = this.aimPt();
        this.f = sign(q.p[0] - this.x || 1);
        if (this.t < 0.62) this.goal = q;
      },
      hit: [
        [0.1, 'throw', { sx: 1.18, x: 20 }, { x: 6 }],
        [0.34, 'throw', { x: 6 }, {}],
        [2, 'haul', {}, { x: -8 }],
      ],
      go: () => {
        g.sfx('swing', 2);
        this.line = new HookLine(g, this, this.goal || this.aimPt());
        g.haz.push(this.line);
      },
      tick: () => {
        if (this.line && this.line.done && this.t > 0.2) this.t = Math.max(this.t, 1.0);
      },
    });
  }

  rake() {
    const g = this.g;
    this.melee(BLOW.rake, {
      w: [[0.4, 'walk0', { sy: 1 }, { sy: 0.88, x: -8 }]],
      hit: [
        [0.1, 'slash', { sx: 1.14, x: 18 }, { x: 6 }],
        [0.6, 'slash', { x: 6 }, {}],
      ],
      go: () => {
        this.vx = this.f * BLOW.rake.push;
        g.sfx('swing', 2);
        this.arc(20, 80, 60, 150, { a0: -1.3, a1: 1.6 });
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        if (this.t < 0.13) this.hitbox(84, 82, 82, 60);
      },
    });
  }

  hand() {
    return this.rig.fr === 'haul' ? [this.x + this.f * 55, this.y + 116] : [this.x + this.f * 118, this.y + 124];
  }
}

class HookLine {
  constructor(g, o, q) {
    const h = o.hand();
    Object.assign(this, { o, q, x: h[0], y: h[1], t: 0, a: Math.atan2(q.p[1] - h[1], q.p[0] - h[0]), back: 0, L: 0 });
  }

  onParry() {
    this.back = 1;
    this.held = null;
    const o = this.o;
    if (!o.gone) {
      o.open(1.5);
      o.vx = -o.f * -340;
    }
  }

  step(dt, g) {
    this.t += dt;
    const o = this.o,
      p = g.player;
    if (o.gone || (o.st === 'hurt' && !this.back)) {
      this.back = 1;
      this.held = this.held && !o.gone ? this.held : null;
      if (o.gone) {
        this.done = 1;
        return this.t < 0.2;
      }
    }
    const h = o.hand();
    if (!this.back) {
      const v = BLOW.fling.v * dt;
      this.x += Math.cos(this.a) * v;
      this.y += Math.sin(this.a) * v;
      this.L += v;
      for (const s of hanging(p)) {
        if (segDist(this.x, this.y, s.a[0], s.a[1], s.b[0], s.b[1]) > 34) continue;
        const near = hyp(s.a[0] - this.x, s.a[1] - this.y) < hyp(s.b[0] - this.x, s.b[1] - this.y) ? 'a' : 'b';
        this.held = { s, k: near };
        this.back = 1;
        g.sfx('snag');
        g.fx.spark(this.x, this.y, rnd(6), 10, [0.4, 0.95, 1, 1], 500, 3);
        break;
      }
      if (!this.back && Math.abs(p.x - this.x) < 34 && Math.abs(p.cy - this.y) < 78) {
        const r = p.hurt(BLOW.fling.d, sign(Math.cos(this.a)), this, false);
        if (r === 'hit') {
          p.vx = -sign(Math.cos(this.a)) * 860;
          p.vy = 260;
          this.back = 1;
        } else if (r === 'pass') this.back = 1;
      }
      if (this.L > BLOW.fling.reach) this.back = 1;
    } else {
      const dx = h[0] - this.x,
        dy = h[1] - this.y,
        d = hyp(dx, dy) || 1,
        v = Math.min(d, (this.held ? BLOW.fling.haul : BLOW.fling.v) * dt);
      this.x += (dx / d) * v;
      this.y += (dy / d) * v;
      const q = this.held;
      if (q) {
        if (!p.seams.includes(q.s)) this.held = null;
        else {
          q.s[q.k][0] = this.x;
          q.s[q.k][1] = this.y;
          q.s.t = Math.min(q.s.t, 2);
          q.s.hits = new Set();
        }
      }
      if (d < 24) {
        if (this.held) {
          const s = this.held.s,
            c = o.x - o.f * 30;
          s[this.held.k][0] = c;
          this.g_(g, o);
        }
        this.done = 1;
        return false;
      }
    }
    return this.t < 3;
  }

  g_(g, o) {
    g.popAt(o.x, o.y + 210, '曳', { size: 6, color: '#bfeaff', glow: '0 0 14px #000', life: 600 });
    g.sfx('seam', 2);
  }

  draw(b) {
    const h = this.o.gone ? [this.x, this.y] : this.o.hand(),
      d = hyp(this.x - h[0], this.y - h[1]),
      sag = this.back ? 6 : 26 * Math.sin(this.t * 18) * clamp(1 - this.t * 1.6),
      P = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      P.push([lerp(h[0], this.x, u), lerp(h[1], this.y, u) + Math.sin(u * PI * 2) * sag - Math.sin(u * PI) * d * 0.03]);
    }
    b.tube(
      P,
      P.map(() => 2.4),
      ROPE,
      M.BODY,
      0.05,
    );
    const a = this.back ? Math.atan2(this.y - h[1], this.x - h[0]) : this.a,
      c = Math.cos(a),
      n = Math.sin(a),
      up = c < 0 ? -1 : 1,
      at = (u, v) => [this.x + u * c - v * n * up, this.y + u * n + v * c * up];
    b.tube(
      [at(-6, 0), at(16, 1), at(34, -6), at(40, -24), at(27, -38), at(10, -33)],
      [4, 4.4, 5, 5, 3.6, 0.6],
      IRON,
      M.BODY,
      0.08,
    );
    b.glow(this.x, this.y, 34, this.held ? [0.3, 0.9, 1, 1] : PALE, 0.5);
  }
}
