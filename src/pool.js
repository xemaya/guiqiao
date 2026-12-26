// 金池: gold on the floor. First only its rim, then it is there, then it is a crust and nobody minds it.
// It hurts whoever stands in it and nobody who goes over it. Never more than two at a time, and there is always floor beside them.
import { clamp, E, PI, rnd, sign, chance } from './util.js';
import { M } from './batch.js';
import { paintPool } from './drawings/parts.js';

const GOLD = [1, 0.6, 0.14, 1],
  WHITE = [1, 0.93, 0.66, 1],
  RIM = [1, 0.3, 0.08, 1],
  STAY = 5, // how long it is hot
  COOL = 0.9,
  FREE = 150; // so much floor stays free between two of them, and between one of them and the end of the floor

export const pools = (g) => g.haz.filter((h) => h instanceof Pool && !h.cold);

export class Pool {
  static most = 2;

  // the place nearest to x where one w wide to each side may be poured, or null
  static room(g, x, y, w) {
    const [l, r] = g.bounds(),
      L = pools(g).filter((q) => Math.abs(q.y - y) < 40),
      ok = (X) => {
        const f = (v) => g.level.floorAt(v, y + 40);
        if (X - w < l + FREE || X + w > r - FREE) return false;
        if (L.some((q) => Math.abs(q.x - X) < q.w + w + FREE)) return false;
        const m = f(X);
        return m !== null && f(X - w - 40) === m && f(X + w + 40) === m && g.block(X - w, X + w, m, 0) === null;
      };
    for (let d = 0; d <= 260; d += 20)
      for (const s of d ? [1, -1] : [1])
        if (ok(x + s * d)) return { x: x + s * d, y: g.level.floorAt(x + s * d, y + 40) };
    return null;
  }

  constructor(from, x, y, w, wait, dmg) {
    Object.assign(this, { from, x, y, w, wait, dmg, t: 0, seed: rnd(9), stay: STAY });
  }

  get hot() {
    return !this.held && this.t > this.wait && this.t < this.wait + this.stay;
  }

  get cold() {
    return this.t >= this.wait + this.stay;
  }

  over(x, y, k = 1) {
    return Math.abs(x - this.x) < this.w * k && Math.abs(y - this.y) < 30;
  }

  // somebody stands fast in it: it sets round his feet, burns nobody any more, and is gone when he is out
  hold(e, T) {
    this.stay = Math.min(this.stay, this.t - this.wait + T);
    this.held = e;
  }

  step(dt, g) {
    this.t += dt;
    const p = g.player,
      k = this.t - this.wait;
    if (this.from.gone && k < 0) return false; // it was never poured
    if (k > 0 && !this.on) {
      this.on = 1;
      g.sfx('slam');
      g.shake(5, 0, -5);
      g.fx.ring(this.x, this.y + 6, this.w * 1.3, GOLD, 1.6, 0.4, 0.2);
      for (let i = 0; i < 12; i++) g.fx.spark(this.x + rnd(-1, 1) * this.w, this.y + 6, PI / 2, 2, GOLD, 620, 0.9);
    }
    if (this.hot) {
      if (chance(dt * 9)) g.fx.petals(this.x + rnd(-0.9, 0.9) * this.w, this.y + 8, 1, [GOLD, WHITE], 130, 1);
      // on foot in it, or in the middle of it when it comes down. Going over it costs nothing and earns nothing
      if (this.over(p.x, p.y, 0.94) && p.ground && p.st !== 'dash' && !(p.outT > 0) && !p.dead)
        p.hurt(this.dmg, sign(p.x - this.x) || 1, null, true);
    }
    return this.t < this.wait + this.stay + COOL;
  }

  draw(b) {
    const k = this.t - this.wait,
      { x, y } = this;
    if (k < 0) {
      const u = clamp(this.t / 0.2),
        n = 0.55 + 0.45 * Math.sin(this.t * 18);
      b.quad(x, y + 4, this.w * 2.1 * E.out(u), 26, 0, RIM, M.RING, 1.1, 0.12);
      paintPool(b, 'warn', x, y + 4, { alpha: u });
      for (const s of [-1, 1]) {
        b.seam(x + s * this.w, y, x + s * this.w, y + 74 * u, 4, [1, 0.42, 0.1, 0.7 * n], M.SEAM, 0.6);
        b.quad(x + s * this.w, y + 6, 12, 12, PI / 4, WHITE, M.GLOW, 1.2 * n);
      }
      return;
    }
    // a crust grows over it from the moment somebody stands fast in it, or when its time is up
    const over = clamp((k - this.stay) / COOL),
      crust = Math.max(over * 2, this.held ? 0.62 : 0),
      heat = clamp(1 - crust),
      last = !over && this.stay - k < 1 ? 0.7 + 0.3 * Math.sin(this.t * 16) : 1,
      come = E.out(clamp(k / 0.12)),
      go = 1 - clamp(over * 2 - 1);
    if (crust > 0) paintPool(b, 'cold', x, y + 4, { alpha: clamp(crust * 1.4) * go });
    if (heat > 0.01) paintPool(b, 'hot', x, y + 4, { alpha: come * heat * last });
    b.quad(x, y + 16, this.w * 2.3, 84, 0, GOLD, M.DISC, 0.42 * heat * last);
    if (heat > 0.1)
      for (let i = 0; i < 4; i++) {
        const u = ((this.t * 0.4 + i * 0.27 + this.seed) % 1) * 2 - 1;
        b.quad(
          x + u * this.w * 0.8,
          y + 18,
          22,
          28 + 8 * Math.sin(this.t * 9 + i * 2),
          0,
          GOLD,
          M.FLAME,
          heat * 0.8,
          this.seed + i,
        );
      }
  }
}
