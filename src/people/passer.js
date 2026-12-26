// Townspeople are a step behind the road. Their lamps are out: what glows amber can be cut.
import { hash } from '../util.js';
import { M } from '../batch.js';
import { Figure } from '../figure.js';

const TINT = [0.62, 0.66, 0.78, 1];

export class Passer {
  constructor(g, x, o = {}) {
    Object.assign(this, { g, x, y: 15, w: 34, f: 1, like: 'fan', scale: 0.88, t: hash(x) * 9, top: '19vh' }, o);
    this.rig = new Figure(this.sheet || 'foes', this.like, {
      hip: 78,
      first: 'sleep',
      scale: this.scale,
      names: this.names,
    });
    this.rig.tint = TINT;
  }

  update(dt) {
    this.t += dt;
    this.rig.update(dt, this.x, this.y, this.f, 'sleep');
  }

  draw(b, x, hw) {
    if (x !== undefined && Math.abs(this.x - x) > hw + 200) return;
    this.rig.draw(b);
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
