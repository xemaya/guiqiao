// 执灯罔两: it carries the lamp for all the shadows. Without a light there is no shadow, so nobody in this town matters more, and it knows that.
// What it asks: not whoever is nearest. Whom its lamp shines on, beside him there stands another, who cuts just as well and is not in the water. Send its fire back (J) and the lamp goes out: all of them are gone, and whoever was lit stands there dazzled.
import { clamp, damp, hex, lerp, PI, rnd, sign } from '../util.js';
import { M } from '../batch.js';
import { Sent } from '../hazards.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 110,
  w: 22,
  h: 165,
  dmg: 12,
  sp: 300,
  want: 430,
  far: 820,
  heavy: true,
  sure: 1,
  as: 'bow',
  notice: 'up',
  fig: { lamp: 0, hip: 78, first: 'walk0' },
  tint: [0.34, 0.36, 0.46, 1],
  poses: { sleep: 'walk0', wind: 'draw' },
  most: 2, // so many false ones at a time
  dark: 6, // so long the lamp stays out
  daze: 1.1,
};
const BLOW = {
  zhe: { wind: 1.0, time: 0.3, rest: 0.7, lead: -9 }, // hurts nobody: no flash
  huo: { wind: 0.8, time: 0.3, rest: 1.1, v: 560, d: 11 },
  gan: { wind: 0.65, time: 0.32, rest: 0.85, push: 380, reach: 260 },
};
const COLD = [0.8, 0.92, 1, 1], // not the warm light of 宵烛
  FRAME = hex(0x2b3444),
  POLE = hex(0x1d2430),
  GLASS = [0.72, 0.86, 1, 1];

export class Deng extends Soldier {
  static is = {
    name: '执灯罔两',
    rank: '精英',
    moves: { zhe: ['折灯', '无'], huo: ['灯火', '弹'], gan: ['灯杆', '白'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.fakes = [];
    this.lit = []; // whom it has shone on
    this.out = 0;
    this.lift = 0;
  }

  // the others, whom it can shine on
  get mates() {
    return this.g.foes.filter(
      (e) =>
        e !== this && !e.gone && !e.lamp && !e.fake && !e.boss && e.kind && e.kind !== this.kind && e.awake && e.rig,
    );
  }

  get moves() {
    return ['zhe', 'huo', 'gan'];
  }

  may() {
    const mates = this.mates.length;
    if (this.out > 0) return ['gan'];
    if (this.fakes.length < N.most && mates && this.lastMove !== 'zhe') return ['zhe'];
    return mates || Math.abs(this.g.player.x - this.x) > 330 ? ['huo'] : this.lastMove === 'huo' ? ['gan'] : ['huo'];
  }

  begin(d) {
    if (this.out > 0 || !this.mates.length) this.want = this.out > 0 || this.lastMove === 'huo' ? 200 : 330;
    else this.want = N.want;
    if (this.out > 0 && d > 300) return;
    super.begin(d);
  }

  // where the lamp hangs: at the end of the long pole, in front of it
  lampAt() {
    const s = Math.sin(this.t * 1.7) * 5,
      hit = this.st === 'hit' && this.lastMove === 'gan' ? 1 : 0;
    return [
      this.x + this.f * lerp(96, 210, hit * clamp(this.t * 10)) + s,
      this.y + lerp(156, 78, hit * clamp(this.t * 10)) + this.lift * 34,
    ];
  }

  update(dt) {
    super.update(dt);
    if (this.gone) return;
    this.lift = damp(this.lift, this.st === 'wind' && this.lastMove === 'zhe' ? 1 : 0, 6, dt);
    this.fakes = this.fakes.filter((e) => !e.gone);
    if (this.out > 0 && this.st !== 'hurt' && (this.out -= dt) <= 0) {
      this.out = 0;
      this.g.sfx('lamp');
      this.g.fx.ring(...this.lampAt(), 90, COLD, 1, 0.5);
    }
  }

  // ---- what depends on the light
  snuff(daze = 1.4) {
    const g = this.g,
      [x, y] = this.lampAt();
    this.out = N.dark;
    g.sfx('break');
    g.sfx('lamp');
    g.shake(7);
    g.fx.ring(x, y, 220, COLD, 1.8, 0.5);
    g.fx.petals(x, y, 16, [COLD, FRAME], 420, 0.6);
    g.popAt(x, y + 60, '灭', { size: 9, color: '#e8f4ff', glow: '0 0 22px #3060a0', life: 800 });
    this.gather();
    if (daze && !this.gone) {
      this.rig.stop();
      this.open(daze);
    }
  }

  gather() {
    for (const e of this.fakes) if (!e.gone) e.pop();
    for (const e of this.lit) if (!e.gone && e.open && !e.below) e.open(N.daze);
    this.fakes = [];
    this.lit = [];
  }

  gotBack() {
    this.rig.flash = 0.08;
    this.hp -= 26;
    this.g.sfx('hitBig');
    if (this.hp <= 0) return this.kill([[this.x, this.cy, rnd(-0.5, 0.5)]], -this.f, 0.8);
    this.snuff();
  }

  kill(...a) {
    const g = this.g,
      [x, y] = this.lampAt();
    super.kill(...a);
    if (!this.out) this.gather();
    // the lamp falls first, floats for a while, and goes out
    g.fx.add({ x, y, vy: 0, g: 420, drag: 2.2, life: 2.4, size: 30, c: COLD, m: M.DISC, e: 1.2, vr: 0.6 });
    g.after(1.6, () => g.sfx('lamp'));
  }

  // 折灯: up with the lamp, and there are two of him
  zhe() {
    const g = this.g,
      L = this.mates.sort(
        (a, b) =>
          (a.kind === 'ti' ? 0 : 1) - (b.kind === 'ti' ? 0 : 1) || Math.abs(a.x - this.x) - Math.abs(b.x - this.x),
      ),
      e = L.find((q) => !this.lit.includes(q)) || L[0];
    this.on = e;
    this.do(BLOW.zhe, {
      w: [[1, 'up', { y: 0 }, { y: 4, sy: 1.04 }]],
      hit: [[0.4, 'up', { y: 4 }, {}]],
      aim: () => (this.f = sign((this.on && !this.on.gone ? this.on.x : g.player.x) - this.x || 1)),
      go: () => {
        const q = this.on,
          [a, b] = g.bounds();
        if (!q || q.gone) return;
        const s = sign(g.player.x - q.x || 1),
          e = g.stage.spawn(
            {
              k: 'ti',
              wear: q.wear,
              x: clamp(q.x - s * 120, a + 50, b - 50),
              y: g.level.floorAt(q.x, q.y + 60) || 0,
              f: q.f,
              fake: 1,
            },
            true,
          );
        this.fakes.push(e);
        if (!this.lit.includes(q)) this.lit.push(q);
        g.sfx('faces');
      },
    });
  }

  huo() {
    const g = this.g,
      B = BLOW.huo;
    this.do(B, {
      w: [[0.8, 'draw', { x: 0 }, { x: -10, r: 0.06 }]],
      hit: [
        [0.1, 'loose', { x: 12 }, { x: 4 }],
        [0.4, 'loose', { x: 4 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        const p = g.player,
          [x, y] = this.lampAt(),
          a = Math.atan2(p.cy - y, p.x - x);
        g.sfx('swing', 1);
        g.haz.push(new Sent(this, x, y, Math.cos(a) * B.v, Math.sin(a) * B.v, B.d, { life: 2.4, r: 44, paint: flame }));
      },
    });
  }

  // the flash is the lamp's own
  glint(red) {
    const g = this.g,
      [x, y] = this.lampAt();
    g.combat.signal(this, red, 0.34, () => [x, y]);
    g.sfx('glint');
    g.fx.glint(x, y, [1, 0.96, 0.86, 1], 1.4);
  }

  gan() {
    const g = this.g;
    this.do(BLOW.gan, {
      w: [
        [0.3, 'draw', { x: 0 }, { x: -12, r: 0.08 }],
        [0.4, 'draw', { x: -12, r: 0.08 }, { x: -20, r: 0.12 }],
      ],
      hit: [
        [0.1, 'loose', { sx: 1.14, x: 18 }, { x: 8 }],
        [0.4, 'loose', { x: 8 }, {}],
      ],
      go: () => {
        this.vx = this.f * BLOW.gan.push;
        g.sfx('swing', 3);
        this.arc(10, 96, 110, BLOW.gan.reach, { a0: 1.7, a1: -0.8, sq: 0.6 });
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        if (this.t < 0.13) this.hitbox(140, 84, 134, 58);
      },
    });
  }

  glow() {}

  // pole and lamp are cut with it: they lie in its own batch
  draw(b) {
    const o = this.own,
      [x, y] = this.lampAt(),
      { f } = this,
      on = this.out > 0 ? 0 : 1,
      H = [this.x + f * 14, this.y + 88];
    o.reset();
    o.tube(
      [[this.x - f * 34, this.y + 40], H, [this.x + f * 62, y + 26], [x, y + 34]],
      [3.4, 3.2, 2.4, 1.6],
      POLE,
      M.BODY,
      0,
    );
    this.rig.draw(o);
    lampOf(o, x, y, on, this.t);
    const n = o.n * 12;
    b.d.set(o.d.subarray(0, n), b.n * 12);
    b.n += o.n;
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone || this.out > 0) return;
    const [x, y] = this.lampAt();
    b.glow(x, y, 190 + 60 * this.lift, COLD, 0.42 + 0.3 * this.lift);
    // whom it shines on
    if (this.st === 'wind' && this.lastMove === 'zhe' && this.on && !this.on.gone) {
      const k = clamp(this.t / BLOW.zhe.wind),
        X = this.on.x,
        Y = this.on.y;
      b.shape(
        [
          [x, y + 8],
          [X - 70 * k, Y + 4],
          [X + 70 * k, Y + 4],
          [x, y - 8],
        ],
        [COLD[0], COLD[1], COLD[2], 0.16 + 0.2 * k],
        M.GLOW,
        0.2,
        0,
      );
      b.glow(X, Y + 90, 120 * k, COLD, 0.5 * k);
    }
  }
}

// eight panes, larger than its own head
export function lampOf(b, x, y, on, t = 0, s = 1) {
  const c = on ? GLASS : [0.2, 0.25, 0.33, 1],
    w = [13, 23, 25, 15],
    h = [22, 11, -9, -21];
  b.tube(
    [
      [x, y + 36 * s],
      [x, y + 20 * s],
    ],
    [1.2, 1.2],
    FRAME,
    M.BODY,
    0,
  );
  for (let j = 0; j < 3; j++)
    b.shape(
      [
        [x - w[j] * s, y + h[j] * s],
        [x + w[j] * s, y + h[j] * s],
        [x + w[j + 1] * s, y + h[j + 1] * s],
        [x - w[j + 1] * s, y + h[j + 1] * s],
      ],
      c,
      M.PAPER,
      on ? 1.1 : 0.02,
      2,
    );
  for (const u of [-1, -0.36, 0.36, 1])
    b.tube(
      h.map((v, j) => [x + w[j] * u * s, y + v * s]),
      [1.3, 1.5, 1.5, 1.3],
      FRAME,
      M.BODY,
      0,
      0,
    );
  for (const j of [0, 3])
    b.tube(
      [
        [x - (w[j] + 4) * s, y + h[j] * s],
        [x + (w[j] + 4) * s, y + h[j] * s],
      ],
      [2.4, 2.4],
      FRAME,
      M.BODY,
      0.02,
    );
  b.tube(
    [
      [x, y - 22 * s],
      [x + Math.sin(t * 2) * 3, y - 40 * s],
    ],
    [1.8, 2.6],
    [0.5, 0.62, 0.8, 1],
    M.BODY,
    0.1,
  );
}

function flame(b, q) {
  const c = q.back ? [0.4, 0.95, 1, 1] : COLD,
    a = Math.atan2(q.vy, q.vx);
  b.glow(q.x, q.y, 74, c, 0.9);
  for (let i = 0; i < 3; i++)
    b.quad(
      q.x,
      q.y + 6 - i * 3,
      46 - i * 12,
      66 - i * 18,
      a - PI / 2,
      [c[0], c[1], c[2], 1],
      M.FLAME,
      2 - i * 0.4,
      i + q.t,
    );
  b.quad(q.x, q.y, 40, 40, 0, [1, 1, 1, 0.9], M.RING, 0.9, 0.3);
  b.seam(q.x - q.vx * 0.07, q.y - q.vy * 0.07, q.x, q.y, 8, [c[0], c[1], c[2], 0.6], M.SEAM, 0.4);
}
