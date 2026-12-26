// 支离疏: a crooked man in the mouth of the hollow tree. His chin is down at his navel, his shoulders are above his head, and nobody ever had a use for him.
// Poses: sit; hold (he has her sword across his hands and turns it over). Not painted yet (docs/剧情/画单.md): plain shapes.
import { damp, hex } from '../util.js';
import { M } from '../batch.js';
import { Person, tone } from './person.js';

const COAT = hex(0x8d7456),
  PATCH = [hex(0xa86a44), hex(0x5f8078), hex(0xb89c62)],
  FOLD = hex(0x57473a),
  SKIN = hex(0xdcae86),
  HAIR = hex(0x2c2a28),
  GREY = hex(0x8f8a7e),
  STRAW = hex(0xa98c52),
  STEEL = [0.78, 0.92, 1, 1];

export class Li extends Person {
  constructor(g, o) {
    super(g, 'li', { gap: 0.085, seat: 176, w: 40, ...o });
    this.k = 0; // her sword is in his hands
    this.nod = 0;
    this.f0 = this.f;
  }

  act(dt) {
    this.k = damp(this.k, this.pose === 'hold' ? 1 : 0, 6, dt);
    this.nod = damp(this.nod, 0, 3, dt);
  }

  // he slaps his knee
  laugh() {
    this.nod = 1;
  }

  over(b, at) {
    if (this.k > 0.02) this.sword(b, at);
  }

  sword(b, at) {
    const r = Math.sin(this.t * 0.9) * 0.16,
      c = Math.cos(r),
      s = Math.sin(r),
      q = (u, v) => at(30 + u * c - v * s, 50 + u * s + v * c),
      a = this.alpha * this.k;
    b.tube([q(-46, 0), q(20, 1), q(62, 0)], [1.8, 1.8, 0.5], tone(STEEL, a), M.GLOW, 0.5, 0);
    b.tube([q(-62, 0), q(-46, 0)], [2.6, 2.6], tone(FOLD, a), M.PAPER, 0.5);
    const u = ((this.t * 0.55) % 1.7) * 60 - 46;
    if (u < 60) b.glow(...q(u, 0), 18, STEEL, 0.9 * a);
  }

  sketch(b, at) {
    const a = this.alpha,
      br = Math.sin(this.t * 1.4) * 0.9,
      shake = Math.sin(this.t * 17) * this.nod * 2.4,
      coat = tone(COAT, a),
      fold = tone(FOLD, a);
    // the back: higher than anything else on him
    b.shape(
      [
        at(-70, 0),
        at(-68, 18),
        at(-60, 48 + br),
        at(-50, 82 + br),
        at(-32, 106 + br),
        at(-8, 112 + br),
        at(12, 100 + br),
        at(24, 78 + br),
        at(30, 50),
        at(62, 26),
        at(78, 9),
        at(80, 0),
      ],
      coat,
      M.PAPER,
      0.55,
      9,
      ...at(-10, 44),
    );
    // patched so often that little of the coat is left
    for (const [i, x, y, w, h, r] of [
      [0, -44, 58, 22, 18, 0.5],
      [1, -18, 84, 20, 16, 0.2],
      [2, -34, 24, 24, 17, -0.1],
      [1, 34, 22, 20, 14, -0.5],
      [0, 4, 40, 17, 19, 0.1],
    ])
      b.shape(
        [
          [-0.5, -0.5],
          [0.5, -0.45],
          [0.46, 0.5],
          [-0.52, 0.44],
        ].map(([u, v]) =>
          at(x + u * w * Math.cos(r) - v * h * Math.sin(r), y + br * 0.7 + u * w * Math.sin(r) + v * h * Math.cos(r)),
        ),
        tone(PATCH[i], a),
        M.PAPER,
        0.5,
        2.5,
      );
    for (const L of [
      [at(-30, 100 + br), at(-46, 60), at(-54, 4)],
      [at(-4, 104 + br), at(-14, 58), at(-8, 4)],
      [at(26, 48), at(40, 26), at(48, 3)],
    ])
      b.tube(L, [0.8, 1.7, 0.6], fold, M.PAPER, 0.45, 0);
    // the knees, drawn up, and straw shoes
    b.tube([at(12, 10), at(38, 40), at(56, 8)], [10, 11, 8], coat, M.PAPER, 0.57);
    b.tube([at(50, 5), at(74, 5)], [5.5, 4], tone(STRAW, a), M.PAPER, 0.5);
    // the head hangs out in front, under his own shoulders
    const X = 34 + shake * 0.5,
      Y = 73 + br * 0.6 + shake;
    b.tube([at(10, 84 + br), at(X - 6, Y + 2)], [12, 10], tone(SKIN, a), M.PAPER, 0.5);
    b.shape(
      [
        at(X - 12, Y + 13),
        at(X + 3, Y + 17),
        at(X + 14, Y + 9),
        at(X + 18, Y - 1),
        at(X + 12, Y - 13),
        at(X + 1, Y - 16),
        at(X - 10, Y - 8),
      ],
      tone(SKIN, a),
      M.PAPER,
      0.54,
      4,
    );
    b.shape(
      [
        at(X - 17, Y - 2),
        at(X - 16, Y + 14),
        at(X - 4, Y + 22),
        at(X + 9, Y + 18),
        at(X + 13, Y + 10),
        at(X - 2, Y + 11),
        at(X - 9, Y),
      ],
      tone(HAIR, a),
      M.PAPER,
      0.48,
      4,
    );
    b.tube([at(X - 8, Y + 19), at(X - 14, Y + 34), at(X - 6, Y + 39)], [4, 3.4, 1.4], tone(HAIR, a), M.PAPER, 0.48); // the knot points at the sky
    b.shape(
      [at(X + 4, Y - 10), at(X + 14, Y - 8), at(X + 15, Y - 25), at(X + 8, Y - 31)],
      tone(GREY, a),
      M.PAPER,
      0.49,
      2,
    );
    b.disc(...at(X + 10, Y + 2), 1.5, tone(HAIR, a), M.PAPER, 0.45, 7);
    b.tube([at(X + 5, Y + 7), at(X + 13, Y + 6)], [1.2, 0.8], tone(HAIR, a), M.PAPER, 0.45, 0);
    b.tube([at(X + 6, Y - 6), at(X + 12, Y - 5), at(X + 16, Y - 2)], [0.9, 1, 0.6], tone(FOLD, a), M.PAPER, 0.45, 0); // he grins
    // arms round the knee, or out for the sword
    const k = this.k;
    b.tube([at(4, 76 + br), at(24, 52), at(44, 46 + k * 3 + shake)], [9, 8, 5.5], coat, M.PAPER, 0.61);
    b.disc(...at(47, 47 + k * 3 + shake), 4.8, tone(SKIN, a), M.PAPER, 0.48, 9);
    this.over(b, at);
  }
}
