// The bed of the river: cracks in it, the foam that holds the boats up, the long table on the painted one. What is painted over the ground, and the only things on this road that move by themselves.
import { clamp, damp, hash, hex, PI, rnd } from '../../util.js';
import { M } from '../../batch.js';
import { cutout } from '../../drawings/cutout.js';
import { Rule } from '../../rules/rule.js';

const FOAM = [0.86, 0.95, 1, 1],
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
    // Fissures are in the dry ground plate. Only wet patches cover them.
    for (const q of this.wet) if (Math.abs(q.x - x) < hw + 100) wetSpot(b, q, t);
    for (const q of this.boats) if (Math.abs((q.x0 + q.x1) / 2 - x) < hw + 300) this.skiff(b, q);
    // foam under the ones in the sky
    for (const o of lv.props) {
      if (!o.boat) continue;
      const X = o.x * o.p + x * (1 - o.p);
      if (Math.abs(X - x) > hw + 300) continue;
      this.hang(b, X, o.y + 14, o.w, o.p, o.x);
    }
    if (Math.abs(x - 8955) < hw + 230) {
      for (const sign of [-1, 1]) {
        const foot = 8955 + sign * 118;
        cutout(b, 'delta', 'lock.timber', foot, 65, 35, 208, { angle: -sign * 0.1 });
        cutout(b, 'delta', 'lock.timber', foot - sign * 32, 117, 20, 112, { angle: sign * 0.76 });
      }
    }
    const T = this.table;
    if (Math.abs((T.a + T.b) / 2 - x) < hw + 700) this.board(b, T);
  }

  // a boat of the sky: its hull, and the foam that carries it
  hang(b, x, y, w, p, s) {
    const a = 0.35 + p * 0.7,
      h = 15;
    for (let i = 0; i < 6; i++) {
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
    // The gunwale is at 44% of the cut-out height, not the top of the bow.
    cutout(b, 'delta', 'hull.skiff', x, y - 4, w + 12, 61);
  }

  board(b, T) {
    // A narrow balcony leads into the hall. Its supports remain behind the fighters.
    for (const x of [9584, 9916]) {
      cutout(b, 'delta', 'lock.post', x, 132, 27, 270, { tint: [0.78, 0.41, 0.25, 1] });
      cutout(b, 'delta', 'lock.timber', x + (x < 9700 ? 37 : -37), 224, 14, 104, {
        angle: x < 9700 ? -0.79 : 0.79,
        tint: [0.85, 0.56, 0.38, 1],
      });
    }
    const w = (T.b - T.a) / 5;
    for (const x of [T.a, T.b]) {
      b.tube(
        [
          [x, 505],
          [x, 360],
        ],
        [1.3, 1.3],
        [0.25, 0.12, 0.05, 0.8],
        M.BODY,
        0,
      );
      cutout(b, 'barge', 'banquet.light', x, 317, 55, 96, { angle: Math.sin(this.t + x) * 0.03 });
      b.glow(x, 319, 63, [1, 0.56, 0.17, 1], 0.55);
    }
    for (let i = 0; i < 5; i++) {
      const x = T.a + (i + 0.5) * w;
      cutout(b, 'barge', 'banquet.table', x, 38, w + 2, 79);
      if (T.broken) continue;
      cutout(b, 'barge', 'banquet.cup', x + 9, 91, i % 2 === 1 ? -53 : 53, 39);
      for (let k = 0; k < 3; k++) bubble(b, x - 14 + (k - 1) * 7, 86 + Math.sin(this.t * 2 + i + k) * 2, 5, 0.75);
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
