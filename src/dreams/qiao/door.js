// 青铜门: the end of the city. It stays shut until 宵烛 has said what she had to say, and then opens for one.
// Behind it is another place altogether: lower down, dark, and standing in water. Going through is a moment of black, and the last of the warm light goes out in the crack.
import { clamp, damp, lerp, smooth } from '../../util.js';
import { cutout } from '../../drawings/cutout.js';
import { M, STRIDE } from '../../batch.js';
import { Rule } from '../../rules/rule.js';
import { lapel, wick } from '../../people/wick.js';

const WARM = [1, 0.62, 0.26, 1],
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
    this.listen = 0;
    this.cupped = 0;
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
    this.dim = damp(this.dim || 0, this.parting ? 1 : 0, 3.9, dt);
    if (this.parting) {
      const voice = g.talk.on && g.talk.L[g.talk.i][0];
      this.listen = damp(this.listen, voice === 'zhu' ? 1 : 0, 5, dt);
      this.cupped = damp(this.cupped, this.carries ? 1 : 0, 6, dt);
    }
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
    // Cover the right edge even when the gate is framed on an ultrawide display.
    for (let at = X - 690; at < x + hw + 130; at += 1190)
      cutout(b, 'bronze', 'gate.wall', at + 609, TOP * 0.5, 1230, TOP + 12);
    this.leaves(b, X, this.k, 1);
    for (const s of [-1, 1]) cutout(b, 'bronze', 'gate.lion', X + s * 272, 58, -s * 103, 120);
    if (this.dim > 0.002) {
      b.quad(x, 180, hw * 2 + 140, 1800, 0, [0.011, 0.013, 0.024, this.dim * 0.62], M.GLOW, 0);
      const z = this.g.beats?.who.zhu;
      if (z) b.glow(z.x, z.y + 118, 186, WARM, 0.13 * this.dim);
    }
  }

  // the two leaves: k how far apart. lit: which side of it one sees
  leaves(b, X, k, lit) {
    const open = smooth(0, 1, k);
    const tint = lit ? [1, 1, 1, 1] : [0.3, 0.36, 0.47, 1];
    cutout(b, 'bronze', 'gate.beam', X, HIGH + 41, 442, 100, { tint });
    for (const s of [-1, 1]) cutout(b, 'bronze', 'gate.post', X + s * (HALF + 38), 180, -s * 91, 367, { tint });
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
      cutout(b, 'bronze', 'gate.leaf', m, HIGH / 2, -s * (w + 2), HIGH + 4, { tint });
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
    this.leaves(b, X, 0, false);
    const k = this.crack;
    if (k > 0) {
      const w = 7 * k;
      b.quad(X, HIGH / 2, w, HIGH - 8, 0, [WARM[0], WARM[1], WARM[2], clamp(k * 1.6)], M.GLOW, 1.6);
      b.glow(X, 170, 260 * k, WARM, 0.8 * k);
      b.seam(X, 4, X + 190 * k, 4, 9, [WARM[0], WARM[1], WARM[2], 0.6 * k], M.SEAM, 0.8);
    }
  }

  // Put aside the combat motes while she listens. The painted jaw turns
  // about the neck. Only her outstretched wrist moves with the next breath.
  take(b) {
    const p = this.g.player;
    const from = b.n * STRIDE;
    p.draw(b);
    if (p.ctl || p.rig.fr !== 'idle') return;
    const tilt = this.listen * 0.096 + Math.sin(this.t * 2) * 0.024;
    const reach = 0.064 * Math.sin(this.t * 1.65) - this.cupped * 0.21;
    for (let k = from; k < b.n * STRIDE; k += STRIDE) {
      const x = (b.d[k] - p.x) * p.f, y = b.d[k + 1] - p.y;
      const head = y > 120;
      const angle = head ? tilt * smooth(120, 140, y) : reach * smooth(22, 40, x) * smooth(80, 96, y);
      if (!angle) continue;
      const dx = x - (head ? 15 : 23), dy = y - (head ? 128 : 106);
      const c = Math.cos(angle) - 1, s = Math.sin(angle);
      b.d[k] += p.f * (dx * c - dy * s);
      b.d[k + 1] += dx * s + dy * c;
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
