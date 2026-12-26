// 青铜门: the end of the city. It stays shut until 宵烛 has said what she had to say, and then opens for one.
// Behind it is another place altogether: lower down, dark, and standing in water. Going through is a moment of black, and the last of the warm light goes out in the crack.
import { clamp, damp, hex, lerp, PI, smooth } from '../../util.js';
import { M } from '../../batch.js';
import { Rule } from '../../rules/rule.js';
import { lapel, wick } from '../../people/wick.js';

const BRONZE = hex(0x6a4a2c),
  DARK = hex(0x1c120c),
  EDGE = hex(0xa87a40),
  STUD = hex(0xc89850),
  WALL = [0.86, 0.26, 0.17, 1],
  TILE = [0.4, 0.44, 0.6, 1],
  STONE = [0.62, 0.6, 0.62, 1],
  SNOW = [0.94, 0.96, 1, 1],
  WARM = [1, 0.62, 0.26, 1],
  HALF = 150, // half the opening
  HIGH = 330,
  TOP = 400, // of the wall
  OUT = 2.8; // so long the crack stays warm

export class Door extends Rule {
  constructor(g, level) {
    super(g, level);
    this.t = 0;
    this.open = false;
    this.k = 0; // how far the leaves stand apart
    this.crack = 0;
    this.carries = false; // the wick is with her
    this.going = null;
  }

  enter(at) {
    if (at.x > this.level.inner - 90) this.arrive(true);
  }

  // she is behind it: another floor, another light, no way back
  arrive(now) {
    const lv = this.level;
    lv.inside = true;
    lv.x0 = lv.inner - 60;
    for (const q of lv.plats) if (q.city) q.hide = true;
    this.carries = true;
    this.open = false;
    this.crack = now ? 0 : 1;
  }

  block(ox, x, y, w) {
    const lv = this.level,
      at = lv.door + (this.open ? 46 : -40);
    if (lv.inside || x < at || ox > lv.door + 400) return null;
    return { x: at, by: this };
  }

  onBonk() {
    this.g.sfx('beng');
  }

  step(dt) {
    const g = this.g,
      p = g.player,
      lv = this.level;
    this.t += dt;
    this.k = damp(this.k, this.open ? 1 : 0, 2.4, dt);
    if (lv.inside) this.crack = Math.max(0, this.crack - dt / OUT);
    if (this.going) return this.pass(dt);
    if (!lv.inside && p.x > lv.inner - 90) this.arrive(true); // put down there by somebody's hand
    if (lv.inside || !this.open || p.x < lv.door - 60 || p.dead || !p.ctl) return;
    this.going = { t: 0 };
    p.ctl = false;
    g.sfx('wind');
    if (!g.fast) g.ui.fade(1, 420);
  }

  pass(dt) {
    const g = this.g,
      p = g.player,
      q = this.going,
      lv = this.level;
    q.t += dt;
    p.vx = 0;
    if (!q.over && q.t > (g.fast ? 0 : 0.55)) {
      q.over = true;
      this.arrive();
      p.seams.length = 0;
      Object.assign(p, {
        x: lv.inner + 60,
        y: 0,
        vx: 0,
        vy: 0,
        f: 1,
        ground: true,
        path: null,
        safeX: lv.inner + 60,
        safeY: 0,
      });
      p.to('idle');
      g.cam.cut(p.x);
      g.cam.bx = g.cam.by = undefined;
      g.check = { x: p.x, y: 0 };
      g.stage.store();
      g.sfx('slam');
      g.sfx('whale');
      if (!g.fast) g.ui.fade(0, 1100);
    }
    if (q.t > (g.fast ? 0.02 : 1.3)) {
      this.going = null;
      p.ctl = true;
    }
  }

  draw(b, x, hw) {
    const lv = this.level;
    if (lv.inside) return this.back(b, x, hw);
    const X = lv.door;
    if (X - 900 > x + hw) return;
    // the wall it is in
    const x0 = X - 620,
      x1 = X + 1100;
    b.quad((x0 + x1) / 2, TOP / 2, x1 - x0, TOP, 0, WALL, M.PAPER, 0.04);
    b.quad((x0 + x1) / 2, 34, x1 - x0, 68, 0, STONE, M.BODY, 0.03);
    b.quad((x0 + x1) / 2, TOP + 8, x1 - x0 + 60, 30, 0, TILE, M.BODY, 0.03);
    for (let i = 0; i * 46 < x1 - x0 + 60; i++) {
      const u = x0 - 20 + i * 46;
      if (Math.abs(u - x) > hw) continue;
      b.disc(u, TOP - 6, 13, TILE, M.BODY, 0.04, 10);
      b.disc(u, TOP - 6, 8, STONE, M.BODY, 0.02, 9);
      b.disc(u + 12, TOP + 25, 17 + (i % 3) * 3, SNOW, M.BODY, 0.14, 10);
    }
    this.leaves(b, X, this.k, 1);
  }

  // the two leaves: k how far apart. lit: which side of it one sees
  leaves(b, X, k, lit) {
    const open = smooth(0, 1, k);
    b.quad(X, HIGH / 2 + 12, HALF * 2 + 64, HIGH + 40, 0, STONE, M.BODY, 0.03);
    b.quad(X, HIGH / 2, HALF * 2 + 8, HIGH, 0, [0.004, 0.005, 0.01, 1], M.GLOW, 0);
    if (lit && open > 0.02) {
      // no light comes out of there
      b.glow(X, 210, 200 * open, [0.4, 0.5, 0.8, 1], 0.12 * open);
    }
    for (const s of [-1, 1]) {
      const w = HALF * lerp(1, 0.24, open),
        a = X + s * HALF,
        z = X + s * (HALF - w),
        m = (a + z) / 2;
      b.quad(m, HIGH / 2, w - 2, HIGH - 6, 0, BRONZE, M.BODY, 0.05);
      b.quad(m, HIGH / 2, w * 0.9, HIGH - 34, 0, DARK, M.BODY, 0.03);
      b.quad(m, HIGH / 2, w * 0.84, HIGH - 44, 0, BRONZE, M.BODY, 0.06);
      b.quad(z, HIGH / 2, 4, HIGH - 6, 0, EDGE, M.BODY, 0.12);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 8; j++)
          b.disc(lerp(a, z, (i + 0.8) / 4.8), 30 + j * 39, 7.5 * (0.4 + 0.6 * (w / HALF)), STUD, M.BODY, 0.1, 9);
      const rx = lerp(a, z, 0.8);
      b.disc(rx, 170, 17 * (w / HALF), DARK, M.BODY, 0.05, 14);
      b.tube(
        Array.from({ length: 11 }, (_, i) => [
          rx + Math.sin((i / 10) * PI * 2) * 15 * (w / HALF),
          152 - Math.cos((i / 10) * PI * 2) * 17,
        ]),
        Array(11).fill(2.6),
        EDGE,
        M.BODY,
        0.15,
      );
    }
  }

  // from inside: her light is on the other side of it, for a little while
  back(b, x, hw) {
    const X = this.level.inner + 20;
    if (X + 400 < x - hw) return;
    b.quad(X - 560, 380, 1400, 900, 0, [0.012, 0.015, 0.025, 1], M.GLOW, 0);
    // the wall it stands in goes over into the dark hall
    for (let i = 0; i < 9; i++)
      b.quad(X + 140 + i * 11, 380, 22 + i * 22, 900, 0, [0.012, 0.015, 0.025, 0.24], M.GLOW, 0);
    b.quad(X, HIGH / 2 + 12, HALF * 2 + 64, HIGH + 40, 0, [0.03, 0.034, 0.05, 1], M.BODY, 0.01);
    for (const s of [-1, 1])
      b.quad(X + (s * HALF) / 2, HIGH / 2, HALF - 3, HIGH - 6, 0, [0.05, 0.042, 0.042, 1], M.BODY, 0.01);
    const k = this.crack;
    if (k > 0) {
      const w = 7 * k;
      b.quad(X, HIGH / 2, w, HIGH - 8, 0, [WARM[0], WARM[1], WARM[2], clamp(k * 1.6)], M.GLOW, 1.6);
      b.glow(X, 170, 260 * k, WARM, 0.8 * k);
      b.seam(X, 4, X + 190 * k, 4, 9, [WARM[0], WARM[1], WARM[2], 0.6 * k], M.SEAM, 0.8);
    }
  }

  overlay(b) {
    const p = this.g.player;
    if (this.carries && !p.hide && !p.dead) wick(b, ...lapel(p), this.t);
  }

  mirror(m) {
    const p = this.g.player;
    if (this.carries && !p.hide && !p.dead) m.glow(p.x, p.y + 104, 60, WARM, 0.8);
  }
}
