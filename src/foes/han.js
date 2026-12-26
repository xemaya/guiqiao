// 旱鱼灵: one of those who lived in the river, and has been dry for a hundred years. Bones again, with the head of a fish.
// The same as with every heap of bones: the blade first, then a seam while it lies about, and home. It leaves a little water where it fell.
import { hex } from '../util.js';
import { M } from '../batch.js';
import { Skull } from './skull.js';

const SKIN = hex(0xc9ad7c),
  DARK = hex(0x4a3524),
  NET = [0.36, 0.44, 0.42, 0.9],
  BLUE = [0.4, 0.85, 1, 1];

export class Han extends Skull {
  static is = { name: '旱鱼灵', moves: { rake: ['两爪', '白'], toss: ['扔头', '弹'] } };

  constructor(g, o) {
    super(g, { tint: [0.98, 0.84, 0.6, 1], ...o });
  }

  kill(lines, dir, pw, clean) {
    const g = this.g;
    super.kill(lines, dir, pw, clean);
    g.sfx('splash');
    g.fx.petals(this.x, this.y + 20, 10, [BLUE, [0.9, 1, 1, 1]], 300, 0.5);
    if (g.level.wet && this.ground && g.level.wet.length < 40) g.level.wet.push({ x: this.x, y: this.y, w: 78, t: 0 });
  }

  skull(b, x, y, s, r, back, f = 1) {
    fishHead(b, x, y, s * 23, r, f, back);
  }

  // half a net between the ribs
  overlay(b) {
    super.overlay(b);
    if (this.gone || this.down > 0) return;
    const { x, y, f, t } = this;
    for (let i = 0; i < 5; i++) {
      const u = -22 + i * 11,
        s = Math.sin(t * 2 + i) * 3;
      b.tube(
        [
          [x + f * u, y + 118 - i * 3],
          [x + f * (u + 9) + s, y + 88],
          [x + f * (u - 4) + s * 2, y + 58 + i * 5],
        ],
        [1, 1.2, 0.6],
        NET,
        M.BODY,
        0,
        0,
      );
    }
    for (let i = 0; i < 3; i++) {
      const v = 108 - i * 18;
      b.tube(
        [
          [x - f * 24, y + v],
          [x, y + v - 7],
          [x + f * 26, y + v + 2],
        ],
        [1, 1.2, 1],
        NET,
        M.BODY,
        0,
        0,
      );
    }
  }
}

// a dried fish's head, its mouth open. s: half as long as it is
export function fishHead(b, x, y, s, r, f = 1, back = false) {
  const c = Math.cos(r),
    n = Math.sin(r),
    at = (u, v) => [x + (u * f * c - v * n) * s, y + (u * f * n + v * c) * s],
    skin = back ? [0.5, 0.95, 1, 1] : SKIN;
  b.shape(
    [
      at(-1.05, 0.5),
      at(-0.3, 0.86),
      at(0.5, 0.62),
      at(1.25, 0.34),
      at(0.62, 0.1),
      at(1.12, -0.42),
      at(0.3, -0.62),
      at(-0.7, -0.62),
      at(-1.1, -0.1),
    ],
    DARK,
    M.BODY,
    0,
    3,
    ...at(-0.1, 0.1),
  );
  b.shape(
    [
      at(-0.95, 0.44),
      at(-0.28, 0.74),
      at(0.46, 0.52),
      at(1.1, 0.32),
      at(0.44, 0.1),
      at(0.98, -0.36),
      at(0.26, -0.5),
      at(-0.62, -0.5),
      at(-0.98, -0.08),
    ],
    skin,
    M.BODY,
    0.08,
    3,
    ...at(-0.1, 0.1),
  );
  // its gills, and what is left in the eye
  for (const u of [-0.5, -0.72])
    b.tube([at(u, 0.42), at(u + 0.12, 0), at(u, -0.36)], [1.4, 2, 1.2], DARK, M.BODY, 0, 0);
  b.disc(...at(0.16, 0.32), s * 0.2, DARK, M.BODY, 0, 12);
  b.disc(...at(0.18, 0.32), s * 0.1, BLUE, M.GLOW, 1.3, 10);
  b.glow(...at(0.18, 0.32), s * 1.1, BLUE, back ? 0.9 : 0.5);
}
