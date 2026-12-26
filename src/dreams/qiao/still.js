// 停住的雪: that night's snow, still in the air. She can walk into it, and it moves aside; a blade going home makes it shiver. Nothing falls.
// Tiles hang there in the middle of coming down, and whoever is cut here ends as snow, and that stays where it is as well.
// When the last nail has come out, all of it falls.
import { clamp, damp, hash, rnd, TAU } from '../../util.js';
import { M } from '../../batch.js';
import { Rule } from '../../rules/rule.js';

const SNOW = [0.9, 0.95, 1, 1],
  CLAY = [
    [0.34, 0.36, 0.5, 1],
    [0.5, 0.52, 0.68, 1],
  ],
  W = 2300,
  H = 860,
  NEAR = 96, // so close it gives way
  LAYERS = [
    [0.55, 120, 3.6, 0.6],
    [0.82, 130, 5, 0.85],
    [1, 210, 6.4, 1.15],
  ], // [how far off, how many, how large, how bright]
  FRONT = [1.35, 22, 17, 0.5];
const mod = (a, b) => ((a % b) + b) % b;

export class Still extends Rule {
  constructor(g, level) {
    super(g, level);
    this.t = 0;
    this.stir = 0; // the click has been here
    this.down = 0; // it falls: how fast
    this.fell_ = 0;
    this.L = LAYERS.map(([p, n, s, a], k) =>
      Array.from({ length: n }, (_, i) => ({
        x: hash(i * 3.17 + k * 51) * W,
        y: -40 + hash(i * 7.31 + k * 17) * H,
        s: s * (0.6 + hash(i * 1.9 + k) * 0.9),
        a: a * (0.6 + 0.4 * hash(i * 5.3)),
        p,
        i,
        dx: 0,
        dy: 0,
      })),
    );
    this.F = Array.from({ length: FRONT[1] }, (_, i) => ({
      x: hash(i * 9.7) * W,
      y: hash(i * 4.3) * H,
      s: FRONT[2] * (0.6 + hash(i) * 0.8),
      i,
    }));
    this.heaps = []; // what is left of those who were cut
    this.tiles = (level.tiles || []).flatMap(([x, y, n]) =>
      Array.from({ length: n }, (_, i) => ({
        x: x + (hash(i * 3.3 + x) - 0.5) * 300,
        y: y - hash(i * 7.9 + x) * 250,
        r: hash(i * 5.1 + x) * TAU,
        s: 17 + hash(i + x) * 11,
        vy: 0,
        i,
      })),
    );
  }

  get here() {
    return !this.level.inside || this.down;
  }

  // the sound of it goes through all of them at once
  click() {
    this.stir = 1;
  }

  // somebody has come apart
  powder(x, y) {
    for (let i = 0; i < 26 && this.heaps.length < 460; i++) {
      const a = rnd(TAU),
        v = rnd(40, 560);
      this.heaps.push({
        x: x + rnd(-14, 14),
        y: y + rnd(-60, 60),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.7 + 60,
        s: rnd(2.6, 7),
        i,
      });
    }
  }

  // all of it, at last
  fall() {
    if (this.down) return;
    this.down = 0.001;
    this.g.sfx('snow');
  }

  step(dt) {
    const g = this.g,
      p = g.player;
    this.t += dt;
    this.stir = damp(this.stir, 0, 2.6, dt);
    if (this.down) {
      this.down = Math.min(1, this.down + dt * 0.3);
      this.fell_ += dt * this.down;
      for (const q of this.tiles) {
        if (q.y < 8) continue;
        q.vy -= 1500 * dt;
        q.y = Math.max(6, q.y + q.vy * dt);
      }
    }
    const push = 0.6 + Math.min(1, Math.hypot(p.vx, p.vy) / 500);
    for (const q of this.L[2]) {
      const X = g.cam.x - W / 2 + mod(q.x - g.cam.x, W) + q.dx,
        ux = X - p.x,
        uy = q.y + q.dy - p.cy,
        d = Math.hypot(ux, uy * 0.8) || 1;
      if (d < NEAR) {
        const k = (NEAR - d) * 9 * push * dt;
        q.dx = clamp(q.dx + (ux / d) * k, -150, 150);
        q.dy = clamp(q.dy + (uy / d) * k, -130, 130);
      }
    }
    for (const q of this.heaps) {
      if (this.down) {
        q.vy = damp(q.vy, -170, 2, dt);
        if (q.y < 4) q.vy = 0;
      } else {
        q.vx = damp(q.vx, 0, 5, dt);
        q.vy = damp(q.vy, 0, 5, dt);
      }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      const ux = q.x - p.x,
        uy = q.y - p.cy,
        d = Math.hypot(ux, uy * 0.8) || 1;
      if (d < 74) {
        q.x += (ux / d) * (74 - d) * 9 * dt;
        q.y = Math.max(4, q.y + (uy / d) * (74 - d) * 9 * dt);
      }
    }
  }

  // where a flake is just now
  at(q, x) {
    const s = this.stir,
      u = this.fell_ * (70 + 60 * hash(q.i * 2.3)) * (q.p || 1.3),
      j = s > 0.02 ? Math.sin(this.t * 60 + q.i * 2.1) * 5 * s : 0,
      y = this.down ? -60 + mod(q.y + 60 - u, H) : q.y;
    return [
      x -
        W / 2 +
        mod(q.x - x * (q.p || FRONT[0]) + (this.down ? Math.sin(this.t + q.i) * 14 * this.down : 0), W) +
        (q.dx || 0) +
        j,
      y + (q.dy || 0) + j * 0.6,
    ];
  }

  draw(b, x, hw) {
    if (!this.here) return;
    this.fires(b, x, hw);
    const end = this.level.end + 200;
    for (const L of this.L)
      for (const q of L) {
        const [X, y] = this.at(q, x);
        if (Math.abs(X - x) > hw || X > end || y < 0) continue;
        b.glow(X, y, q.s, SNOW, q.a);
      }
    for (const q of this.heaps) if (Math.abs(q.x - x) < hw) b.glow(q.x, q.y, q.s * 1.5, SNOW, 1.1);
    for (const q of this.tiles) {
      if (Math.abs(q.x - x) > hw) continue;
      const r = q.r + this.stir * Math.sin(this.t * 50 + q.i) * 0.06;
      const c = Math.cos(r) * q.s,
        s = Math.sin(r) * q.s,
        at = (u, v) => [q.x + c * u - s * v, q.y + s * u + c * v];
      // a round tile, seen from its end
      b.shape(
        [
          at(-0.8, -0.3),
          at(-0.56, 0.24),
          at(0, 0.5),
          at(0.56, 0.24),
          at(0.8, -0.3),
          at(0.5, -0.3),
          at(0.3, 0.02),
          at(0, 0.16),
          at(-0.3, 0.02),
          at(-0.5, -0.3),
        ],
        CLAY[q.i & 1],
        M.BODY,
        0.08,
        2,
      );
      b.tube([at(-0.62, 0.2), at(0, 0.5), at(0.62, 0.2)], [1.4, 2.2, 1.4], SNOW, M.BODY, 0.2);
    }
  }

  // far away it burns, or did: the light of it and the smoke stand where they stood
  fires(b, x, hw) {
    if (this.level.inside) return;
    for (let i = 0; i < 9; i++) {
      const p = 0.3 + hash(i * 3.7) * 0.2,
        X = x * (1 - p) + (600 + i * 1700 + hash(i) * 500) * p,
        s = 0.7 + hash(i * 6.1) * 0.7;
      if (Math.abs(X - x) > hw + 300) continue;
      b.glow(X, 90, 250 * s, [1, 0.34, 0.12, 1], 0.2);
      b.glow(X, 80, 90 * s, [1, 0.5, 0.2, 1], 0.2);
      const P = [];
      for (let j = 0; j <= 8; j++) {
        const u = j / 8;
        P.push([X + Math.sin(u * 5 + i * 2) * 40 * u + u * 120, 60 + u * 560 * s]);
      }
      b.tube(
        P,
        P.map((_, j) => (14 + j * 7) * s),
        [0.16, 0.13, 0.2, 0.3],
        M.GLOW,
        0,
        0,
      );
    }
  }

  overlay(b, x, hw) {
    if (!this.here) return;
    for (const q of this.F) {
      const [X, y] = this.at(q, x);
      if (Math.abs(X - x) < hw && X < this.level.end + 200) b.glow(X, y, q.s, SNOW, 0.32);
    }
    // where the click ran along
    if (this.stir > 0.2)
      b.glow(this.g.player.x, this.g.player.cy, 420 * (1.4 - this.stir), [0.7, 0.9, 1, 1], 0.12 * this.stir);
  }
}
