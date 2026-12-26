// Who was in the street when it stopped, and what was. None of them has moved for a hundred years, and nobody among them is asleep.
import { clamp, damp, hash, hex, lerp, PI, rnd } from '../../util.js';
import { M } from '../../batch.js';
import { Passer } from '../../people/passer.js';

const CLOTH = [
    [0.66, 0.56, 0.6, 1],
    [0.5, 0.56, 0.7, 1],
    [0.74, 0.6, 0.5, 1],
    [0.56, 0.62, 0.58, 1],
  ],
  SNOW = [0.93, 0.96, 1, 1],
  SHOE = hex(0xb8402c),
  STONE = [0.74, 0.74, 0.86, 1],
  STONE2 = [0.5, 0.5, 0.62, 1],
  CUT = [0.16, 0.15, 0.22, 1],
  REED = hex(0x8a7a58),
  HUSK = hex(0xb07c34),
  HUSK2 = hex(0xe0b060),
  ROPE = hex(0x6a4a2c),
  RED = hex(0xa8281c);

// in the middle of a step. pose: which; shoe: what he has in his hand
export class Held extends Passer {
  constructor(g, x, o = {}) {
    super(g, x, { y: 6, scale: 0.88, ...o });
    this.rig.tint = CLOTH[o.cloth || 0];
    this.rig.still = true;
  }

  update(dt) {
    this.t += dt;
    if (this.set) return;
    // one look at him is enough for good
    for (let i = 0; i < 24; i++)
      this.rig.update(0.05, this.x, this.y + (this.up || 0), this.f, this.pose || 'sleep', this.mod || null, 20);
    this.set = 1;
  }

  draw(b, x, hw) {
    if (x !== undefined && Math.abs(this.x - x) > hw + 200) return;
    this.rig.draw(b);
    const [hx, hy] = this.rig.j.head,
      f = this.f;
    b.shape(
      [
        [hx - 14, hy + 8],
        [hx - 8, hy + 16],
        [hx + 4, hy + 18],
        [hx + 13, hy + 12],
        [hx + 14, hy + 7],
        [hx, hy + 9],
      ],
      SNOW,
      M.BODY,
      0.15,
      4,
    );
    b.quad(hx - f * 18, hy - 25, 24, 9, f * 0.2, SNOW, M.DISC, 0.15);
    if (this.shoe) {
      // a child's, with a tiger's face sewn on it
      const [X, Y] = [this.x + f * 47, this.y + 96];
      b.tube(
        [
          [this.x + f * 14, this.y + 108],
          [this.x + f * 32, this.y + 100],
          [X - f * 4, Y + 5],
        ],
        [6, 5, 4.4],
        [0.2, 0.16, 0.2, 1],
        M.BODY,
        0.03,
      );
      b.shape(
        [
          [X - f * 9, Y + 6],
          [X + f * 2, Y + 5],
          [X + f * 13, Y + 1],
          [X + f * 14, Y - 6],
          [X - f * 9, Y - 6],
        ],
        SHOE,
        M.BODY,
        0.1,
        3,
      );
      b.disc(X + f * 9, Y - 1, 2, [1, 0.9, 0.6, 1], M.BODY, 0.3, 7);
    }
  }
}

// a crane that was coming down on somebody's roof, and never got there
export class Bird {
  constructor(g, x, y, f = 1) {
    Object.assign(this, { g, x, y, f });
  }

  update() {}

  draw(b, x, hw) {
    const { f } = this,
      X = this.x,
      Y = this.y;
    if (Math.abs(X - x) > hw + 100) return;
    const at = (u, v) => [X + f * u, Y + v];
    for (const s of [1, 0.7])
      b.shape(
        [at(-10, 2), at(6, 6), at(-6 - 20 * s, 44 * s), at(-34 * s, 74 * s), at(-40 * s, 40 * s)],
        s > 0.9 ? [0.86, 0.88, 0.94, 1] : [0.6, 0.62, 0.74, 1],
        M.PAPER,
        0.06,
        5,
      );
    b.shape([at(-28, -2), at(-6, 9), at(16, 6), at(22, 0), at(4, -7), at(-20, -8)], [0.92, 0.94, 1, 1], M.BODY, 0.1, 5);
    b.tube([at(18, 2), at(34, 12), at(46, 8)], [4, 3, 1.6], [0.92, 0.94, 1, 1], M.BODY, 0.1);
    b.tube([at(44, 9), at(60, 4)], [1.8, 0.5], [0.2, 0.18, 0.22, 1], M.BODY, 0);
    b.tube([at(-24, -4), at(-62, -14)], [1.6, 0.8], [0.2, 0.18, 0.22, 1], M.BODY, 0);
  }
}

// 断碑, half of it: what is on it is written into the air above (level.writing)
export class Stele {
  constructor(g, x) {
    Object.assign(this, { g, x });
  }

  update() {}

  draw(b, x, hw) {
    const X = this.x;
    if (Math.abs(X - x) > hw + 160) return;
    const at = (u, v) => [X + u + v * 0.09, v];
    b.quad(X + 4, 8, 190, 22, 0, STONE2, M.BODY, 0.02);
    b.shape(
      [at(-60, 14), at(60, 14), at(58, 196), at(30, 214), at(12, 190), at(-20, 226), at(-58, 208)],
      STONE,
      M.BODY,
      0.05,
      6,
    );
    b.shape([at(-48, 26), at(48, 26), at(46, 180), at(12, 176), at(-20, 206), at(-46, 194)], STONE2, M.BODY, 0.02, 4);
    // the strokes in it: three columns, the last one broken off
    for (const [u, n] of [
      [30, 5],
      [0, 6],
      [-30, 6],
    ])
      for (let i = 0; i < n; i++) {
        const v = 160 - i * 23;
        for (let j = 0; j < 4; j++) {
          const h = hash(i * 7 + j * 3 + u);
          b.quad(
            ...at(u + (hash(j + i) - 0.5) * 10, v + (h - 0.5) * 12),
            h > 0.5 ? 13 : 2.4,
            h > 0.5 ? 2.2 : 12,
            0,
            CUT,
            M.BODY,
            0.05,
          );
        }
      }
    b.quad(...at(-28, 214), 60, 12, 0.1, SNOW, M.DISC, 0.15);
    b.quad(...at(44, 204), 34, 9, -0.4, SNOW, M.DISC, 0.15);
    for (let i = 0; i < 20; i++) {
      const u = -104 + i * 11 + hash(i) * 8,
        h = 30 + hash(i * 3.3) * 50,
        l = (hash(i * 1.7) - 0.4) * 26;
      b.tube(
        [
          [X + u, 0],
          [X + u + l * 0.4, h * 0.6],
          [X + u + l, h],
        ],
        [1.8, 1.3, 0.4],
        REED,
        M.BODY,
        0.03,
      );
    }
  }
}

// 五石之瓠: too big for a ladle, too big for anything. He was going to split it. It hangs on the wall of his yard, whole
export class Gourd {
  constructor(g, x, y) {
    Object.assign(this, { g, x, y });
  }

  update() {}

  draw(b, x, hw) {
    const X = this.x,
      Y = this.y;
    if (Math.abs(X - x) > hw + 200) return;
    // the wall
    b.quad(X, 128, 440, 256, 0, [0.78, 0.74, 0.84, 1], M.BODY, 0.06);
    b.quad(X, 20, 446, 40, 0, STONE2, M.BODY, 0.03);
    b.quad(X, 264, 474, 20, 0, [0.36, 0.4, 0.56, 1], M.BODY, 0.05);
    for (let i = 0; i < 17; i++) b.disc(X - 224 + i * 28, 254, 9, [0.42, 0.46, 0.62, 1], M.BODY, 0.06, 9);
    b.quad(X, 277, 470, 12, 0, SNOW, M.BODY, 0.2);
    for (let i = 0; i < 6; i++) b.quad(X - 170 + i * 68, 70 + (i % 3) * 62, 40, 2, 0, STONE2, M.BODY, 0);
    // and it
    b.disc(X, Y - 42, 76, STONE2, M.BODY, 0, 26);
    b.disc(X, Y - 40, 72, HUSK, M.BODY, 0.08, 26);
    b.disc(X, Y + 44, 46, HUSK, M.BODY, 0.08, 22);
    b.disc(X - 22, Y - 22, 38, HUSK2, M.BODY, 0.14, 20);
    b.disc(X - 13, Y + 54, 21, HUSK2, M.BODY, 0.14, 16);
    b.tube(
      [
        [X, Y + 86],
        [X + 4, Y + 104],
        [X + 14, Y + 112],
      ],
      [6, 4, 2],
      ROPE,
      M.BODY,
      0.03,
    );
    // an old rope round its waist, just the right length for somebody else's
    b.tube(
      Array.from({ length: 9 }, (_, i) => [X - 42 + i * 10.5, Y + 12 - Math.sin((i / 8) * PI) * 9]),
      Array(9).fill(4),
      ROPE,
      M.BODY,
      0.05,
    );
    b.tube(
      [
        [X + 14, Y + 4],
        [X + 18, Y - 50],
        [X + 4, Y - 110],
      ],
      [3, 2.4, 2],
      ROPE,
      M.BODY,
      0.05,
    );
    b.tube(
      [
        [X + 2, Y + 88],
        [X, Y + 112],
      ],
      [2.4, 2.4],
      ROPE,
      M.BODY,
      0.03,
    );
  }
}

// lines somebody has drawn across the whole sky with a carpenter's ink pot. 天工's yard, seen from below
export class Rules {
  constructor(g, x0, x1) {
    Object.assign(this, { g, x0, x1, t: 0 });
  }

  update(dt) {
    this.t += dt;
  }

  draw(b, x, hw) {
    if (x + hw < this.x0 - 400 || x - hw > this.x1 + 400) return;
    for (let i = 0; i < 16; i++) {
      const p = 0.55 + hash(i * 2.7) * 0.3,
        X = x * (1 - p) + lerp(this.x0, this.x1, i / 15) * p,
        y = 250 + hash(i * 5.9) * 380,
        L = 500 + hash(i) * 500,
        a = i % 4 === 3 ? 0.5 : i % 4 === 1 ? -0.02 : 0.02,
        k = clamp((x + hw * 0.4 - this.x0) / 500) * clamp((this.x1 + 500 - x) / 500),
        A = 0.3 * k;
      if (A <= 0.01) continue;
      const u = [Math.cos(a) * L, Math.sin(a) * L];
      b.tube(
        [
          [X - u[0], y - u[1]],
          [X + u[0], y + u[1]],
        ],
        [0.9, 0.9],
        [1, 0.78, 0.4, A],
        M.GLOW,
        0.5,
      );
      for (const s of [-1, 1]) b.quad(X + u[0] * s, y + u[1] * s, 6, 6, PI / 4, [1, 0.8, 0.45, A * 1.6], M.GLOW, 0.5);
    }
  }
}

// the edge of everything, and a low table on it. on: he is still there
export class Brim {
  constructor(g, x) {
    Object.assign(this, { g, x, t: 0, gone: 0, out: false });
  }

  update(dt) {
    this.t += dt;
    this.gone = damp(this.gone, this.out ? 1 : 0, 2, dt);
  }

  draw(b, x, hw) {
    const X = this.x + 700;
    if (X - x > hw + 400) return;
    // a sheet of paper, torn off
    const P = [];
    for (let i = 0; i <= 9; i++) P.push([X - 40 + (hash(i * 3.3) - 0.5) * 34 - i * 5, -4 - i * 26]);
    b.shape(
      [[X - 1500, -2], [X - 20, -2], ...P, [X - 1500, -240]],
      [0.93, 0.91, 0.86, 1],
      M.BODY,
      0.3,
      6,
      X - 700,
      -100,
    );
    b.tube(
      [[X - 900, -2], [X - 300, -1], [X - 22, -2], ...P],
      [0.4, 1.4, 1.8, ...P.map(() => 1.2)],
      [0.1, 0.1, 0.11, 0.8],
      M.GLOW,
      0,
    );
  }

  // the pot he left on the table goes on ringing, a little
  front(b) {
    if (this.gone < 0.05) return;
    const X = this.x - 2,
      k = this.gone,
      u = (this.t % 4.6) / 1.4,
      line = [0.16, 0.13, 0.11, k],
      wood = [0.35, 0.23, 0.15, k];
    b.quad(X - 66, 58, 130, 9, 0, wood, M.BODY, 0.03);
    for (const s of [-1, 1]) b.quad(X - 66 + s * 50, 28, 8, 54, s * 0.1, wood, M.BODY, 0.03);
    b.shape(
      [
        [X - 90, 92],
        [X - 42, 92],
        [X - 44, 76],
        [X - 54, 63],
        [X - 78, 63],
        [X - 88, 76],
      ],
      [0.48, 0.32, 0.22, k],
      M.BODY,
      0.03,
      6,
    );
    b.quad(X - 66, 92, 48, 9, 0, line, M.DISC, 0);
    if (u < 1) b.quad(X - 66, 92, 60 + u * 150, 14 + u * 34, 0, [0.2, 0.2, 0.22, 0.5 * (1 - u) * k], M.RING, 0, 0.3);
  }
}

export const spill = (g, x, y, n = 12) => {
  for (let i = 0; i < n; i++)
    g.fx.add({
      x: x + rnd(-8, 8),
      y: y + rnd(-4, 6),
      vx: rnd(-46, 46),
      vy: rnd(-30, 20),
      g: 60,
      drag: 1,
      life: rnd(1, 1.8),
      size: rnd(2, 5),
      c: SNOW,
      m: M.DISC,
      e: 0.3,
    });
};
