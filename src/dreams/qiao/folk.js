// The street is frozen in the middle of an ordinary step. The shoe, cloth and snow
// are part of the same painting, so the spell cannot leave a second arm behind.
import { clamp, damp, hash, lerp, PI, rnd } from '../../util.js';
import { M } from '../../batch.js';
import { Passer } from '../../people/passer.js';
import { cutout } from '../../drawings/cutout.js';

const SNOW = [0.93, 0.96, 1, 1];
export class Held extends Passer {
  constructor(g, x, o = {}) {
    super(g, x, { y: 6, scale: 0.91, ...o, like: 'still', sheet: 'bronze', names: { sleep: String(o.frame ?? 0) } });
    this.rig.tint = [0.8, 0.8, 0.87, 1];
    this.rig.still = true;
  }
  update() {
    if (this.set) return;
    this.rig.update(0, this.x, this.y + (this.up || 0), this.f, 'sleep');
    this.set = true;
  }
}

export class Bird {
  constructor(g, x, y, f = 1) {
    Object.assign(this, { g, x, y, f });
  }
  update() {}
  draw(b, x, hw) {
    if (Math.abs(this.x - x) <= hw + 100) cutout(b, 'bronze', 'still.bird', this.x, this.y, 87 * this.f, 62);
  }
}

export class Stele {
  constructor(g, x) {
    Object.assign(this, { g, x });
  }
  update() {}
  draw(b, x, hw) {
    if (Math.abs(this.x - x) > hw + 160) return;
    cutout(b, 'bronze', 'gate.stele', this.x, 106, 162, 220);
    // The truncated epitaph is read above the actual stone by level.writing.
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 5 - j; i++) {
        const X = this.x + 22 * (j - 1),
          Y = 53 + i * 19;
        for (let k = 0; k < 3; k++)
          b.quad(
            X + hash(i * 5 + k) * 8 - 4,
            Y + hash(j * 7 + k + i) * 7,
            k === 2 ? 1.8 : 8,
            k === 2 ? 10 : 1.9,
            0.05,
            [0.72, 0.63, 0.43, 0.54],
            M.PAPER,
            0.03,
          );
      }
  }
}

export class Gourd {
  // Clear the suspended letter at 8270 without moving its pickup or the trigger.
  constructor(g, x, y) {
    Object.assign(this, { g, x: x - 118, y });
  }
  update() {}
  draw(b, x, hw) {
    if (Math.abs(this.x - x) > hw + 460) return;
    cutout(b, 'bronze', 'gate.wall', this.x, 123, 710, 252);
    b.tube(
      [
        [this.x + 5, 235],
        [this.x + 3, this.y + 61],
        [this.x + 7, this.y + 4],
      ],
      [1.9, 1.7, 1.4],
      [0.26, 0.13, 0.08, 1],
      M.BODY,
      0.04,
    );
    cutout(b, 'bronze', 'gate.gourd', this.x, this.y - 2, 105, 147);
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
