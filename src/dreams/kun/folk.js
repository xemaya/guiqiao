// Who hangs here. Everybody has a string out of the middle of his back, straight up. From close by one can see them; far away there are hundreds, going up and down together.
import { clamp, damp, hash, lerp, PI, smooth } from '../../util.js';
import { M } from '../../batch.js';
import { Figure } from '../../figure.js';
import { Passer } from '../../people/passer.js';

const SILK = [0.86, 0.93, 1];

// somebody who can be spoken to, or overheard. off: his string has been cut
export class Hung extends Passer {
  constructor(g, x, o = {}) {
    super(g, x, { scale: 0.88, ...o });
    this.y0 = this.y;
    this.rig = new Figure('foes', this.like, { hip: 78, first: 'sleep', scale: this.scale, lamp: 0 });
    this.rig.tint = this.tint || [0.86, 0.92, 1.1, 1];
    this.pose = o.pose || 'sleep';
  }

  update(dt) {
    this.t += dt;
    // up, and up again, and never quite down
    const s = this.off ? 0 : Math.max(0, Math.sin(this.t * 1.7));
    this.y = this.y0 + (this.off ? 0 : 16 + s * (this.hop || 14));
    this.rig.update(dt, this.x, this.y, this.f, this.pose, { r: this.off ? 0 : Math.sin(this.t * 1.3) * 0.04 });
  }

  draw(b, x, hw) {
    if (x !== undefined && Math.abs(this.x - x) > hw + 200) return;
    if (!this.off)
      b.tube(
        [
          [this.x - this.f * 4, this.y + 116 * this.scale],
          [this.x, this.y + 600],
          [this.x, 1500],
        ],
        [1.2, 1, 1],
        [...SILK, 0.6],
        M.GLOW,
        0.6,
        0,
      );
    this.rig.draw(b);
  }
}

// the ones far off, over the clouds: a string, and somebody at the end of it, no more than a stroke of ink
export class Many {
  constructor(g, from, to) {
    Object.assign(this, { g, from, to, t: 0, k: 1, on: true });
    this.L = Array.from({ length: 54 }, (_, i) => ({
      x: hash(i * 3.1) * 2600,
      y: 330 + hash(i * 7.7) * 330,
      p: 0.28 + hash(i * 1.9) * 0.34,
      f: hash(i) > 0.5 ? 1 : -1,
      i,
    }));
  }

  // the axle has stopped: they come down, all of them
  loose() {
    this.on = false;
  }

  update(dt) {
    this.t += dt;
    if (!this.on) this.k = damp(this.k, 0, 0.5, dt);
  }

  draw(b, x, hw) {
    if (x < this.from - hw || x > this.to + hw || this.k < 0.02) return;
    const W = 2600,
      t = this.t;
    for (const q of this.L) {
      const X = x - W / 2 + ((((q.x - x * q.p) % W) + W) % W);
      if (Math.abs(X - x) > hw + 40) continue;
      const s = 0.2 + q.p * 0.42,
        y = q.y + Math.max(0, Math.sin(t * 1.7 + q.i * 0.05)) * 26 * s - (1 - this.k) * 900,
        a = (0.16 + q.p * 0.5) * smooth(0, 0.3, this.k),
        c = [0.3, 0.36, 0.56, a];
      if (this.on)
        b.tube(
          [
            [X, y + 70 * s],
            [X, 1500],
          ],
          [0.7, 0.7],
          [...SILK, a * 0.55],
          M.GLOW,
          0.3,
          0,
        );
      b.shape(
        [
          [X - 13 * s, y],
          [X + 13 * s, y],
          [X + 7 * s, y + 66 * s],
          [X - 6 * s, y + 66 * s],
        ],
        c,
        M.GLOW,
        0,
        3,
      );
      b.disc(X, y + 78 * s, 9 * s, c, M.GLOW, 0, 10);
      const w = Math.sin(t * 1.7 + q.i) * 14 * s;
      b.tube(
        [
          [X - 6 * s, y + 58 * s],
          [X - 30 * s, y + 66 * s + w],
          [X - 52 * s, y + 50 * s - w],
        ],
        [4 * s, 4 * s, 1],
        c,
        M.GLOW,
        0,
        0,
      );
      b.tube(
        [
          [X + 6 * s, y + 58 * s],
          [X + 30 * s, y + 66 * s - w],
          [X + 52 * s, y + 50 * s + w],
        ],
        [4 * s, 4 * s, 1],
        c,
        M.GLOW,
        0,
        0,
      );
    }
  }
}

// 垂天: the shadow of the great fish. The fish has been dead for a hundred years and nobody has told it. It goes round its own bones, and does no harm
export class Shade {
  constructor(g, x) {
    Object.assign(this, { g, x, t: 9, on: 0, T: 7.5 });
  }

  pass() {
    if (this.on) return;
    this.on = 1;
    this.t = 0;
    this.g.sfx('whale');
  }

  update(dt) {
    if (this.on) this.t += dt;
  }

  draw() {}

  front(b, x, hw) {
    const u = this.t / this.T;
    if (!this.on || u > 1) return;
    const k = smooth(0, 0.14, u) * (1 - smooth(0.84, 1, u)),
      X = lerp(x + hw + 1500, x - hw - 1700, u),
      Y = 250 + Math.sin(u * PI) * 90,
      fl = Math.sin(this.t * 1.5) * 130,
      c = [0.03, 0.05, 0.14, 0.42 * k];
    b.quad(x, 300, hw * 2.4, 1600, 0, [0.02, 0.04, 0.12, 0.24 * k], M.GLOW, 0);
    // the body, two wings, the tail
    b.shape(
      [
        [X - 620, Y],
        [X - 380, Y + 80],
        [X + 100, Y + 96],
        [X + 620, Y + 34],
        [X + 900, Y + 8],
        [X + 620, Y - 20],
        [X + 100, Y - 66],
        [X - 400, Y - 56],
      ],
      c,
      M.GLOW,
      0,
      30,
    );
    b.shape(
      [
        [X - 250, Y + 60],
        [X + 60, Y + 330 + fl],
        [X + 520, Y + 420 + fl * 1.5],
        [X + 300, Y + 210 + fl * 0.6],
        [X + 260, Y + 60],
      ],
      c,
      M.GLOW,
      0,
      24,
    );
    b.shape(
      [
        [X - 200, Y - 40],
        [X + 130, Y - 220 - fl * 0.6],
        [X + 460, Y - 250 - fl],
        [X + 300, Y - 130],
        [X + 240, Y - 40],
      ],
      [c[0], c[1], c[2], c[3] * 0.7],
      M.GLOW,
      0,
      24,
    );
    b.shape(
      [
        [X + 860, Y + 10],
        [X + 1160, Y + 130 + fl * 0.4],
        [X + 1080, Y + 10],
        [X + 1160, Y - 90 + fl * 0.3],
      ],
      c,
      M.GLOW,
      0,
      18,
    );
  }
}

// a step at the very edge, where two can sit
export class Brink {
  constructor(g, x) {
    Object.assign(this, { g, x, t: 0, glow: 0, want: 0 });
  }

  update(dt) {
    this.t += dt;
    this.glow = damp(this.glow, this.want, 0.4, dt);
  }

  draw(b, x, hw) {
    if (Math.abs(this.x - x) > hw + 900) return;
    // something pale over there. It is cloud
    const k = 0.22 + 0.3 * clamp(this.glow);
    b.glow(this.x + 900, 160, 620, [1, 0.86, 0.72, 1], k);
    b.glow(this.x + 1100, 90, 380, [1, 0.94, 0.86, 1], k * 0.9);
  }
}
