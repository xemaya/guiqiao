// The bed of the river: cracks in it, the foam that holds the boats up, the long table on the painted one. What is painted over the ground, and the only things on this road that move by themselves.
import { clamp, damp, hash, hex, PI, rnd } from '../../util.js';
import { M } from '../../batch.js';
import { Rule } from '../../rules/rule.js';

const CRACK = [0.2, 0.12, 0.07, 1],
  HULL = hex(0x5a3a28),
  RAIL = hex(0xc08a48),
  FOAM = [0.86, 0.95, 1, 1],
  BOARD = hex(0x7a3626),
  CLOTH = hex(0xa8322a),
  WARE = [hex(0xe8efe8), hex(0x7fb2b0), hex(0xd8a850)];

export const bubble = (b, x, y, r, a = 1, c = FOAM) => {
  b.disc(x, y, r, [c[0], c[1], c[2], 0.13 * a], M.GLOW, 0.5, 14);
  b.quad(x, y, r * 2.4, r * 2.4, 0, [c[0], c[1], c[2], 0.7 * a], M.RING, 0.7, 0.4);
  b.quad(x - r * 0.34, y + r * 0.36, r * 0.42, r * 0.3, 0.6, [1, 1, 1, 0.9 * a], M.DISC, 1);
};

export class Bed extends Rule {
  constructor(g, level) {
    super(g, level);
    this.t = 0;
    this.boats = level.plats.filter((q) => q.boat);
    for (const q of this.boats) Object.assign(q, { y0: q.y, v: 0, d: 0, hide: true });
    this.wet = level.wet = []; // [x, how wide]: what the dry ones leave behind stays there
    this.table = { a: 9960, b: 10980, t: -1, broken: 0 };
  }

  puddle(x, y, w = 70) {
    if (this.wet.length < 40) this.wet.push({ x, y, w, t: 0 });
  }

  step(dt) {
    this.t += dt;
    const p = this.g.player;
    for (const q of this.boats) {
      const on = p.ground && Math.abs(p.y - q.y) < 14 && p.x > q.x0 - 10 && p.x < q.x1 + 10;
      q.d = damp(q.d, on ? -16 : 0, 5, dt);
      q.y = q.y0 + q.d + Math.sin(this.t * 1.1 + q.x0) * 5;
    }
    for (const q of this.wet) q.t += dt;
    this.dishes(dt);
  }

  // the table goes last: when nobody sits at it any more, everything on it falls apart at once
  dishes(dt) {
    const g = this.g,
      T = this.table;
    if (T.broken) return;
    const left = g.foes.filter((e) => e.kind === 'zui' && !e.gone).length;
    if (left) T.seen = 1;
    if (!T.seen || left || g.seq) return;
    T.t = T.t < 0 ? 0 : T.t + dt;
    if (T.t < 0.35) return;
    T.broken = 1;
    if (Math.abs(g.player.x - (T.a + T.b) / 2) > 1600) return;
    for (let i = 0; i < 12; i++)
      g.after(i * 0.05, () => {
        const x = T.a + ((i + 0.5) / 12) * (T.b - T.a);
        g.sfx(i % 3 ? 'shard' : 'break');
        g.fx.petals(x, 92, 6, WARE, 420, 0);
        g.fx.spark(x, 90, PI / 2, 4, [1, 0.94, 0.8, 1], 520, 1.4);
      });
    g.shake(5);
  }

  draw(b, x, hw) {
    const { t } = this,
      lv = this.level;
    // cracks, wherever the ground is mud
    const [A, B] = lv.boat;
    for (let i = Math.floor((x - hw) / 150) - 1; i * 150 < x + hw + 150; i++) {
      const X = i * 150 + hash(i) * 90;
      if ((X > A - 60 && X < B + 60) || lv.floorAt(X, 4) !== 0) continue;
      const P = [[X, -5]];
      for (let k = 1; k < 5; k++)
        P.push([X + (hash(i * 9 + k) - 0.5) * 60 + (hash(i + 5) - 0.5) * 34 * k, -5 - k * (9 + hash(i * 3 + k) * 13)]);
      b.tube(P, [6, 4.4, 3, 1.8, 0.6], CRACK, M.BODY, 0, 0);
      const s = hash(i + 77) > 0.5 ? 1 : -1;
      b.tube(
        [P[2], [P[2][0] + s * 34, P[2][1] - 12], [P[2][0] + s * 58, P[2][1] - 38]],
        [2.2, 1.6, 0.4],
        CRACK,
        M.BODY,
        0,
        0,
      );
    }
    for (const q of this.wet) if (Math.abs(q.x - x) < hw + 100) wetSpot(b, q, t);
    for (const q of this.boats) if (Math.abs((q.x0 + q.x1) / 2 - x) < hw + 300) this.skiff(b, q);
    // foam under the ones in the sky
    for (const o of lv.props) {
      if (!o.boat) continue;
      const X = o.x * o.p + x * (1 - o.p);
      if (Math.abs(X - x) > hw + 300) continue;
      this.hang(b, X, o.y + 14, o.w, o.p, o.x);
    }
    const T = this.table;
    if (Math.abs((T.a + T.b) / 2 - x) < hw + 700) this.board(b, T);
  }

  // a boat of the sky: its hull, and the foam that carries it
  hang(b, x, y, w, p, s) {
    const a = 0.35 + p * 0.7,
      h = w * 0.16,
      c = [HULL[0] * 1.7, HULL[1] * 1.7, HULL[2] * 1.9, Math.min(1, a + 0.25)];
    b.shape(
      [
        [x - w * 0.62, y + h * 0.5],
        [x + w * 0.62, y + h * 0.5],
        [x + w * 0.46, y - h * 0.6],
        [x - w * 0.46, y - h * 0.6],
      ],
      c,
      M.PAPER,
      0.1,
      6,
    );
    for (let i = 0; i < 9; i++) {
      const u = (hash(i + s) + this.t * (0.03 + hash(i * 3 + s) * 0.03)) % 1;
      bubble(
        b,
        x + (hash(i * 7 + s) - 0.5) * w * 0.8 + Math.sin(this.t + i) * 6,
        y - h * 0.6 - (1 - u) * 260 * (0.6 + p),
        (5 + hash(i * 5 + s) * 13) * (0.5 + p),
        a * Math.min(1, u * 5),
      );
    }
  }

  skiff(b, q) {
    const x = (q.x0 + q.x1) / 2,
      w = q.x1 - q.x0,
      y = q.y,
      deep = Math.min(420, q.y0 + 260);
    for (let i = 0; i < 15; i++) {
      const u = (hash(i + q.x0) + this.t * (0.1 + hash(i * 3) * 0.08)) % 1,
        r = 7 + hash(i * 5 + q.x0) * 17;
      bubble(b, x + (hash(i * 7) - 0.5) * w * 0.74 * (0.4 + u * 0.6), y - 36 - (1 - u) * deep, r, Math.min(1, u * 4));
    }
    b.shape(
      [
        [x - w * 0.56, y + 12],
        [x - w * 0.5, y - 2],
        [x + w * 0.5, y - 2],
        [x + w * 0.56, y + 12],
        [x + w * 0.4, y - 34],
        [x - w * 0.4, y - 34],
      ],
      HULL,
      M.BODY,
      0.04,
      6,
      x,
      y - 16,
    );
    b.tube(
      [
        [x - w * 0.56, y + 10],
        [x - w * 0.48, y],
        [x + w * 0.48, y],
        [x + w * 0.56, y + 10],
      ],
      [4, 4.6, 4.6, 4],
      RAIL,
      M.BODY,
      0.08,
    );
  }

  board(b, T) {
    const y = 74;
    for (let x = T.a + 60; x < T.b; x += 220)
      b.tube(
        [
          [x, y - 8],
          [x - 8, 2],
        ],
        [7, 5],
        HULL,
        M.BODY,
        0.02,
      );
    b.shape(
      [
        [T.a, y + 6],
        [T.b, y + 6],
        [T.b - 6, y - 10],
        [T.a + 6, y - 10],
      ],
      BOARD,
      M.BODY,
      0.05,
      5,
    );
    for (let i = 0; i < 9; i++) {
      const x = T.a + 60 + i * ((T.b - T.a - 120) / 8);
      b.shape(
        [
          [x - 34, y + 7],
          [x + 34, y + 7],
          [x + 30, y - 26],
          [x, y - 40],
          [x - 30, y - 26],
        ],
        CLOTH,
        M.PAPER,
        0.08,
        4,
      );
    }
    if (T.broken) return;
    for (let i = 0; i < 22; i++) {
      const x = T.a + 24 + i * ((T.b - T.a - 48) / 21),
        c = WARE[i % 3],
        h = i % 4 === 1 ? 30 : 10,
        r = i % 4 === 1 ? 6 : 11;
      b.shape(
        [
          [x - r, y + 7 + h],
          [x + r, y + 7 + h],
          [x + r * 0.6, y + 7],
          [x - r * 0.6, y + 7],
        ],
        c,
        M.BODY,
        0.12,
        3,
      );
      if (i % 4 === 2)
        for (let k = 0; k < 3; k++) bubble(b, x + (k - 1) * 7, y + 22 + Math.sin(this.t * 2 + i + k) * 2, 5, 0.8);
    }
  }
}

// clear water in a hollow
export function wetSpot(b, q, t) {
  const k = clamp(q.t * 2.2),
    w = q.w * k,
    y = (q.y || 0) + 2;
  b.quad(q.x, y, w * 2.1, 15 * k, 0, [0.05, 0.16, 0.2, 0.75], M.DISC, 0.1);
  b.quad(q.x, y + 1, w * 1.8, 10 * k, 0, [0.42, 0.8, 0.92, 0.72], M.DISC, 0.45);
  b.quad(q.x + Math.sin(t * 1.3 + q.x) * w * 0.2, y + 2, w * 0.7, 3.4, 0, [0.94, 1, 1, 0.9], M.DISC, 1);
}
export const splash = (g, x, y, n = 10) => {
  g.fx.spark(x, y, PI / 2, n, [0.6, 0.92, 1, 1], 620, 1.2);
  g.fx.petals(
    x,
    y,
    Math.round(n / 2),
    [
      [0.7, 0.95, 1, 0.9],
      [0.95, 1, 1, 0.9],
    ],
    300 + rnd(80),
    0.3,
  );
  g.sfx('splash');
};
