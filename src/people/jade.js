// 玉人: people who have been cut down to jade. They stand along the road and look at nothing.
// Codex's empty shell (jian.husk) stands in for all of them until they are painted sitting, one unlike the other (docs/剧情/画单.md).
import { hash, hex, lerp, smooth, clamp } from '../util.js';
import { M } from '../batch.js';
import { stamp, frameOf } from '../figure.js';

const VEIN = [1, 0.78, 0.34, 1],
  ARM = hex(0xc4d8ca);

// one of them. o: f, scale, y, deep: how far back in the dusk (0 to 1), rough: the lower half is still a block
export class Jade {
  constructor(g, x, o = {}) {
    Object.assign(
      this,
      { g, x, y: 9, f: -1, w: 30, scale: 0.92, deep: 0.25, rough: 0, t: hash(x) * 9, top: '19vh' },
      o,
    );
    this.wake = 0; // the shell has split, and somebody in there feels it
    this.want = 0;
    this.tap = 0;
  }

  // it touches its face
  touch() {
    this.tap = 1;
  }

  update(dt) {
    this.t += dt;
    this.wake = clamp(this.wake + (this.want > this.wake ? dt / 1.4 : 0));
    this.tap = Math.max(0, this.tap - dt * 2.2);
  }

  at(u, v) {
    return [this.x + this.f * u * this.scale, this.y + v * this.scale];
  }

  draw(b, x, hw) {
    if (x !== undefined && Math.abs(this.x - x) > hw + 160) return;
    const s = this.scale,
      k = 1 - this.deep * 0.55,
      tint = [0.84 * k, 0.95 * k, 0.9 * k + this.deep * 0.04, 1],
      q = frameOf('valley', 'jian.husk');
    b.quad(this.x, this.y - 2, 92 * s, 11, 0, [0.03, 0.05, 0.05, 0.3], M.INK, 0, 2);
    if (q)
      stamp(
        b,
        'valley',
        'jian.husk',
        (u, v) => [this.x + (u - q.o[0]) * q.s * s * this.f, this.y + (q.o[1] - v) * q.s * s],
        { tint },
      );
    if (this.rough) this.block(b, k);
    if (this.wake > 0.02) this.stir(b, k);
  }

  // not finished: from the breast down it is still the stone it came out of
  block(b, k) {
    const f = frameOf('ding', 'block'),
      w = 100 * this.scale,
      h = 74 * this.scale;
    if (!f) return;
    stamp(b, 'ding', 'block', (u, v) => [this.x + (u / f.r[2] - 0.5) * w, this.y - 6 + (1 - v / f.r[3]) * h], {
      tint: [0.95 * k, 1.02 * k, 0.98 * k, 1],
    });
  }

  // a crack down the cheek, gold in it, and a hand on its way up
  stir(b, k) {
    const u = smooth(0, 0.6, this.wake),
      v = smooth(0.45, 1, this.wake),
      P = [
        [6, 158],
        [2, 149],
        [6, 141],
        [0, 131],
        [4, 118],
        [-3, 104],
      ].map(([p, q]) => this.at(p, q - 7)),
      n = Math.max(2, Math.ceil(P.length * u)),
      L = P.slice(0, n);
    b.tube(L, Array(n).fill(1.9), [0.05, 0.1, 0.09, 0.9], M.PAPER, 0, 0);
    b.tube(L, Array(n).fill(0.9), VEIN, M.GLOW, 1.1, 0);
    b.glow(...this.at(3, 140), 46, VEIN, 0.4 * u);
    const c = [ARM[0] * k, ARM[1] * k, ARM[2] * k, 1],
      tap = Math.sin(this.tap * 9) * this.tap * 4,
      el = [lerp(27, 34, v), lerp(76, 92, v)],
      hand = [lerp(24, 12 + tap, v), lerp(52, 136, v)];
    b.tube(
      [this.at(17, 112), this.at(...el), this.at(...hand)],
      [9, 7, 4.6].map((r) => r * this.scale),
      c,
      M.PAPER,
      0.12,
    );
    b.disc(...this.at(...hand), 5.4 * this.scale, c, M.PAPER, 0.5, 9);
  }
}

// many of them, in rows beside the road between x0 and x1
export class Rows {
  constructor(g, x0, x1) {
    this.g = g;
    this.back = [];
    for (const [step, y, scale, deep, p] of [
      [86, 34, 0.76, 0.85, 0.93],
      [96, 15, 0.88, 0.45, 0.985],
    ])
      for (let x = x0 + hash(step) * 40, i = 0; x < x1; x += step + hash(x) * 14, i++)
        this.back.push(
          Object.assign(new Jade(g, x, { y, scale: scale * (0.95 + hash(i * 3 + step) * 0.1), deep }), { p, x0: x }),
        );
    this.edge = [x0 - 60, x1 + 60];
  }

  update() {}

  draw(b, x, hw) {
    if (x + hw < this.edge[0] - 200 || x - hw > this.edge[1] + 200) return;
    for (const q of this.back) {
      q.x = q.x0 * q.p + x * (1 - q.p);
      q.draw(b, x, hw);
    }
  }
}
