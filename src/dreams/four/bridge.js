// 断桥. Until the lamp is lit there is no bridge, only what the frost has left of it. Then it is laid plank by plank, from the far bank to her feet.
// The stumps, planks, ice and lanterns are Codex's (docs/画单交接.md); what melts, when it is laid and how the light runs is decided here.
// It takes its place out of the ordinary ground: level.bridge = [from, to]. Without that there is nothing here but the night and the lamps.
import { clamp, damp, smooth, hash, lerp } from '../../util.js';
import { M } from '../../batch.js';
import { WATER } from '../../level.js';
import { paintPart } from '../../drawings/parts.js';

const PLANK = 58,
  GOLD = [1, 0.7, 0.28, 1];
export class Bridge {
  // range: where the banks are, bridge or no bridge
  constructor(g, level, range) {
    this.g = g;
    this.level = level;
    [this.a, this.b] = range;
    this.gap = !!level.bridge;
    this.t = 0;
    this.k = 0; // how many planks lie
    this.want = 0; // how much of it should, 0 to 1
    this.lit = 0; // the lamps on both banks
    this.on = false;
    this.wave = 0; // how far their light has run
    this.night = 0;
    g.v.dark = 0; // she may have left in the middle of it
    this.planks = [];
    this.from = [this.b + 140, 330];
  }

  // ---- the ground
  open() {
    if (!this.gap || this.planks.length) return;
    const { a, b, level: lv } = this,
      n = Math.round((b - a) / PLANK),
      rest = [];
    for (const q of lv.plats) {
      if (q.y !== 0 || q.thin || q.x1 <= a || q.x0 >= b) rest.push(q);
      else {
        if (q.x0 < a) rest.push({ ...q, x1: a });
        if (q.x1 > b) rest.push({ ...q, x0: b });
      }
    }
    for (let i = 0; i < n; i++)
      this.planks.push({
        x0: lerp(b, a, (i + 1) / n),
        x1: lerp(b, a, i / n),
        y: 0,
        h: 30,
        t: 'wood',
        bare: true,
        off: true,
        hide: true,
      });
    lv.plats = rest.concat(this.planks);
  }

  // all of it lies, and stays
  close(now) {
    this.want = 1;
    if (now) {
      this.k = this.planks.length;
      this.lit = 1;
      this.wave = 1e5;
    }
    this.on = true;
    if (!this.gap || this.k < this.planks.length) return;
    const { a, b, level: lv } = this;
    lv.plats = lv.plats.filter((q) => !this.planks.includes(q) && !q.deck);
    if (this.planks.length) lv.plats.push({ x0: a, x1: b, y: 0, h: 30, t: 'wood', bare: true, hide: true, deck: true });
    this.planks = [];
    this.gap = false;
  }

  get whole() {
    return !this.gap || (this.planks.length > 0 && this.k >= this.planks.length);
  }

  light(x, y) {
    this.on = true;
    this.from = [x, y];
    this.wave = 0;
  }

  lay(q) {
    const g = this.g,
      x = (q.x0 + q.x1) / 2;
    q.off = false;
    g.sfx('step');
    g.fx.dust(x, 2, 2, 0, [1, 0.8, 0.45, 0.4]);
    for (let i = 0; i < 3; i++)
      g.fx.fly(x + (hash(x + i) - 0.5) * 50, -20 + hash(x * 1.7 + i) * 30, {
        vy: 90 + hash(x + i * 3) * 150,
        size: 7 + hash(x * 3 + i) * 6,
        life: 1.6 + hash(x + i * 7),
        c: GOLD,
      });
  }

  update(dt) {
    const g = this.g,
      p = g.player;
    this.t += dt;
    this.lit = damp(this.lit, this.on ? 1 : 0, 1.6, dt);
    if (this.on) this.wave += 1500 * dt;
    // it is dark before the lamps burn
    this.night =
      smooth(this.a - 1500, this.a - 560, p.x) * (1 - smooth(this.b + 300, this.b + 1500, p.x)) * (1 - this.lit);
    if (g.mode === 'play' && !g.seq && (this.night > 0.01 || this.dimmed)) {
      this.dimmed = this.night > 0.01;
      g.v.dark = this.night * 0.3;
    }
    const n = this.planks.length;
    if (!n) return;
    const was = Math.floor(this.k);
    this.k = Math.min(n, this.k + Math.min(9 * dt, Math.max(0, this.want * n - this.k)));
    if (this.k > n - 1e-6) this.k = n;
    for (let i = was; i < Math.floor(this.k); i++) this.lay(this.planks[i]);
    if (this.k >= n && this.want >= 1) this.close();
  }

  // ---- the picture
  draw(b, x, hw) {
    const { a, b: z } = this;
    if (x + hw < a - 1500 || x - hw > z + 1700) return;
    // the night lies over the land and the water. Whoever carries a light stands out against it
    if (this.night > 0.01) {
      const y = this.g.cam.y;
      b.shape(
        [
          [x - hw * 1.2, y - 560],
          [x + hw * 1.2, y - 560],
          [x + hw * 1.2, y + 560],
          [x - hw * 1.2, y + 560],
        ],
        [0.006, 0.012, 0.034, 0.76 * this.night],
        M.GLOW,
        0,
        0,
      );
    }
    this.lamps(b, x, hw);
    this.wood(b);
    if (this.on) this.deck(b);
  }

  // strings of lanterns along both banks. Dark until somebody turns up the wick
  lamps(b, x, hw) {
    const { a, b: z } = this;
    for (const [from, to, s0] of [
      [a - 1260, a + 20, 0],
      [z - 20, z + 1240, 40],
    ]) {
      for (let i = 0; i * 420 < to - from; i++) {
        const x0 = from + i * 420,
          x1 = x0 + 420,
          y0 = 380 + hash(s0 + i) * 90,
          y1 = 380 + hash(s0 + i + 1) * 90;
        if (x1 < x - hw || x0 > x + hw) continue;
        const rope = [];
        for (let k = 0; k <= 8; k++) {
          const u = k / 8;
          rope.push([
            lerp(x0, x1, u),
            lerp(y0, y1, u) - Math.sin(u * Math.PI) * 62 + Math.sin(this.t * 1.1 + u * 6 + i) * 3,
          ]);
        }
        b.tube(rope, new Array(9).fill(0.9), [0.03, 0.03, 0.06, 1], M.BODY, 0, 0);
        for (let k = 1; k < 8; k++) this.lamp(b, rope[k][0], rope[k][1] - 20, 0.62 + hash(k + i * 9 + s0) * 0.3);
      }
      // and behind them, up the hills, too many to count. The water has them all once more
      for (let i = 0; i < 150; i++) {
        const u = hash(i * 3.7 + s0),
          X = lerp(from - 260, to + 260, u) + (x - (from + to) / 2) * 0.12,
          v = hash(i * 1.9 + s0),
          Y = 70 + v * v * 420,
          k = this.burn(X, Y),
          r = 9 + hash(i + s0) ** 2 * 26;
        if (k < 0.02 || Math.abs(X - x) > hw) continue;
        b.glow(X, Y, r, [1, 0.5, 0.15, 1], 0.72 * k);
        b.glow(X, Y, r * 0.3, [1, 0.8, 0.45, 1], 1.5 * k);
        if (Y < 330) b.glow(X + Math.sin(this.t * 1.7 + i) * 4, -124 - Y * 0.75, r * 0.9, [1, 0.42, 0.12, 1], 0.42 * k);
      }
    }
  }

  burn(x, y) {
    return this.on ? clamp((this.wave - Math.hypot(x - this.from[0], y - this.from[1])) / 160) : 0;
  }

  lamp(b, x, y, s) {
    const k = this.burn(x, y),
      o = { scale: s * 1.25, angle: Math.sin(this.t * 1.3 + x * 0.02) * 0.07 },
      top = y + 19.5 * o.scale; // where it hangs
    if (k > 0) {
      b.glow(x, y, 120 * s, [1, 0.44, 0.12, 1], 0.5 * k);
      b.glow(x + Math.sin(this.t * 1.3 + x) * 5, -124 - y, 80 * s, [1, 0.42, 0.12, 1], 0.4 * k);
    }
    paintPart(b, 'lamp.off', x, top, k > 0 ? { ...o, alpha: 1 - k } : o);
    if (k > 0) paintPart(b, 'lamp.on', x, top, { ...o, alpha: k, e: 0 });
  }

  // the stumps on both banks, the planks that lie, and ice on the water where they do not. It melts into the light as they come back
  wood(b) {
    const { a, b: z } = this,
      n = Math.round((z - a) / PLANK),
      w = (z - a) / n,
      lie = this.gap ? Math.floor(this.k) : n;
    for (let i = 0; i < n; i++) {
      const x = z - (i + 0.5) * w;
      if (i < lie) paintPart(b, 'bridge.board', x, 0, { sx: w / PLANK });
      const k = this.gap ? clamp(i - this.k + 1) : 0;
      if (k > 0.02)
        paintPart(b, i % 3 === 1 ? 'ice.high' : 'ice.low', x + (hash(i) - 0.5) * 14, WATER - 2 + Math.sin(this.t * 0.7 + i) * 1.5, {
          f: hash(i * 2.3) > 0.5 ? 1 : -1,
          sx: 0.95,
          sy: 0.8 + hash(i * 3.1) * 0.5,
          alpha: k,
        });
    }
    paintPart(b, 'bridge.left', a, 0);
    paintPart(b, 'bridge.right', z, 0);
  }

  // the bridge holds the light it was laid with
  deck(b) {
    const { a, b: z } = this,
      n = Math.round((z - a) / 46),
      far = this.planks.length ? lerp(z, a, Math.floor(this.k) / this.planks.length) : a;
    for (let i = 0; i <= n; i++) {
      const X = lerp(z, a, i / n);
      if (X < far) break;
      const f = 0.75 + Math.sin(this.t * 0.9 + i * 1.3) * 0.15;
      b.glow(X, -6, 34, GOLD, 0.24 * f);
      const u = (this.t * 0.12 + hash(i)) % 1; // the ice went up in sparks, and they are still about
      b.glow(X + Math.sin(this.t + i * 2) * 16, 6 + u * 150, 5.5, [1, 0.78, 0.36, 1], 1.1 * Math.sin(u * Math.PI));
    }
  }

  // wind and snow, over everybody
  front(b, x, hw) {
    const k = this.night;
    if (k < 0.03) return;
    for (let i = 0; i < 46; i++) {
      const v = 700 + hash(i) * 520,
        W = hw * 2 + 300,
        X = x + hw + 150 - ((this.t * v + hash(i * 5.3) * W) % W),
        Y = -40 + hash(i * 2.9) * 640 - ((this.t * 40) % 60),
        L = 26 + hash(i * 7.7) * 60;
      b.tube(
        [
          [X, Y],
          [X + L, Y + L * 0.16],
        ],
        [0.5, 1.3],
        [0.62, 0.72, 0.92, 0.42 * k],
        M.GLOW,
        0.2,
        0,
      );
    }
  }
}
