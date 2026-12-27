// 巡河金使: he has been carrying edicts up and down this river for a hundred years, and by now believes that the water will come any day.
// What he asks: go through, and then go back through. His waves come from both sides by turns; every one she meets leaves a gold seam. Two of them, and home (L):
// the waves fall together and he falls off his edict.
import { mark, ICE } from '../drawings/strikes.js';
import { clamp, damp, hex, lerp, PI, sign } from '../util.js';
import { PAINT, frameOf, sizeOf } from '../figure.js';
import { cutout } from '../drawings/cutout.js';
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
  cast: 'barge',
  as: 'shi',
  poses: { sleep: 'guard', dance: 'throw', walk0: 'guard', walk1: 'guard', hurt: 'guard', glide: 'guard' },
  notice: 'guard',
  up: 110, // so high he floats
  opens: 2.5,
};
const BLOW = {
  lang: { wind: 0.56, time: 2.0, rest: 0.9, red: 1, d: 13, every: 0.65, n: 3, from: 620, v: 1000 },
  zhao: { wind: 0.7, time: 0.35, rest: 0.8, d: 11, v: 760 },
  pi: { wind: 0.7, time: 0.6, rest: 0.9, v: 700 },
};
const GILT = hex(0xe8b84c),
  SEAL = hex(0xc22a1c);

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
            paint: (b, q) =>
              mark(
                b,
                'writ',
                q.x,
                q.y,
                sign(q.vx) * 99,
                35,
                0.09 * Math.sin(q.t * 21),
                1,
                0.18,
                q.back ? ICE : null,
                0.61,
                0.52,
              ),
          }),
        );
      },
    });
  }

  pi() {
    const g = this.g;
    this.melee(BLOW.pi, {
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

  draw(b) {
    if (!this.low) flyingEdict(b, this);
    super.draw(b);
  }
}

// Bend the same painted order that the river lord throws. Stretch the blank silk
// between the ink strokes and the vermilion seal, keeping the stamp compact.
const folds = [
  // distance along the path, row in seal.edict; third value repeats only the ink, never the red seal
  [0, 0],
  [0.04, 0.09],
  [0.13, 0.16],
  [0.21, 0.19],
  [0.3, 0.23],
  [0.39, 0.36],
  [0.43, 0.5, 0.24],
  [0.49, 0.35],
  [0.54, 0.39],
  [0.62, 0.49],
  [0.7, 0.54],
  [0.76, 0.83],
  [0.84, 0.86],
  [0.93, 0.91],
  [1, 1],
];
function flyingEdict(b, owner) {
  const { x, y, f, t, trail, rig } = owner,
    [W, H] = sizeOf('barge'),
    [rx, ry, rw, rh] = frameOf('barge', 'seal.edict').r,
    heel = y + rig.m.y - 6,
    row = (v) => 1 - (ry + 0.5 + v * (rh - 1)) / H,
    corner = (p, side) =>
      b.v(
        p.x + side * f * 5,
        p.y + side * p.radius,
        0,
        0,
        (rx + (side > 0 ? 0.5 : rw - 0.5)) / W,
        p.v,
        side > 0 ? p.light : p.dark,
        PAINT.barge,
        0,
      );
  let last;
  for (const [u, v, restart] of folds) {
    const q = trail[Math.round(u * (trail.length - 1))],
      wave = 8 * u - t * 3.6,
      shade = 0.72 + 0.21 * Math.cos(wave),
      p = {
        x: lerp(x + f * 78, q[0] - f * 210, u),
        y: lerp(heel, q[1] - 10, u * u) + Math.sin(wave) * (2 + u * u * 20),
        radius: 21 - 6 * u,
        light: [shade, shade * 0.99, shade * 1.3, 1],
        dark: [shade * 0.54, shade * 0.41, shade * 0.52, 1],
        v: row(v),
      };
    if (last) {
      corner(last, 1);
      corner(last, -1);
      corner(p, -1);
      corner(last, 1);
      corner(p, -1);
      corner(p, 1);
    }
    if (restart !== undefined) p.v = row(restart);
    last = p;
  }
  cutout(b, 'barge', 'seal.roll', x + f * 78, heel, 20, 47, { angle: -f * 0.23 });
}

// an edict, rolled up
export function scroll(b, x, y, r, s = 1, back = false) {
  cutout(b, 'barge', 'seal.roll', x, y, 25 * s, 62 * s, {
    angle: r - PI / 2,
    tint: back ? [0.45, 1.22, 2.24, 1] : undefined,
  });
  b.glow(x, y, 46 * s, back ? [0.4, 0.95, 1, 1] : [1, 0.8, 0.4, 1], back ? 0.9 : 0.35);
}
