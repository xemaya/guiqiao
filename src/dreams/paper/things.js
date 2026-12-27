// What stands about on the last page: the small fire she carries, whoever is still sitting in the seven dreams, and what comes down the brook in the morning.
import { cutout } from '../../drawings/cutout.js';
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
    const choice = this.g.scn.choice;
    const [x, y] = this.at || this.g.scn.grip?.lapel || (choice?.on && choice.lapel) || lapel(p);
    // on white it needs something round it to be seen by
    b.glow(x, y, 60, [0.9, 0.42, 0.1, 1], 0.2 * this.a);
    wick(b, x, y, this.t, this.a);
  }
}

// one of those the dream has kept: a painting, as thin as ink on this paper. gone: he turns into butterflies, and nobody cries out
export class Kept {
  constructor(g, x, o) {
    Object.assign(this, { g, x, y: 0, f: 1, s: 0.9, a: 0, to: 0, t: hash(x) * 9, col: FLAME, out: 0, ...o });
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
    const { cast, n, f, s } = this;
    if (this.sketch) return this.sketch(b, this);
    const q = frameOf(cast, n);
    if (!q) return;
    const br = 1 + Math.sin(this.t * 1.8) * 0.008,
      k = s * q.s;
    if (this.reflection) {
      // She looks down at her reflection instead of turning her whole
      // silhouette inside out. The wave reaches the reflected hair last.
      stamp(
        b,
        cast,
        n,
        (u, v) => {
          const depth = (q.o[1] - v) * k;
          return [
            this.x + f * (u - q.o[0]) * k + Math.sin(depth * 0.24 - this.t * 4.6) * depth * 0.03,
            this.y - 2 - depth * 0.62,
          ];
        },
        { tint: [0.16, 0.25, 0.33, 1], alpha: this.a * 0.3 * this.reflection },
      );
    }
    stamp(
      b,
      cast,
      n,
      (u, v, w) => [
        this.x + f * (u - q.o[0]) * k + Math.sin(this.t * 1.6 + v * 0.02) * 3 * (w || 0),
        this.y + (q.o[1] - v) * k * br,
      ],
      { tint: this.tint || [0.62, 0.62, 0.66, 1], alpha: this.a * 0.86 },
    );
    this.after?.(b, this);
  }
}

// Fragments of the road. The fish still breathes and the empty seat
// still receives one butterfly while the ink around them drains away.
const wash = (q) => ({ alpha: q.a * 0.88, tint: [0.68, 0.68, 0.7, 1] });
export const fish = (b, q) =>
  cutout(b, 'last', 'carp.open', q.x - 12, q.y + 59, 323 * q.f, 110, {
    ...wash(q),
    angle: 0.18 + 0.035 * Math.sin(q.t * 1.35),
  });
export const bowl = (b, q) => {
  const u = q.turned || 0;
  const x = q.x + q.f * lerp(58, 77, u);
  const y = lerp(43, 10, u) + 12 * Math.sin(Math.PI * u);
  cutout(b, 'last', 'end.bowl', x, y, 34 * q.f, 21, { ...wash(q), angle: u * Math.PI });
};
export const seat = (b, q) => {
  cutout(b, 'last', 'end.seat', q.x, q.y + 16, 72, 34, wash(q));
  if (q.fly) q.g.fx.butterfly(b, q.x, q.y + 50, 12 * q.a, q.t * 2, 0.2, [0.75, 0.2, 0.16, 1], 0.1);
};
export const ling = (b, q) => {
  // 小鱼灵 turns round once in the water
  const a = q.spin || Math.sin(q.t) * 0.3,
    y = q.y + 66;
  cutout(b, 'last', 'end.ling', q.x, y, -81, 29, { angle: a, alpha: q.a });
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
      r = Math.sin(t * 1.1) * 0.16 + 0.2;
    cutout(b, 'last', 'gate.gourd', x + 11, y + 9, 44, 69, { angle: r - Math.PI / 2 });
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
    if (!this.on || this.g.r.tex['opening/wing']) return;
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
