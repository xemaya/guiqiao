// 玉人: people who have been cut down to jade. They stand along the road and look at nothing.
import { hash, smooth, clamp } from '../util.js';
import { M } from '../batch.js';
import { stamp, frameOf } from '../figure.js';

const VEIN = [1, 0.76, 0.3, 1];

// one of them. o: f, scale, y, deep: how far back in the dusk (0 to 1), rough: the lower half is still a block
export class Jade {
  constructor(g, x, o = {}) {
    Object.assign(
      this,
      { g, x, y: 9, f: -1, w: 30, scale: 0.92, deep: 0.25, rough: 0, t: hash(x) * 9, top: '19vh' },
      o,
    );
    this.form = this.rough ? 'half' : this.itch ? 'itch0' : 'row' + (o.form ?? Math.floor(hash(x) * 4));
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
      n = 'jade.' + (this.wake > 0.5 ? 'itch1' : this.form),
      q = frameOf('carve', n);
    b.quad(this.x, this.y - 2, 92 * s, 11, 0, [0.03, 0.05, 0.05, 0.3], M.INK, 0, 2);
    stamp(
      b,
      'carve',
      n,
      (u, v) => {
        const flex = this.tap * Math.sin(this.tap * 8) * 2 * smooth(0.26, 0.14, v / q.r[3]);
        return [this.x + (u - q.o[0]) * q.s * s * this.f + flex, this.y + (q.o[1] - v) * q.s * s];
      },
      { tint },
    );
    if (this.wake > 0.02) {
      const k = smooth(0, 0.6, this.wake);
      b.glow(...this.at(11, 165), 36, VEIN, k * (0.3 + this.tap * 0.35));
    }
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
          Object.assign(
            new Jade(g, x, {
              form: (i + (step === 86 ? 1 : 0)) % 4,
              y,
              scale: scale * (0.95 + hash(i * 3 + step) * 0.1),
              deep,
            }),
            { p, x0: x },
          ),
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
