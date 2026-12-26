// 巡河金使: he has been carrying edicts up and down this river for a hundred years, and by now believes that the water will come any day.
// What he asks: go through, and then go back through. His waves come from both sides by turns; every one she meets leaves a gold seam. Two of them, and home (L):
// the waves fall together and he falls off his edict.
import { clamp, damp, hash, hex, lerp, PI, sign } from '../util.js';
import { M } from '../batch.js';
import { Sent } from '../hazards.js';
import { Surge } from '../surge.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 225,
  w: 26,
  h: 182,
  dmg: 13,
  sp: 230,
  want: 300,
  far: 760,
  heavy: true,
  as: 'fan',
  notice: 'guard',
  tint: [1.24, 0.98, 0.5, 1],
  up: 110, // so high he floats
  opens: 2.5,
};
const BLOW = {
  lang: { wind: 0.56, time: 2.0, rest: 0.9, red: 1, d: 13, every: 0.65, n: 3, from: 620, v: 1000 },
  zhao: { wind: 0.7, time: 0.35, rest: 0.8, d: 11, v: 760 },
  pi: { wind: 0.7, time: 0.6, rest: 0.9, v: 700 },
};
const GILT = hex(0xe8b84c),
  DEEP = hex(0x9a6a20),
  INK = [0.16, 0.08, 0.05, 1],
  SEAL = hex(0xc22a1c),
  BLACK = [0.09, 0.07, 0.08, 1];

export class Shi extends Soldier {
  static is = {
    name: '巡河金使',
    rank: '精英',
    moves: { lang: ['三叠浪', '红'], zhao: ['掷诏', '弹'], pi: ['踏空下劈', '白'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.low = false; // off his edict
    this.met = 0; // of these waves, how many she has gone through
    this.lastMove = 'pi';
    this.trail = Array.from({ length: 9 }, () => [this.x, this.y]);
  }

  get moves() {
    return ['lang', 'zhao', 'pi'];
  }

  may(d) {
    // what he is there for comes every second time
    if (this.lastMove !== 'lang') return ['lang'];
    return d < 260 ? ['pi'] : d > 420 ? ['zhao'] : ['zhao', 'pi'];
  }

  // he floats; only when he is thrown off does the ground have him
  fallTo(dt, grav) {
    if (this.low) return super.fallTo(dt, grav);
    const g = this.g,
      ox = this.x,
      [a, b] = g.bounds(this);
    let x = clamp(ox + this.vx * dt, a + 20, b - 20);
    const w = g.block(ox, x, this.y, this.w);
    if (w !== null) x = w;
    if (g.level.floorAt(x, 60) === null) x = ox;
    this.x = x;
    this.ground = true;
    this.vy = 0;
    this.y = damp(this.y, (g.level.floorAt(x, 60) || 0) + N.up + Math.sin(this.t * 1.6) * 5, 5, dt);
  }

  topple(t) {
    const g = this.g;
    this.low = true;
    this.ground = false;
    this.vy = 120;
    this.open(t);
    this.agape = 1;
    this.rig.stop();
    g.sfx('beng');
    g.popAt(this.x, this.y + this.h + 50, '跌', { size: 7, color: '#ffe3ae', glow: '0 0 20px #a06010', life: 700 });
    g.fx.petals(this.x, this.y, 12, [GILT, [1, 0.9, 0.6, 1]], 420, 0.2);
  }

  update(dt) {
    super.update(dt);
    const p = this.g.player;
    if (this.low && this.st !== 'hurt' && this.st !== 'hit') {
      this.low = false; // back on
      this.agape = 0;
    }
    // the gold seams she takes out of his waves are tied to him, wherever he is
    if (this.tide && this.g.t > this.tide) this.tide = 0;
    if (this.tide)
      for (const s of p.seams)
        if (s.gold && !s.gap && !s.hits.has(this)) {
          s.hits.add(this);
          s.crest = this;
        }
    this.trail.unshift([this.x, this.y]);
    this.trail.length = 9;
  }

  // she has gone through one
  crest() {
    this.met++;
    this.g.sfx('jie', this.met);
  }

  onHit(a) {
    return super.onHit(this.agape ? { ...a, pierce: 1 } : a);
  }

  onCut(n, lines, ins, gold, L = []) {
    const g = this.g,
      two = L.filter((s) => s.crest === this).length >= 2;
    const over = super.onCut(n, lines, ins, gold, L);
    if (over || !two) return over;
    this.tide = 0;
    this.act = null;
    for (const h of g.haz) if (h.from === this && h.crash) h.crash(g);
    this.topple(N.opens);
    return false;
  }

  onParry(p, fine) {
    super.onParry(p, fine);
    if (this.lastMove === 'pi') this.topple(fine ? 1.6 : 0.9);
  }

  gotBack(q) {
    const g = this.g;
    this.hp -= 22;
    this.rig.flash = 0.08;
    g.sfx('hit');
    g.fx.petals(this.x, this.cy, 8, [GILT, SEAL], 360, 0.1);
    if (this.hp <= 0) return this.kill([[this.x, this.cy, 0.3]], sign(q.vx), 1);
    this.topple(1.1);
  }

  kill(lines, dir, pw, clean) {
    const g = this.g,
      { x, cy } = this;
    super.kill(lines, dir, pw, clean);
    for (const h of g.haz) if (h.from === this && h.crash) h.crash(g);
    for (let i = 0; i < 9; i++)
      g.after(i * 0.04, () => g.fx.petals(x + (i - 4) * 18, cy, 3, [GILT, [1, 0.92, 0.7, 1]], 300, 0.05));
  }

  stroll() {
    return ['guard', { r: Math.sin(this.t * 1.6) * 0.03 - clamp(this.vx / 900, -0.12, 0.12) * this.f, y: 6 }];
  }

  // 三叠浪: from in front, from behind, from in front
  lang() {
    const g = this.g,
      B = BLOW.lang;
    this.do(B, {
      w: [
        [0.3, 'wind', { y: 0 }, { y: 8, sy: 1.03 }],
        [0.5, 'wind', { y: 8, sy: 1.03 }, { y: 18, sy: 1.07, r: 0.05 }],
      ],
      hit: [
        [0.2, 'dance', { y: 18, sy: 1.08 }, { y: 12 }],
        [3, 'dance', { y: 12 }, { y: 10 }],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        this.met = 0;
        this.tide = g.t + B.n * B.every + 3;
        g.sfx('whale');
        const p = g.player,
          y = g.level.floorAt(p.x, 60) || 0,
          [a, b] = g.bounds(),
          s0 = sign(this.x - p.x || 1);
        for (let i = 0; i < B.n; i++)
          g.after(i * B.every, () => {
            if (this.gone || this.st === 'hurt' || (this.st !== 'hit' && this.st !== 'rest')) return;
            const s = i & 1 ? -s0 : s0,
              x = clamp(p.x + s * B.from, a - 120, b + 120);
            g.haz.push(new Surge(this, x, y, -s, { v: Math.max(560, Math.abs(p.x - x) / 0.6), dmg: B.d, wait: 0 }));
            g.sfx('wind');
          });
      },
      tick: () => (this.vx = 0),
    });
  }

  zhao() {
    const g = this.g;
    this.do(BLOW.zhao, {
      w: [[0.7, 'wind', { x: 0 }, { x: -18, r: 0.1 }]],
      hit: [
        [0.1, 'throw', { sx: 1.14, x: 14 }, { x: 5 }],
        [0.4, 'throw', { x: 5 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        const p = g.player,
          x = this.x + this.f * 60,
          y = this.y + 110,
          a = Math.atan2(p.cy - y, p.x - x);
        g.sfx('swing', 2);
        g.haz.push(
          new Sent(this, x, y, Math.cos(a) * BLOW.zhao.v, Math.sin(a) * BLOW.zhao.v, BLOW.zhao.d, {
            life: 1.8,
            paint: (b, q) => scroll(b, q.x, q.y, q.t * 13 * sign(q.vx), 1, q.back),
          }),
        );
      },
    });
  }

  pi() {
    const g = this.g;
    this.do(BLOW.pi, {
      w: [
        [0.4, 'wind', { y: 0 }, { y: 20, r: 0.1 }],
        [0.5, 'wind', { y: 20, r: 0.1 }, { y: 34, r: 0.18 }],
      ],
      hit: [
        [0.16, 'throw', { r: -0.2, sy: 1.12 }, { r: -0.3 }],
        [0.7, 'throw', { r: -0.12 }, {}],
      ],
      go: () => {
        this.vx = clamp((g.player.x - this.f * 90 - this.x) / 0.2, -BLOW.pi.v * 1.6, BLOW.pi.v * 1.6);
        this.low = true;
        this.ground = false;
        this.vy = -520;
        g.sfx('swing', 4);
        this.arc(30, 120, 90, 230, { a0: 2.2, a1: -0.8 });
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, this.ground ? 12 : 3, dt);
        if (this.t < 0.24) this.hitbox(78, 70, 100, 84);
      },
    });
  }

  // the edict he stands on, unrolled, and all that hangs behind it
  draw(b) {
    const { f, t } = this,
      y = this.y - 6,
      down = this.low ? 1 : 0;
    if (!down) {
      const P = [];
      for (let i = 0; i < 12; i++) {
        const u = i / 11,
          q = this.trail[Math.min(8, Math.floor(u * 8))];
        P.push([
          lerp(this.x + f * 78, q[0] - f * 210, u),
          lerp(y, q[1] - 10, u) + Math.sin(u * 8 - t * 3.6) * (4 + u * 15),
        ]);
      }
      const W = P.map((_, i) => 13 - i * 0.55),
        at = (s) => P.map(([X, Y], i) => [X, Y + s * W[i] * 0.55]);
      b.shape([...at(1), ...at(-1).reverse()], DEEP, M.PAPER, 0.1, 2);
      b.shape([...at(0.72), ...at(-0.72).reverse()], GILT, M.PAPER, 0.3, 2);
      for (let i = 1; i < 11; i++)
        b.tube(
          [
            [P[i][0], P[i][1] + 5],
            [P[i][0] + 2, P[i][1] - 5],
          ],
          [1.7, 1.2],
          INK,
          M.BODY,
          0,
          0,
        );
      b.quad(P[2][0], P[2][1], 11, 11, 0.1, SEAL, M.BODY, 0.2);
      scroll(b, P[0][0], P[0][1], 0.2, 0.8);
      b.glow(this.x, y, 130, [1, 0.74, 0.3, 1], 0.3);
    }
    super.draw(b);
  }

  // his gauze cap, and the edicts under his arm
  overlay(b) {
    const [hx, hy] = this.rig.j.head,
      { f } = this,
      r = this.rig.m.r * f;
    b.shape(
      [
        [hx - 17, hy + 12],
        [hx + 17, hy + 12],
        [hx + 14, hy + 34],
        [hx - f * 4, hy + 42],
        [hx - 15, hy + 32],
      ],
      BLACK,
      M.BODY,
      0.04,
      3,
    );
    for (const s of [-1, 1])
      b.tube(
        [
          [hx + s * 14, hy + 20],
          [hx + s * 40, hy + 24 + r * 20 + Math.sin(this.t * 5) * 2],
        ],
        [2.4, 4],
        BLACK,
        M.BODY,
        0.04,
      );
    if (!this.low)
      for (let i = 0; i < 3; i++)
        scroll(b, this.x - f * (16 + (i & 1) * 11), this.y + 88 + i * 13, 0.3 + hash(i) * 0.3, 0.62);
    super.overlay(b);
  }
}

// an edict, rolled up
export function scroll(b, x, y, r, s = 1, back = false) {
  const c = Math.cos(r) * 27 * s,
    n = Math.sin(r) * 27 * s;
  b.tube(
    [
      [x - c * 1.25, y - n * 1.25],
      [x + c * 1.25, y + n * 1.25],
    ],
    [4 * s, 4 * s],
    SEAL,
    M.BODY,
    0.1,
  );
  b.tube(
    [
      [x - c, y - n],
      [x + c, y + n],
    ],
    [11 * s, 11 * s],
    DEEP,
    M.BODY,
    0.05,
  );
  b.tube(
    [
      [x - c * 0.94, y - n * 0.94],
      [x + c * 0.94, y + n * 0.94],
    ],
    [8.6 * s, 8.6 * s],
    back ? [0.5, 0.95, 1, 1] : GILT,
    M.BODY,
    0.3,
  );
  b.tube(
    [
      [x - n * 0.34, y + c * 0.34],
      [x + n * 0.34, y - c * 0.34],
    ],
    [2.6 * s, 2.6 * s],
    SEAL,
    M.BODY,
    0.2,
  );
  b.glow(x, y, 46 * s, back ? [0.4, 0.95, 1, 1] : [1, 0.8, 0.4, 1], back ? 0.9 : 0.35);
}
