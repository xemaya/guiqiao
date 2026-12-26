// 星沫鲛人: a dancer of the painted boat. From the waist down she has dried up long ago; what she blows is the last water she has.
// What she asks: wait. Her bubbles come slowly and do not give up; whoever dashes through them has them at her back. Let one come close and cut it (J): it bursts on her
// and she stands open. Two in a row, and that was that.
import { clamp, damp, hash, hex, PI, rnd, sign, chance } from '../util.js';
import { M } from '../batch.js';
import { Bubble, froth } from '../bubble.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 215,
  w: 26,
  h: 176,
  dmg: 12,
  sp: 250,
  want: 330,
  far: 720,
  heavy: true,
  sure: 1,
  as: 'fan',
  notice: 'dance',
  tint: [0.84, 0.98, 1.16, 1],
  flee: 215, // nearer than this, and she slides away
  opens: 2, // so long a bubble of her own leaves her open
  pair: 3, // a second one within this time is the end of her guard
};
const BLOW = {
  pao: { wind: 0.8, time: 0.6, rest: 1.15, d: 12 },
  chou: { wind: 0.65, time: 0.4, rest: 0.75, push: 260 },
  juan: { wind: 0.85, time: 0.55, rest: 0.85, red: 1, push: 720, add: 2 },
};
const SCALE = hex(0xb9d2d4),
  DEEP = hex(0x4f7480),
  SILK = [0.86, 0.96, 1, 0.8];

export class Jiao extends Soldier {
  static is = {
    name: '星沫鲛人',
    rank: '精英',
    moves: { pao: ['追泡', '弹'], chou: ['水绸', '白'], juan: ['卷地绸', '红'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.back = -9; // when the last bubble came home
    this.lastMove = 'juan';
  }

  get moves() {
    return ['pao', 'chou', 'juan'];
  }

  may(d) {
    const mine = this.g.haz.filter((h) => h.from === this && h.r && !h.back).length;
    if (d > 340) return mine > 1 ? ['chou'] : ['pao'];
    const L = super.may().filter((m) => m !== 'pao' || mine < 2);
    return L.length ? L : ['chou'];
  }

  update(dt) {
    const p = this.g.player,
      d = Math.abs(p.x - this.x);
    // she is made to be looked at, not touched
    if (this.st === 'fight' && d < N.flee) {
      const [a, b] = this.g.bounds(),
        f = -sign(p.x - this.x || 1),
        room = f > 0 ? b - this.x : this.x - a;
      this.vx = damp(this.vx, room > 120 ? f * this.sp * 1.25 : 0, 16, dt);
    }
    super.update(dt);
    if (this.st !== 'hurt') this.agape = 0;
  }

  onHit(a) {
    return super.onHit(this.agape ? { ...a, pierce: 1 } : a);
  }

  // a bubble of her own
  gotBack(q) {
    const g = this.g,
      twice = this.t0(this.back) < N.pair;
    this.back = g.t;
    this.rig.flash = 0.08;
    this.rig.squash(-3);
    this.rig.stop();
    g.sfx('hitBig');
    g.shake(6);
    froth(g, this.x, this.cy, 9);
    this.hp -= twice ? 74 : 22;
    if (this.hp <= 0) return this.kill([[this.x, this.cy, rnd(-0.5, 0.5)]], sign(q.vx), 0.8);
    this.agape = 1;
    this.stun = twice ? N.opens + 0.8 : N.opens;
    this.to('hurt');
    this.vx = sign(q.vx) * 160;
    if (twice)
      g.popAt(this.x, this.y + this.h + 50, '破', { size: 8, color: '#e8fbff', glow: '0 0 20px #1a7aa0', life: 800 });
  }

  t0(t) {
    return this.g.t - t;
  }

  kill(lines, dir, pw, clean) {
    const g = this.g,
      { x, y, cy } = this;
    super.kill(lines, dir, pw, clean);
    froth(g, x, cy, 22);
    // one whole scale is left
    g.fx.add({
      x,
      y: cy,
      vx: 0,
      vy: 120,
      g: 260,
      drag: 1.4,
      life: 2.2,
      size: 26,
      c: [0.8, 1, 1, 1],
      m: M.PETAL,
      e: 1,
      vr: 3,
    });
    g.after(0.5, () => g.sfx('qing', 6));
    if (g.level.wet && g.level.wet.length < 40)
      g.level.wet.push({ x, y: g.level.floorAt(x, y + 20) || 0, w: 96, t: 0 });
  }

  stroll() {
    const s = clamp(Math.abs(this.vx) / this.sp, 0, 1.4),
      back = this.vx * this.f < 0 ? -1 : 1;
    return s > 0.25
      ? ['glide', { y: 6 + Math.sin(this.t * 5) * 4, r: -0.05 * back }]
      : ['dance', { r: Math.sin(this.t * 1.7) * 0.03, y: 5 + Math.sin(this.t * 1.7) * 3 }];
  }

  pao() {
    const g = this.g;
    this.do(BLOW.pao, {
      w: [
        [0.35, 'dance', { x: 0 }, { x: -8, r: 0.05 }],
        [0.6, 'dance', { x: -8, r: 0.05 }, { x: -16, r: 0.12, sy: 1.03 }],
      ],
      hit: [
        [0.12, 'throw', { sx: 1.1, x: 14 }, { x: 6 }],
        [0.6, 'throw', { x: 6 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        for (const i of [0, 1])
          g.haz.push(
            new Bubble(this, this.x + this.f * (56 + i * 12), this.y + 118 + i * 44, {
              a: this.f > 0 ? 0.5 - i * 0.9 : PI - 0.5 + i * 0.9,
              wait: 0.12 + i * 0.75,
              dmg: BLOW.pao.d,
            }),
          );
        g.sfx('splash');
        g.sfx('silk');
      },
    });
  }

  chou() {
    const g = this.g;
    this.do(BLOW.chou, {
      w: [
        [0.3, 'wind', { x: 0 }, { x: -10, r: 0.05 }],
        [0.5, 'wind', { x: -10, r: 0.05 }, { x: -20, r: 0.1 }],
      ],
      hit: [
        [0.1, 'throw', { sx: 1.18, x: 18 }, { x: 8 }],
        [0.5, 'throw', { x: 8 }, {}],
      ],
      go: () => {
        this.vx = this.f * BLOW.chou.push;
        g.sfx('silk');
        g.sfx('swing', 2);
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        if (this.t < 0.14) this.hitbox(168, 96, 138, 40);
      },
    });
  }

  juan() {
    const g = this.g,
      B = BLOW.juan;
    this.do(B, {
      w: [
        [0.4, 'wind', { x: 0, sy: 1 }, { x: -12, sy: 0.88 }],
        [0.6, 'wind', { x: -12, sy: 0.88 }, { x: -26, sy: 0.78, r: 0.06 }],
      ],
      hit: Array.from({ length: 6 }, (_, i) => [
        0.09,
        'whirl',
        { sx: i & 1 ? -1 : 1, sy: 0.82 },
        { sx: i & 1 ? -0.5 : 0.5, sy: 0.82 },
      ]),
      go: () => {
        this.vx = this.f * B.push;
        g.sfx('spin');
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 4, dt);
        if (chance(dt * 30)) g.fx.dust(this.x + rnd(-120, 120), this.y, 1, 0);
        if (this.t < 0.32) this.hitbox(40, 34, 186, 26, this.dmg + B.add);
      },
    });
  }

  // what trails behind the hem: a tail, pale and cracked, that no longer carries her
  tail(b) {
    const { f, t } = this,
      s = Math.sin(t * 1.9) * 9,
      go = clamp(this.vx / 300, -1.2, 1.2) * 30,
      at = (u, v) => [this.x - f * u - go * (1 - v / 90), this.y + v],
      P = [at(-6, 74), at(4, 44), at(24, 20), at(56, 11), at(92 + s, 15 + Math.abs(s) * 0.5)];
    b.tube(P, [24, 22, 17, 10, 4], DEEP, M.BODY, 0.02);
    b.tube(P, [20, 18, 13, 7, 2.4], SCALE, M.BODY, 0.08);
    const [x, y] = P[4];
    for (const [u, v] of [
      [40, 34],
      [48, 4],
      [36, -12],
    ])
      b.shape(
        [
          [x, y + 3],
          [x - f * u * 0.6, y + v * 0.8 + 7],
          [x - f * u, y + v],
          [x - f * u * 0.55, y + v * 0.4 - 5],
        ],
        SCALE,
        M.PAPER,
        0.12,
        2,
      );
    for (let i = 0; i < 8; i++) {
      const k = i / 8,
        j = Math.min(3, Math.floor(k * 4)),
        u = k * 4 - j,
        X = P[j][0] + (P[j + 1][0] - P[j][0]) * u,
        Y = P[j][1] + (P[j + 1][1] - P[j][1]) * u;
      b.quad(X, Y + 3, 13 - i, 10 - i * 0.8, i, [0.95, 1, 1, 0.55], M.RING, 0.2, 0.5);
    }
  }

  draw(b) {
    this.tail(b);
    super.draw(b);
  }

  overlay(b) {
    const { x, y, f, t } = this;
    // the ring of foam at her shoulders
    for (let i = 0; i < 8; i++) {
      const u = (i / 8) * PI * 2 + t * 0.8,
        r = 6 + hash(i + 3) * 8,
        X = x + Math.cos(u) * 58,
        Y = y + 138 + Math.sin(u) * 16 + Math.sin(t * 2 + i) * 4;
      b.quad(X, Y, r * 2.2, r * 2.2, 0, [0.9, 0.98, 1, 0.85], M.RING, 0.7, 0.4);
      b.quad(X - r * 0.3, Y + r * 0.3, r * 0.6, r * 0.5, 0, [1, 1, 1, 0.9], M.DISC, 0.9);
    }
    // her silks: thrown out they are as long as they reach
    const m = this.lastMove,
      k = this.st === 'hit' ? clamp(this.t * 14) * clamp((0.36 - this.t) * 6) : 0;
    if (k > 0.02 && m !== 'pao') {
      const L = (m === 'chou' ? 306 : 236) * k,
        low = m === 'juan';
      for (const s of low ? [-1, 1] : [1]) {
        const P = Array.from({ length: 12 }, (_, i) => {
          const u = i / 11;
          return [
            x + f * s * (20 + u * L),
            y + (low ? 30 : 100) + Math.sin(u * 7 - t * 26) * 13 * u + (low ? 0 : Math.sin(u * PI) * 14),
          ];
        });
        b.tube(
          P,
          P.map((_, i) => 13 * (1 - i / 15)),
          low ? [1, 0.42, 0.34, 0.9] : SILK,
          M.SILK,
          0.4,
        );
      }
    }
    super.overlay(b);
  }
}
