// Townspeople of chapter one, who stand about and talk to themselves: not to be cut, a step further back than the road and paler than whoever is on it.
// Their shapes are borrowed from the sleeping lantern people until somebody paints them (docs/剧情/画单.md). What they hold is drawn here.
import { hash, hex } from '../util.js';
import { M } from '../batch.js';
import { Figure } from '../figure.js';

const TINT = [0.62, 0.66, 0.78, 1], // and their lamps are out: what glows amber can be cut
  BAMBOO = hex(0x4a3526),
  STRAW = hex(0x8a6a3c),
  OIL = hex(0xb8452c),
  OIL2 = hex(0x3f6d74),
  BLOOM = [hex(0xf2a7b8), hex(0xf7d9dc), hex(0xe2607e)];

export class Passer {
  // like: whose shape. hold: basket, brolly
  constructor(g, x, o = {}) {
    Object.assign(
      this,
      { g, x, y: 15, w: 34, f: 1, like: 'fan', hold: '', hue: 0, scale: 0.88, t: hash(x) * 9, top: '19vh' },
      o,
    );
    this.rig = new Figure(this.sheet || 'foes', this.like, {
      hip: 78,
      first: 'sleep',
      scale: this.scale,
      names: this.names,
    });
    this.rig.tint = TINT.map((v, i) => (i < 3 && this.hue ? v * [0.8, 1.08, 1.16][i] : v));
  }

  update(dt) {
    this.t += dt;
    this.rig.update(dt, this.x, this.y, this.f, 'sleep');
  }

  draw(b, x, hw) {
    if (x !== undefined && Math.abs(this.x - x) > hw + 200) return;
    if (this.hold === 'brolly') this.brolly(b);
    this.rig.draw(b);
    if (this.hold === 'basket') this.basket(b);
  }

  at(u, v) {
    return [this.x + this.f * u * this.scale, this.y + v * this.scale];
  }

  // a flat basket on her arm, and what is in it: the same branch every morning
  basket(b) {
    const s = Math.sin(this.t * 1.1) * 1.5,
      y = 84 + s;
    b.tube([this.at(20, y + 34), this.at(44, y + 20), this.at(64, y + 2)], [1.6, 1.8, 1.6], BAMBOO, M.BODY, 0);
    b.shape([this.at(16, y), this.at(74, y), this.at(66, y - 19), this.at(26, y - 19)], STRAW, M.BODY, 0.04, 5);
    for (let i = 0; i < 9; i++) {
      const u = 20 + i * 6.2,
        v = y + 5 + hash(i * 3.1) * 15;
      b.tube([this.at(u, y - 2), this.at(u + hash(i) * 6 - 3, v)], [0.8, 0.6], BAMBOO, M.BODY, 0);
      for (let k = 0; k < 3; k++)
        b.quad(
          ...this.at(u + hash(i + k * 7) * 12 - 6, v + hash(i * 5 + k) * 9),
          11,
          9,
          i + k * 2,
          BLOOM[(i + k) % 3],
          M.PETAL,
          0.1,
          0.4,
        );
    }
  }

  // oiled paper on bamboo, held over the shoulder
  brolly(b) {
    const s = Math.sin(this.t * 0.9) * 0.02,
      top = (u, v) => this.at(10 + u * Math.cos(s) - v * Math.sin(s), 214 + v + u * Math.sin(s)),
      c = this.hue ? OIL2 : OIL,
      n = 8;
    b.tube([this.at(16, 92), top(0, 30)], [1.5, 1.3], BAMBOO, M.BODY, 0);
    const rim = Array.from({ length: n + 1 }, (_, i) => {
      const u = (i / n) * 2 - 1;
      return [u * 82, -6 - Math.abs(Math.sin((i / n) * Math.PI * n)) * 2];
    });
    b.shape(
      [...rim.map(([u, v]) => top(u, v)), top(58, 20), top(24, 33), top(0, 38), top(-24, 33), top(-58, 20)],
      c,
      M.PAPER,
      0.12,
      4,
      ...top(0, 10),
    );
    for (let i = 1; i < n; i++) {
      const u = (i / n) * 2 - 1;
      b.tube([top(0, 37), top(u * 48, 25 - u * u * 5), top(u * 82, -6)], [0.5, 0.6, 0.5], BAMBOO, M.BODY, 0);
    }
  }
}

// the one shower of this summer, and it has been falling for a hundred years
export class Shower {
  constructor(from, to) {
    Object.assign(this, { from, to, t: 0 });
  }

  update(dt) {
    this.t += dt;
  }

  draw() {}

  front(b, x, hw) {
    const { t, from, to } = this;
    if (x + hw < from || x - hw > to) return;
    for (let i = 0; i < 70; i++) {
      const W = hw * 2 + 200,
        X = x - hw - 100 + ((((hash(i * 5.3) * W - x * 0.9 + t * 60) % W) + W) % W),
        Y = 640 - ((t * (1050 + hash(i) * 300) + hash(i * 2.9) * 900) % 760),
        L = 30 + hash(i * 7.7) * 34,
        k = Math.min(1, Math.max(0, Math.min(X - from, to - X) / 260));
      if (k <= 0) continue;
      b.tube(
        [
          [X, Y],
          [X - L * 0.08, Y - L],
        ],
        [0.4, 0.9],
        [0.62, 0.86, 0.84, 0.3 * k],
        M.GLOW,
        0.1,
        0,
      );
    }
  }
}
