// Those on this road who do nothing to anybody: two old ones in the mud, who keep each other alive with what foam they have; and what the water shows when there is water again.
import { clamp, damp, E, hash, hex, lerp, PI, rnd, smooth } from '../../util.js';
import { M } from '../../batch.js';
import { Figure } from '../../figure.js';
import { fishHead } from '../../foes/han.js';
import { bubble } from './bed.js';

const MUD = hex(0x4a3524),
  SKIN = [0.92, 0.8, 0.6, 1];

// One blows a mouthful of foam to the other, and gets one back. At some time one of them bites
export class Old {
  constructor(g, x) {
    Object.assign(this, { g, x, y: 0, w: 120, t: 0, bit: 0, top: '20vh' });
    this.rigs = [-1, 1].map((s) => {
      const r = new Figure('foes', s < 0 ? 'spear' : 'fan', { hip: 78, first: 'sleep', scale: 0.86 });
      r.tint = [0.74, 0.62, 0.46, 1];
      r.lampOff = true;
      return r;
    });
  }

  // they do not know that anybody is looking
  bite() {
    if (this.bite_) return;
    this.bite_ = 1;
    this.g.sfx('snip');
  }

  update(dt) {
    this.t += dt;
    this.bit = damp(this.bit, this.bite_ ? 1 : 0, 5, dt);
    this.rigs.forEach((r, i) => {
      const s = i ? 1 : -1,
        turn = Math.sin(this.t * 1.1 + (i ? PI : 0));
      r.update(
        dt,
        this.x + s * lerp(52, 40, this.bit),
        -34,
        -s,
        'sleep',
        { r: -0.12 - Math.max(0, turn) * 0.1 - (i ? 0 : this.bit * 0.24), y: 0 },
        6,
      );
    });
  }

  draw(b, x, hw) {
    if (Math.abs(this.x - x) > hw + 300) return;
    b.quad(this.x, 0, 430, 40, 0, [...MUD.slice(0, 3), 0.95], M.DISC, 0.02);
    this.rigs.forEach((r) => r.draw(b));
    this.rigs.forEach((r, i) => fishHead(b, r.j.head[0], r.j.head[1] + 4, 22, 0.1 * (i ? 1 : -1), i ? -1 : 1));
    // what goes to and fro between them
    if (this.bit < 0.5) {
      const u = (this.t * 0.35) % 2,
        k = u < 1 ? E.io(u) : 1 - E.io(u - 1),
        [p, q] = this.rigs.map((r) => r.j.head);
      for (let i = 0; i < 4; i++)
        bubble(
          b,
          lerp(p[0] + 20, q[0] - 20, clamp(k + (i - 1.5) * 0.06)),
          lerp(p[1], q[1], k) + Math.sin(this.t * 4 + i) * 4,
          9 - i * 1.4,
          1,
        );
    }
    b.quad(this.x, 6, 400, 26, 0, [...MUD.slice(0, 3), 1], M.DISC, 0.03);
    b.quad(this.x - 40, 12, 150, 7, 0, [0.72, 0.6, 0.44, 0.5], M.DISC, 0.1);
  }
}

// 雨后水洼. Whoever looks into it: the lamp is a spark, and she is a cloud of butterflies that for a moment is somebody else, sitting there, beating on a basin
export class Mirror {
  constructor(g, x) {
    Object.assign(this, { g, x, y: 0, w: 210, t: 0, k: 0, show: 0, open: 0, beat: 0, lamp: null });
    // the man, in points: his head and knot, his back, his knees, the basin before him, the arm that beats
    const L = [],
      line = (n, f, tag) => {
        for (let i = 0; i < n; i++) L.push([...f(i / (n - 1)), tag]);
      };
    line(11, (u) => [-14 + Math.cos(u * PI * 2) * 17, 132 + Math.sin(u * PI * 2) * 19]);
    line(3, (u) => [-20 - u * 6, 154 + u * 10]);
    line(11, (u) => [-24 - Math.sin(u * PI) * 24, 112 - u * 100]);
    line(8, (u) => [-6 + Math.sin(u * PI) * 14, 110 - u * 58]);
    line(12, (u) => [-40 + u * 92, 14 + Math.sin(u * PI) * 26]);
    line(9, (u) => [48 + u * 62, 46 - Math.sin(u * PI) * 5]);
    line(9, (u) => [54 + Math.sin((u * PI) / 2) * 50, 42 - (1 - Math.abs(u * 2 - 1)) * 28]);
    line(8, (u) => [0 + u * 58, 100 - u * 24], 'arm');
    this.pts = L;
    this.at = L.map((_, i) => [(hash(i) - 0.5) * 300, 20 + hash(i + 50) * 190]);
  }

  tap() {
    this.beat = 1;
  }

  update(dt) {
    this.t += dt;
    this.k = damp(this.k, this.open, 1.6, dt);
    this.beat = Math.max(0, this.beat - dt * 4.5);
    const s = smooth(0, 1, this.show);
    this.pts.forEach((p, i) => {
      const q = this.at[i],
        u = this.t * (0.5 + hash(i) * 0.7) + i,
        X = Math.cos(u) * (60 + hash(i + 9) * 110),
        Y = 96 + Math.sin(u * 1.4) * (30 + hash(i + 19) * 60),
        arm = p[2] ? Math.sin(this.beat * PI) * 26 * (p[0] / 58) : 0;
      q[0] = damp(q[0], lerp(X, p[0], s), 3.4, dt);
      q[1] = damp(q[1], lerp(Y, p[1] + arm, s), p[2] ? 16 : 3.4, dt);
    });
  }

  draw(b, x, hw) {
    if (this.k < 0.02 || Math.abs(this.x - x) > hw + 400) return;
    const { x: X, k, w, t } = this,
      top = Array.from({ length: 25 }, (_, i) => {
        const u = (i / 24) * PI;
        return [X - Math.cos(u) * w * k, 3 + Math.sin(u) * 5];
      }),
      low = Array.from({ length: 25 }, (_, i) => {
        const u = (i / 24) * PI;
        return [X + Math.cos(u) * w * k, 3 - Math.sin(u) * 186 * k];
      });
    b.shape([...top, ...low], [0.06, 0.17, 0.22, 0.96], M.GLOW, 0.05, 6, X, -70);
    b.tube(
      low,
      low.map((_, i) => 2 + Math.sin((i / 24) * PI) * 3),
      [0.7, 0.96, 1, 0.75 * k],
      M.GLOW,
      0.4,
      0,
    );
    for (let i = 0; i < 5; i++) {
      const u = (t * 0.6 + i / 5) % 1;
      b.quad(
        X + (hash(i + Math.floor(t * 0.6 + i / 5)) - 0.5) * w * 1.3,
        -20 - hash(i + 3) * 60,
        60 * u + 6,
        13 * u + 2,
        0,
        [0.8, 0.98, 1, (1 - u) * 0.7 * k],
        M.RING,
        0.4,
        0.4,
      );
    }
    // upside down
    const c = [0.4, 0.92, 1, k];
    this.at.forEach(([u, v], i) => {
      if (Math.abs(u) > w * 0.94) return;
      this.g.fx.butterfly(
        b,
        X + u,
        2 - v * 0.96 * k,
        6.4 + hash(i) * 3.4,
        t * 9 + i * 2,
        PI + Math.sin(t * 2 + i) * 0.3,
        c,
        0.95,
      );
    });
    if (this.lamp && this.lamp.alpha > 0.02) {
      const z = clamp(this.lamp.x - X, -w * 0.8, w * 0.8);
      b.glow(X + z, -74, 26, [1, 0.66, 0.28, 1], 0.6 * k * this.lamp.alpha);
      b.quad(X + z, -74, 5, 5, 0, [1, 0.86, 0.6, k * this.lamp.alpha], M.DISC, 1);
    }
    b.tube(
      top,
      top.map(() => 1.6),
      [0.86, 1, 1, 0.8 * k],
      M.GLOW,
      0.5,
      0,
    );
  }
}
