// 水里的桥. Above the water a bridge that is painted on the air: whoever steps on it goes through. The real one is only to be seen in the water,
// and its boards bear, up there, where the picture of them would be if the water told lies. Trodden on once, a board shows itself.
// It takes level.span = [from, to], and the plats marked `glass`.
import { damp, hash, lerp } from '../../util.js';
import { M } from '../../batch.js';
import { Rule } from '../../rules/rule.js';

const WAIT = 5, // so long she may stand there and think
  WOOD = [0.42, 0.3, 0.24, 1],
  DARK = [0.2, 0.14, 0.14, 1],
  LAMP = [1, 0.74, 0.36, 1],
  THIN = [0.62, 0.72, 0.9, 1];

export class Boards extends Rule {
  constructor(g, level) {
    super(g, level);
    [this.a, this.b] = level.span;
    this.L = level.plats.filter((q) => q.glass);
    this.t = this.idle = this.asked = 0;
    this.lie = 1; // how much of the painted one there still is
  }

  ask() {
    if (this.asked) return;
    this.asked = 1;
    if (this.g.beat) this.g.beat('boards:ask', this);
  }

  // she has believed what she saw
  fell(p) {
    if (p.x > this.a - 60 && p.x < this.b + 60) this.ask();
  }

  step(dt) {
    const p = this.g.player;
    this.t += dt;
    const here = p.x > this.a - 330 && p.x < this.a + 20;
    if (here && Math.abs(p.vx) < 60) this.idle += dt;
    if (this.idle > WAIT) this.ask();
    if (p.x > this.b) this.asked = 1;
    for (const q of this.L) {
      if (p.ground && Math.abs(p.y - q.y) < 3 && p.x > q.x0 - 8 && p.x < q.x1 + 8) {
        if (!q.on) {
          q.on = 1;
          this.g.sfx('qing', this.L.indexOf(q));
          this.g.fx.ring((q.x0 + q.x1) / 2, q.y, 90, LAMP, 0.9, 0.5, 0.25);
        }
      }
      q.seen = damp(q.seen, q.on ? 1 : 0, 6, dt);
    }
    this.lie = damp(this.lie, this.L.every((q) => q.on) || p.x > this.b + 200 ? 0.25 : 1, 1.5, dt);
  }

  // the lie: as handsome as one could wish, and nobody has ever put a foot on it
  draw(b, x, hw) {
    const { a, b: z, t } = this;
    if (x + hw < a - 200 || x - hw > z + 200) return;
    const n = 22,
      k = this.lie,
      c = (q, u = 1) => [q[0] * u, q[1] * u, q[2] * u, 0.86 * k];
    for (let i = 0; i < n; i++) {
      const X = lerp(a, z, (i + 0.5) / n);
      b.quad(X, 1, (z - a) / n - 4, 9, 0, c(WOOD, 0.8 + 0.3 * hash(i)), M.PAPER, 0.06);
    }
    for (const y of [40, 70])
      b.tube(
        [
          [a - 10, y],
          [(a + z) / 2, y],
          [z + 10, y],
        ],
        [2.6, 2.6, 2.6],
        c([0.7, 0.2, 0.16]),
        M.BODY,
        0.06,
        0,
      );
    for (let i = 0; i <= 8; i++) {
      const X = lerp(a, z, i / 8);
      b.tube(
        [
          [X, 0],
          [X, 84],
        ],
        [4, 3.4],
        c([0.7, 0.2, 0.16]),
        M.BODY,
        0.06,
      );
      b.quad(X, 96 + Math.sin(t * 1.4 + i) * 1.5, 17, 21, 0, [1, 0.8, 0.5, 0.9 * k], M.PAPER, 0.6);
      b.glow(X, 96, 40, LAMP, 0.3 * k);
    }
    // boards that have borne her
    for (const q of this.L) if (q.seen > 0.02) this.board(b, q, q.seen, 1);
  }

  board(b, q, k, lit) {
    const w = (q.x1 - q.x0) / 2,
      X = (q.x0 + q.x1) / 2,
      y = q.y;
    b.quad(X, y - 7, w * 2, 15, 0, [DARK[0], DARK[1], DARK[2], k], M.BODY, 0.04);
    for (let i = 0; i < 4; i++)
      b.quad(
        q.x0 + (w / 2) * (i + 0.5),
        y - 5,
        w / 2 - 4,
        11,
        0,
        [WOOD[0] * 1.3, WOOD[1] * 1.3, WOOD[2] * 1.3, k],
        M.PAPER,
        0.14,
      );
    b.seam(q.x0, y + 1, q.x1, y + 1, 3.4, [LAMP[0], LAMP[1], LAMP[2], 0.8 * k * lit], M.SEAM, 0.6);
  }

  // the truth: a plain old plank bridge with a lamp at every post. In the water there are no red railings
  mirror(m, x, hw) {
    const { a, b: z, t } = this;
    if (x + hw < a - 200 || x - hw > z + 200) return;
    this.L.forEach((q, i) => {
      const X = (q.x0 + q.x1) / 2;
      this.board(m, q, 1, 1);
      for (const e of [q.x0 + 8, q.x1 - 8])
        m.tube(
          [
            [e, -30],
            [e, q.y + 46],
          ],
          [4.4, 3.6],
          WOOD,
          M.BODY,
          0.06,
        );
      m.tube(
        [
          [q.x0 + 8, q.y + 40],
          [X, q.y + 35],
          [q.x1 - 8, q.y + 40],
        ],
        [1.8, 1.4, 1.8],
        THIN,
        M.BODY,
        0.1,
      );
      const y = q.y + 58 + Math.sin(t * 1.2 + i) * 2;
      m.quad(X, y, 20, 24, 0, LAMP, M.PAPER, 0.9);
      m.glow(X, y, 90, LAMP, 0.8);
      m.glow(X, q.y, 120, LAMP, 0.35);
    });
  }
}
