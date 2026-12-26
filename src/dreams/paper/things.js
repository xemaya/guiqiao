// What stands about on the last page: the small fire she carries, whoever is still sitting in the seven dreams, and what comes down the brook in the morning.
import { clamp, damp, hash, lerp, rnd, smooth } from '../../util.js';
import { M } from '../../batch.js';
import { frameOf, stamp } from '../../figure.js';
import { FLAME, lapel, wick } from '../../people/wick.js';

const INK = [0.2, 0.2, 0.24];

// 灯芯: in her lapel; later it may fly
export class Wick {
  constructor(g) {
    Object.assign(this, { g, t: 0, a: 0.6, to: 0.6, at: null });
  }

  update(dt) {
    this.t += dt;
    this.a = damp(this.a, this.to, 2.4, dt);
  }

  draw() {}

  front(b) {
    const p = this.g.player;
    if (this.a < 0.02 || (!this.at && p.hide)) return;
    const [x, y] = this.at || lapel(p);
    // on white it needs something round it to be seen by
    b.glow(x, y, 60, [0.9, 0.42, 0.1, 1], 0.2 * this.a);
    wick(b, x, y, this.t, this.a);
  }
}

// one of those the dream has kept: a painting, as thin as ink on this paper. gone: he turns into butterflies, and nobody cries out
export class Kept {
  constructor(g, x, o) {
    Object.assign(this, { g, x, y: 0, f: 1, s: 0.9, a: 0, to: 0, sy: 1, t: hash(x) * 9, col: FLAME, out: 0, ...o });
  }

  update(dt) {
    this.t += dt;
    this.a = damp(this.a, this.out ? 0 : this.to, this.out ? 5 : 2.6, dt);
  }

  go(n = 9) {
    if (this.out) return;
    const g = this.g;
    this.out = 1;
    g.sfx('wing', n % 4);
    g.fx.ink(this.x, this.y + 60, 5, 130);
    for (let i = 0; i < n; i++)
      g.fx.fly(this.x + rnd(-26, 26), this.y + rnd(20, 130), {
        c: [0.2, 0.5, 0.68, 1],
        e: 0.1,
        size: rnd(9, 15),
        vy: rnd(90, 300),
        life: rnd(2, 3.6),
      });
  }

  draw(b, x, hw) {
    if (this.a < 0.02 || (x !== undefined && Math.abs(this.x - x) > hw + 260)) return;
    const { cast, n, f, s, sy } = this;
    if (this.sketch) return this.sketch(b, this);
    const q = frameOf(cast, n);
    if (!q) return;
    const br = 1 + Math.sin(this.t * 1.8) * 0.008,
      k = s * q.s;
    stamp(
      b,
      cast,
      n,
      (u, v, w) => [
        this.x + f * (u - q.o[0]) * k + Math.sin(this.t * 1.6 + v * 0.02) * 3 * (w || 0),
        this.y + (q.o[1] - v) * k * sy * br,
      ],
      { tint: this.tint || [0.62, 0.62, 0.66, 1], alpha: this.a * 0.86 },
    );
  }
}

// ---- small things, a few strokes each. b, the thing itself
const line = (b, q, L, w = 2.2, c = INK) =>
  b.tube(
    L.map(([u, v]) => [q.x + u * q.f, q.y + v]),
    L.map((_, i) => w * (i && i < L.length - 1 ? 1 : 0.6)),
    [...c, q.a],
    M.GLOW,
    0,
    0,
  );
export const fish = (b, q) => {
  // 鲋鱼: a long back out of the ground, its mouth open upwards
  const w = Math.sin(q.t * 1.4) * 4;
  line(
    b,
    q,
    [
      [-190, 6],
      [-120, 74],
      [-20, 104],
      [70, 96],
      [120, 118 + w],
    ],
    7,
  );
  line(
    b,
    q,
    [
      [70, 40],
      [112, 66],
      [150, 92 + w],
    ],
    5,
  );
  line(
    b,
    q,
    [
      [-190, 6],
      [-250, 56],
      [-232, 4],
      [-262, -8],
    ],
    4,
  );
  line(
    b,
    q,
    [
      [-40, 102],
      [-66, 144],
      [-104, 92],
    ],
    3,
  );
  b.quad(q.x + q.f * 66, q.y + 78, 10, 10, 0, [...INK, q.a], M.DISC, 0.2);
};
export const kite = (b, q) => {
  // 纸鸢: somebody made of paper with both feet on the ground
  line(
    b,
    q,
    [
      [-12, 0],
      [-8, 44],
      [0, 62],
    ],
    3,
  );
  line(
    b,
    q,
    [
      [14, 0],
      [10, 44],
      [0, 62],
    ],
    3,
  );
  b.shape(
    [
      [q.x - 30, q.y + 66],
      [q.x, q.y + 54],
      [q.x + 30, q.y + 66],
      [q.x + 4, q.y + 136],
    ],
    [0.75, 0.74, 0.76, q.a],
    M.PAPER,
    0,
    3,
  );
  line(
    b,
    q,
    [
      [-52, 104],
      [0, 108],
      [52, 104 + Math.sin(q.t * 2) * 3],
    ],
    2.4,
  );
  b.disc(q.x, q.y + 150, 12, [0.7, 0.69, 0.7, q.a], M.PAPER, 0, 14);
};
export const left = (b, q) => {
  // clothes on a line, a small knife, a basin with a shell in it
  line(
    b,
    q,
    [
      [-120, 0],
      [-120, 150],
      [-20, 138],
      [80, 150],
      [80, 0],
    ],
    1.8,
  );
  for (const [u, h] of [
    [-84, 62],
    [-22, 74],
    [34, 56],
  ])
    b.shape(
      [
        [q.x + u - 17, q.y + 140],
        [q.x + u + 17, q.y + 140],
        [q.x + u + 21 + Math.sin(q.t * 1.5 + u) * 4, q.y + 140 - h],
        [q.x + u - 14 + Math.sin(q.t * 1.5 + u) * 4, q.y + 140 - h],
      ],
      [0.66, 0.66, 0.7, q.a],
      M.PAPER,
      0,
      2,
    );
  line(
    b,
    q,
    [
      [112, 0],
      [120, 30],
    ],
    2.6,
  );
  b.shape(
    [
      [q.x + 146, q.y + 20],
      [q.x + 204, q.y + 20],
      [q.x + 192, q.y],
      [q.x + 158, q.y],
    ],
    [0.5, 0.5, 0.54, q.a],
    M.PAPER,
    0,
    2,
  );
};
export const bowl = (b, q) => {
  // 支离疏: bent double over his porridge
  line(
    b,
    q,
    [
      [-26, 0],
      [-34, 40],
      [-8, 78],
      [26, 66],
      [34, 44],
    ],
    11,
    [0.42, 0.42, 0.46],
  );
  line(
    b,
    q,
    [
      [-26, 2],
      [10, 26],
      [30, 0],
    ],
    7,
    [0.42, 0.42, 0.46],
  );
  b.disc(q.x + q.f * 40, q.y + 58, 15, [0.62, 0.62, 0.65, q.a], M.PAPER, 0, 16);
  b.shape(
    q.turned
      ? [
          [q.x + q.f * 62, q.y + 14],
          [q.x + q.f * 90, q.y + 14],
          [q.x + q.f * 98, q.y],
          [q.x + q.f * 54, q.y],
        ]
      : [
          [q.x + q.f * 50, q.y + 44],
          [q.x + q.f * 84, q.y + 44],
          [q.x + q.f * 76, q.y + 30],
          [q.x + q.f * 58, q.y + 30],
        ],
    [0.32, 0.32, 0.36, q.a],
    M.PAPER,
    0,
    2,
  );
};
export const seat = (b, q) => {
  // the empty place beside him
  line(
    b,
    q,
    [
      [-24, 0],
      [-24, 34],
      [24, 34],
      [24, 0],
    ],
    3,
  );
  if (q.fly) q.g.fx.butterfly(b, q.x, q.y + 50, 12 * q.a, q.t * 2, 0.2, [0.75, 0.2, 0.16, 1], 0.1);
};
export const ling = (b, q) => {
  // 小鱼灵 turns round once in the water
  const a = q.spin || Math.sin(q.t) * 0.3,
    y = q.y + 66,
    P = Array.from({ length: 7 }, (_, i) => {
      const u = i / 6 - 0.5;
      return [q.x + Math.cos(a + u * 0.7) * u * 74, y + Math.sin(a + u * 0.7) * u * 74];
    });
  b.tube(P, [0.8, 5, 9, 11, 10, 7, 2], [0.72, 0.36, 0.3, q.a], M.PAPER, 0.05, 0);
  for (const r of [46, 74]) b.quad(q.x, q.y + 30, r * 2, r * 0.5, 0, [...INK, 0.4 * q.a], M.RING, 0, 0.4);
};

// 落花: down to the ground, back up into the air, and down once more
export class Again {
  constructor(g, x) {
    Object.assign(this, { g, x, t: 0, a: 0, to: 0 });
    this.L = Array.from({ length: 64 }, (_, i) => ({
      x: (hash(i * 3.1) - 0.5) * 980,
      h: 90 + hash(i * 7.7) * 380,
      w: hash(i * 1.9),
      s: 6 + hash(i * 5.3) * 6,
    }));
  }

  update(dt) {
    this.a = damp(this.a, this.to, 2, dt);
    if (this.a > 0.05) this.t += dt;
  }

  draw(b) {
    if (this.a < 0.03) return;
    for (const q of this.L) {
      const t = this.t - q.w * 0.7,
        down = smooth(0, 1.6, t),
        up = smooth(2.2, 3.7, t),
        more = smooth(4.4, 6.4, t),
        u = down - up + more,
        y = lerp(q.h, 6, clamp(u));
      b.quad(
        this.x + q.x + Math.sin(this.t * 1.3 + q.w * 20) * 16,
        y,
        q.s * 1.6,
        q.s * 1.6,
        q.w * 9 + u * 5,
        [0.86, 0.34, 0.36, this.a],
        M.PETAL,
        0.08,
        u * 9 + q.w * 6,
      );
    }
  }
}

// 雨: it stops in front of the fish's mouth
export class Rain {
  constructor(g, x, mouth) {
    Object.assign(this, { g, x, mouth, t: 0, a: 0, to: 0, stop: 0 });
  }

  update(dt) {
    this.a = damp(this.a, this.to, 2, dt);
    if (!this.stop) this.t += dt;
  }

  draw(b) {
    if (this.a < 0.03) return;
    for (let i = 0; i < 46; i++) {
      const x = this.x + (hash(i * 2.3) - 0.5) * 620,
        y = this.mouth + 12 + ((((hash(i * 5.1) * 420 - this.t * 640) % 420) + 420) % 420);
      b.quad(x, y, 2.2, this.stop ? 9 : 24, 0, [...INK, 0.55 * this.a], M.GLOW, 0);
    }
  }
}

// 老葫芦: down the brook and under the bridge, and a few small fish behind it
export class Gourd {
  constructor(g, x0, x1, y) {
    Object.assign(this, { g, x: x0, x1, y, t: 0, v: 0 });
  }

  update(dt) {
    this.t += dt;
    if (!this.v) return;
    this.x -= this.v * dt;
  }

  draw(b) {
    if (!this.v || this.x < this.x1) return;
    const { x, t } = this,
      y = this.y + Math.sin(t * 1.6) * 3,
      r = Math.sin(t * 1.1) * 0.16 + 0.2,
      at = (u, v) => [x + u * Math.cos(r) - v * Math.sin(r), y + u * Math.sin(r) + v * Math.cos(r)],
      c = [0.62, 0.42, 0.2, 1];
    b.disc(...at(0, 6), 21, c, M.BODY, 0.06, 20);
    b.disc(...at(24, 9), 13, [0.7, 0.5, 0.26, 1], M.BODY, 0.06, 16);
    b.tube([at(34, 11), at(43, 14), at(47, 20)], [2.6, 2, 1], [0.3, 0.22, 0.1, 1], M.BODY, 0);
    b.quad(x, this.y - 7, 92, 10, 0, [0.9, 0.96, 1, 0.5], M.RING, 0.4, 0.3);
    for (let i = 0; i < 4; i++) {
      const X = x + 66 + i * 32,
        Y = this.y - 8 - (i % 2) * 7 + Math.sin(t * 5 + i) * 2;
      b.tube(
        [
          [X - 9, Y],
          [X, Y + Math.sin(t * 9 + i) * 1.4],
          [X + 11, Y + Math.sin(t * 9 + i + 1) * 3],
        ],
        [2.4, 3.2, 0.5],
        [0.24, 0.27, 0.3, 0.85],
        M.BODY,
        0.05,
      );
    }
  }
}

// one butterfly on a long way, with the picture after it
export class Lone {
  constructor(g, o) {
    Object.assign(this, { g, t: 0, x: 0, y: 0, on: 0, s: 13, c: [0.2, 0.66, 0.86, 1], still: 0, ...o });
  }

  update(dt) {
    this.t += dt;
  }

  draw() {}

  front(b) {
    if (!this.on) return;
    this.g.fx.butterfly(
      b,
      this.x,
      this.y,
      this.s,
      this.still ? 0.6 + Math.sin(this.t * 1.6) * 0.6 : this.t * 13,
      this.still ? 0.1 : Math.sin(this.t * 2) * 0.3,
      this.c,
      0.5,
    );
  }
}
