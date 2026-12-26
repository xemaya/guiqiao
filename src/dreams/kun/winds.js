// The winds of this place. One goes up, once the vane is lit: it lifts whoever stands in it to the island above. The other one stands at the edge of everything and lets nobody by,
// until she has come apart into butterflies and together again. It is never seen; what it carries is.
import { chance, clamp, damp, hash, hex, lerp, PI, rnd, TAU } from '../../util.js';
import { M } from '../../batch.js';
import { Rule } from '../../rules/rule.js';

const LIFT = 780,
  POST = hex(0x4a3a30),
  GILT = hex(0xd8a64a),
  FIRE = [1, 0.66, 0.28, 1],
  AIR = [0.86, 0.95, 1, 1],
  TAILS = [hex(0xe86a4a), hex(0xf2d8a8), hex(0x6ab0c8)];

export class Winds extends Rule {
  constructor(g, level) {
    super(g, level);
    // x: the vane; a, b: where it blows; y0, y1: from the ground up to where it lets go
    this.up = { ...level.updraft, k: 0, on: false };
    this.edge = level.edge; // where nobody gets any further
    this.shut = true;
    this.k = 1;
    this.t = 0;
    this.turn = 0;
  }

  enter(at) {
    // The old islands moved. A saved position can now lie below one or
    // between two. Use the solid island under it or the last one behind it.
    const lv = this.level;
    if (at.x < lv.crossing.from && lv.floorAt(at.x, at.y) === null) {
      for (let i = lv.plats.length - 1; i >= 0; i--) {
        const island = lv.plats[i];
        if (island.thin || island.off || island.x0 > at.x) continue;
        at.x = Math.min(at.x, island.x1 - 80);
        at.y = island.y;
        break;
      }
    }
    if (at.x > this.up.x + 60) this.up.on = true;
    if (at.x > this.edge) this.open();
  }

  blow() {
    if (this.up.on) return;
    this.up.on = true;
    this.g.sfx('wind');
    this.g.fx.ring(this.up.x, this.up.y0 + 210, 160, FIRE, 1.2, 0.6);
  }

  open() {
    this.shut = false;
  }

  onBonk() {}

  block(ox, x, y, w) {
    if (!this.shut) return null;
    const X = this.edge - w;
    return ox <= X + 1 && x > X ? { x: X, by: this } : null;
  }

  step(dt) {
    const g = this.g,
      p = g.player,
      U = this.up;
    this.t += dt;
    U.k = damp(U.k, U.on ? 1 : 0, 1.6, dt);
    this.turn += dt * (0.6 + U.k * 7);
    this.k = damp(this.k, this.shut ? 1 : 0, 1.4, dt);
    if (U.k > 0.3 && p.x > U.a && p.x < U.b && p.y < U.y1 && !p.path && p.st !== 'dash' && !p.dead) {
      if (p.ground) {
        p.ground = false;
        p.y += 2;
        p.vy = Math.max(p.vy, 260);
        if (p.st !== 'air') p.to('air');
      }
      p.vy = damp(p.vy, LIFT * clamp((U.y1 - p.y) / 160, 0.35, 1), 9, dt);
      p.jumps = Math.max(p.jumps, 1);
      // it holds her in the middle of it until she is high enough
      if (p.y < U.top && p.x > U.b - 70 && p.vx > 0) p.x = damp(p.x, U.b - 70, 14, dt);
    }
    if (U.k > 0.2 && Math.abs(U.x - p.x) < 1100 && chance(dt * 22))
      g.fx.add({
        x: rnd(U.a, U.b),
        y: U.y0 + rnd(0, 60),
        vx: rnd(-20, 20),
        vy: rnd(420, 760),
        g: -40,
        drag: 0.1,
        vr: rnd(-3, 3),
        life: rnd(0.7, 1.2),
        size: rnd(8, 16),
        c: chance(0.3) ? [1, 0.86, 0.6, 1] : AIR,
        m: M.PETAL,
        e: 0.3,
      });
    // against her
    if (this.k > 0.1 && Math.abs(this.edge - p.x) < 1300) {
      if (chance(dt * 40 * this.k))
        g.fx.add({
          x: this.edge + rnd(0, 700),
          y: rnd(10, 460),
          vx: -rnd(700, 1200),
          vy: rnd(-60, 60),
          g: 0,
          drag: 0.05,
          vr: rnd(-6, 6),
          life: rnd(0.7, 1.1),
          size: rnd(7, 15),
          c: AIR,
          m: M.PETAL,
          e: 0.3,
        });
      const d = this.edge - p.x;
      if (this.shut && d < 330 && !p.path && p.st !== 'dash' && p.ctl) p.x -= dt * 150 * clamp(1 - d / 330);
    }
  }

  draw(b, x, hw) {
    const U = this.up,
      t = this.t;
    if (Math.abs(U.x - x) < hw + 400) {
      const { x: X, y0: Y } = U,
        c = Math.cos(this.turn);
      // a post, a lamp at its head, and above it a bird of gilt sheet that turns with the wind
      b.tube(
        [
          [X, Y - 6],
          [X, Y + 120],
          [X, Y + 214],
        ],
        [9, 7, 5],
        POST,
        M.BODY,
        0.03,
      );
      b.quad(X, Y + 4, 62, 16, 0, POST, M.BODY, 0.03);
      b.shape(
        [
          [X - 16, Y + 150],
          [X + 16, Y + 150],
          [X + 12, Y + 190],
          [X - 12, Y + 190],
        ],
        [1, 0.72 + 0.1 * U.k, 0.42, 1],
        M.PAPER,
        0.1 + U.k * 0.7,
        4,
      );
      b.glow(X, Y + 170, 60 + 130 * U.k, FIRE, 0.12 + 0.7 * U.k);
      b.shape(
        [
          [X - 46 * c, Y + 226],
          [X - 8 * c, Y + 248],
          [X + 34 * c, Y + 238],
          [X + 60 * c, Y + 246],
          [X + 36 * c, Y + 228],
          [X + 4 * c, Y + 222],
        ],
        GILT,
        M.BODY,
        0.16,
        4,
      );
      for (let i = 0; i < 3; i++) {
        const P = [];
        for (let j = 0; j <= 7; j++) {
          const u = j / 7,
            a = t * (2 + 5 * U.k) - u * 4 + i * 2.1;
          P.push([
            X + Math.sin(a) * 22 * u + (i - 1) * 12 * u,
            Y + 206 + (U.k * 190 - (1 - U.k) * 110) * u + Math.cos(a) * 8 * u,
          ]);
        }
        b.tube(
          P,
          P.map((_, j) => 4 * (1 - j / 9)),
          TAILS[i],
          M.PAPER,
          0.16,
        );
      }
      // cloud, pushed up from below
      if (U.k > 0.03)
        for (let i = 0; i < 11; i++) {
          const u = (hash(i * 3.7) + t * (0.32 + hash(i) * 0.2)) % 1,
            q = lerp(U.a, U.b, hash(i * 9.1));
          b.seam(
            q,
            lerp(U.y0 - 120, U.y1, u),
            q + Math.sin(t + i) * 12,
            lerp(U.y0 - 120, U.y1, u) + 130,
            13,
            [...AIR.slice(0, 3), 0.34 * U.k * Math.sin(u * PI)],
            M.SEAM,
            0.3,
            1,
            i,
          );
        }
    }
    if (this.k > 0.03 && Math.abs(this.edge - x) < hw + 700)
      for (let i = 0; i < 16; i++) {
        const u = (hash(i * 5.3) + t * (0.8 + hash(i) * 0.6)) % 1,
          X = this.edge + 620 - u * 900,
          Y = 20 + hash(i * 2.9) * 460 + Math.sin(t * 2 + i) * 16;
        b.seam(
          X,
          Y,
          X + 170,
          Y + Math.sin(t * 3 + i) * 10,
          9,
          [...AIR.slice(0, 3), 0.5 * this.k * Math.sin(u * PI)],
          M.SEAM,
          0.35,
          1,
          i * TAU,
        );
      }
  }
}
