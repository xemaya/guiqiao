// The people of 罔两城: shadows in good clothes. What the water has of them is somebody else, who knocks and cannot be heard.
import { clamp, damp, E, hash, lerp, PI, rnd } from '../../util.js';
import { M } from '../../batch.js';
import { Passer } from '../../people/passer.js';
import { blot, drowned, ripple } from '../../foes/under.js';
import { lampOf } from '../../foes/deng.js';

const BRONZE = [0.5, 0.4, 0.24, 1],
  ROBES = [
    [0.78, 0.42, 0.56, 1],
    [0.3, 0.56, 0.62, 1],
    [0.66, 0.56, 0.3, 1],
    [0.4, 0.44, 0.6, 1],
  ];

// stands about, and has no face
export class Shadow extends Passer {
  constructor(g, x, o = {}) {
    super(g, x, { y: 3, side: 1, ...o });
    this.robe = ROBES[o.robe || 0];
    if (o.tint) this.rig.tint = o.tint;
    if (this.sells) this.top = '14vh';
  }

  update(dt) {
    super.update(dt);
    if (this.knocked && this.y < 20) ripple(this.g, this.x + rnd(-14, 14), 0);
    this.knocked = false;
  }

  draw(b, x, hw) {
    if (x !== undefined && Math.abs(this.x - x) > hw + 200) return;
    super.draw(b, x, hw);
    blot(b, ...this.rig.j.head, this.f, 0.95);
    if (this.sells) this.stall(b);
  }

  // a pole over the shoulder and lamps on it: cold ones, for shadows
  stall(b) {
    const { x, t, f } = this;
    b.tube(
      [
        [x - f * 96, 134],
        [x, 128],
        [x + f * 110, 138],
      ],
      [2.2, 3, 2.2],
      [0.16, 0.18, 0.24, 1],
      M.BODY,
      0,
    );
    for (const [u, y, s] of [
      [-88, 96, 0.8],
      [-52, 78, 0.6],
      [58, 84, 0.66],
      [100, 98, 0.86],
    ]) {
      lampOf(b, x + f * u + Math.sin(t * 1.2 + u) * 2, y, 1, t + u, s);
      b.glow(x + f * u, y, 90 * s, [0.8, 0.92, 1, 1], 0.4);
    }
  }

  mirror(m, x, hw) {
    if (this.y > 20 || Math.abs(this.x - x) > hw) return;
    const k = drowned(m, this.x, 0, this.t, { f: this.f, robe: this.robe, seed: this.x });
    this.knocked = k && !this.was;
    this.was = k;
  }
}

// under the bridge: nobody above him at all. He says something, too
export class Knocker {
  constructor(g, x) {
    Object.assign(this, { g, x, t: 0 });
  }

  update(dt) {
    this.t += dt;
    const near = Math.abs(this.g.player.x - this.x) < 520;
    if (this.knocked && near) {
      ripple(this.g, this.x + rnd(-16, 16), 0, 44);
      if (Math.abs(this.g.player.x - this.x) < 240) this.g.sfx('drip');
    }
    this.knocked = false;
  }

  draw() {}

  mirror(m, x, hw) {
    if (Math.abs(this.x - x) > hw) return;
    m.glow(this.x, 70, 170, [0.6, 0.8, 1, 1], 0.4);
    const k = drowned(m, this.x, 0, this.t, { robe: ROBES[3], seed: 3, knock: 1.2, s: 1.1 });
    this.knocked = k && !this.was;
    this.was = k;
  }
}

// 镜阵: every mirror of the street comes down on her at once. k 0 they stand far off, 1 they have closed
export class Glasses {
  constructor(g, x) {
    Object.assign(this, { g, x, t: 0, k: 0, to: 0, hole: 0, gone: false });
    this.L = Array.from({ length: 14 }, (_, i) => ({
      a: ((i + 0.5) / 14) * 2 - 1,
      s: 0.7 + hash(i * 3.1) * 0.5,
      y: hash(i * 1.7) * 130,
      ph: hash(i) * 9,
    }));
  }

  // they burst where the light went through
  burst() {
    if (this.gone) return;
    this.gone = true;
    const g = this.g;
    for (const q of this.L) {
      const [x, y] = this.at(q);
      for (let i = 0; i < 6; i++)
        g.fx.add({
          x: x + rnd(-40, 40),
          y: y + rnd(-90, 90),
          vx: rnd(-420, 420),
          vy: rnd(-60, 520),
          g: 1100,
          drag: 0.5,
          vr: rnd(-6, 6),
          life: rnd(0.8, 1.6),
          size: rnd(12, 34),
          c: [0.86, 0.95, 1, 1],
          m: M.PETAL,
          e: 0.5,
        });
    }
  }

  at(q) {
    const e = E.io(clamp(this.k)),
      r = lerp(1500, 128, e);
    return [
      this.x + q.a * r * (0.5 + 0.5 * Math.abs(q.a)) + Math.sign(q.a) * 60 * (1 - e),
      150 + q.y * (1 - e * 0.3) + Math.sin(this.t * 1.2 + q.ph) * 6,
    ];
  }

  update(dt) {
    this.t += dt;
    this.k = this.to > this.k ? Math.min(this.to, this.k + dt / 2.6) : this.to;
  }

  draw() {}

  // over everybody: she is in the middle of them
  front(b, x, hw) {
    if (this.gone || this.k <= 0 || Math.abs(this.x - x) > hw + 1400) return;
    const p = this.g.player;
    for (const q of [...this.L].sort((u, v) => Math.abs(v.a) - Math.abs(u.a))) {
      const [X, Y] = this.at(q),
        s = q.s * lerp(0.8, 1.25, this.k),
        turn = Math.max(0.3, Math.abs(Math.cos(this.t * 0.8 + q.ph + this.k * 3))),
        w = 62 * s * turn,
        h = 112 * s,
        oval = (u, v) =>
          Array.from({ length: 22 }, (_, i) => [
            X + Math.cos((i / 22) * PI * 2) * u,
            Y + Math.sin((i / 22) * PI * 2) * v,
          ]);
      b.shape(oval(w + 8, h + 8), BRONZE, M.BODY, 0.08, 5, X, Y);
      b.shape(oval(w, h), [0.5, 0.66, 0.8, 0.96], M.PAPER, 0.4, 14, X, Y);
      // what is in it: not her
      for (let i = 0; i < 4; i++)
        this.g.fx.butterfly(
          b,
          X + Math.sin(this.t * 1.7 + i * 2 + q.ph) * w * 0.6,
          Y + Math.cos(this.t * 1.3 + i * 3 + q.ph) * h * 0.6,
          8,
          this.t * 7 + i,
          0.3,
          [0.4, 0.9, 1, 0.9],
          0.8,
        );
      b.tube(
        [
          [X - w * 0.5, Y + h * 0.5],
          [X + w * 0.2, Y + h * 0.8],
        ],
        [2, 1],
        [1, 1, 1, 0.7],
        M.GLOW,
        0.6,
      );
    }
    if (this.hole) b.glow(p.x, p.cy, 900 * this.hole, [1, 0.96, 0.86, 1], 2 * this.hole);
  }
}

// ten thousand lamps on the lake, each with a flame no wind has ever touched
export class Lotus {
  constructor(from, to, n) {
    this.t = 0;
    this.from = from;
    this.to = to;
    this.L = Array.from({ length: n }, (_, i) => ({
      x: lerp(from, to, hash(i * 1.9)),
      y: 30 + hash(i * 4.3) ** 1.6 * 190,
      s: 0.5 + hash(i * 2.7) * 0.8,
      ph: hash(i) * 9,
    }));
  }

  update(dt) {
    this.t += dt;
  }

  // further out on the water: they lie higher in the picture, and smaller
  draw(b, x, hw) {
    if (x + hw < this.from || x - hw > this.to) return;
    for (const q of this.L) {
      const k = clamp(q.y / 220),
        X = q.x + (x - q.x) * k * 0.7,
        s = q.s * (1.1 - k * 0.8);
      if (Math.abs(X - x) > hw + 60) continue;
      this.one(b, X, 4 + q.y * 0.42, s, 0.85, q.ph);
    }
  }

  one(b, x, y, s, a, ph) {
    for (const e of [-1, 0, 1])
      b.quad(x + e * 9 * s, y + 3 * s, 15 * s, 13 * s, e * -0.6, [1, 0.62, 0.74, a], M.PETAL, 0.3, e);
    b.quad(x, y + 10 * s, 6 * s, 10 * s, 0, [1, 0.9, 0.6, a], M.DISC, 1);
    b.glow(x, y + 9 * s, 40 * s, [1, 0.72, 0.4, 1], (0.5 + 0.1 * Math.sin(this.t * 1.1 + ph)) * a);
  }

  mirror(m, x, hw) {
    if (x + hw < this.from || x - hw > this.to) return;
    for (const q of this.L) {
      const k = clamp(q.y / 220),
        X = q.x + (x - q.x) * k * 0.7;
      if (Math.abs(X - x) < hw && q.s > 0.8) m.glow(X, 30 + q.y, 30 * q.s, [1, 0.72, 0.4, 1], 0.55);
    }
  }
}
