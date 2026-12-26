// 小鱼灵: what is left of a small fish: a drop of light with a tail. It asks everybody for water, finds a lamp instead, and stays with it.
// o.at(): what it keeps to (the lamp); without one it swims round where it is put
import { clamp, damp, hyp, PI, rnd, sign } from '../util.js';
import { M } from '../batch.js';

const BLUE = [0.42, 0.84, 1, 1],
  PALE = [0.92, 1, 1, 1];

export class Ling {
  constructor(g, o = {}) {
    Object.assign(
      this,
      {
        g,
        x: 0,
        y: 60,
        w: 26,
        f: 1,
        t: rnd(9),
        size: 1,
        ring: [58, 30],
        top: '26vh',
        k: 1,
        joy: 0,
        home: null,
        at: null,
        lamp: null, // whoever carries the lamp it keeps to: it is seen by that light only
      },
      o,
    );
    this.home = this.home || [this.x, this.y];
    this.vx = this.vy = 0;
    this.path = Array.from({ length: 12 }, () => [this.x, this.y]);
  }

  update(dt) {
    this.t += dt;
    this.joy = Math.max(0, this.joy - dt);
    if (this.lamp) {
      if (this.k < 0.06 && this.at) this.put(...this.at());
      this.k = this.lamp.alpha;
    }
    const [hx, hy] = this.at ? this.at() : this.home,
      s = this.t * (this.joy > 0 ? 5 : 1.5),
      tx = hx + Math.cos(s) * this.ring[0],
      ty = hy + Math.sin(s * 1.3) * this.ring[1] + (this.joy > 0 ? Math.abs(Math.sin(this.t * 6)) * 60 : 0),
      far = hyp(tx - this.x, ty - this.y),
      v = clamp(far * 3.4, 0, 900);
    this.vx = damp(this.vx, ((tx - this.x) / (far || 1)) * v, 7, dt);
    this.vy = damp(this.vy, ((ty - this.y) / (far || 1)) * v, 7, dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (Math.abs(this.vx) > 14) this.f = sign(this.vx);
    const q = this.path[0];
    if (hyp(q[0] - this.x, q[1] - this.y) > 3.4 * this.size) {
      this.path.unshift([this.x, this.y]);
      this.path.length = 12;
    }
  }

  // there, without having swum there
  put(x, y) {
    this.x = x;
    this.y = y;
    this.vx = this.vy = 0;
    this.path = this.path.map(() => [x, y]);
  }

  get alpha() {
    return this.k;
  }

  // called for: the lamp comes too
  ask(yes) {
    if (this.lamp) this.lamp.ask(yes);
  }

  draw(b, x, hw) {
    if (this.k < 0.02 || (x !== undefined && Math.abs(this.x - x) > hw + 120)) return;
    const { size: s, t, k } = this,
      P = [[this.x, this.y], ...this.path.slice(1, 9)],
      a = Math.atan2(this.vy, this.vx || this.f),
      at = (u, v) => [
        this.x + (Math.cos(a) * u - Math.sin(a) * v) * s,
        this.y + (Math.sin(a) * u + Math.cos(a) * v) * s,
      ];
    b.glow(this.x, this.y, 58 * s, BLUE, 0.62 * k);
    b.tube(
      P,
      P.map((_, i) => 8.4 * s * Math.sin(clamp(0.34 + i / 10) * PI) + 0.6),
      [0.3, 0.72, 0.95, 0.9 * k],
      M.GLOW,
      0.5,
    );
    b.tube(
      P.slice(0, 7),
      P.slice(0, 7).map((_, i) => 4.6 * s * Math.sin(clamp(0.4 + i / 9) * PI)),
      [...PALE.slice(0, 3), 0.95 * k],
      M.GLOW,
      0.8,
    );
    // its tail and two fins
    const e = P[P.length - 1],
      c = P[P.length - 3],
      u = Math.atan2(e[1] - c[1], e[0] - c[0]);
    for (const q of [-0.62, 0.62]) {
      const r = u + q + Math.sin(t * 13) * 0.3;
      b.shape(
        [
          e,
          [e[0] + Math.cos(r - 0.25) * 15 * s, e[1] + Math.sin(r - 0.25) * 15 * s],
          [e[0] + Math.cos(r + 0.25) * 19 * s, e[1] + Math.sin(r + 0.25) * 19 * s],
        ],
        [...BLUE.slice(0, 3), 0.75 * k],
        M.GLOW,
        0.6,
        2,
      );
    }
    for (const q of [-1, 1])
      b.quad(
        ...at(-2, q * 9),
        13 * s,
        6 * s,
        a + q * (0.9 + Math.sin(t * 9) * 0.3),
        [...BLUE.slice(0, 3), 0.7 * k],
        M.PETAL,
        0.6,
      );
    b.disc(...at(7, 2.6), 1.9 * s, [0.03, 0.08, 0.14, k], M.BODY, 0, 8);
  }
}
