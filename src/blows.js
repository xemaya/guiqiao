// What flies and falls: arrows, fire running along the ground, and everything a foe or a boss lets loose (hazards.js, or its own).
import { clamp, hyp, sign, chance, segBox, PI } from './util.js';
import { M } from './batch.js';
import { Fall, Burst } from './hazards.js';

export class Blows {
  constructor(g) {
    this.g = g;
  }

  // ---- let loose
  shoot(x, y, a, v, dmg, from) {
    this.g.shots.push({ x, y, a, v, dmg, from, t: 0 });
  }

  wave(x, y, dir, dmg, life = 0.8) {
    this.g.waves.push({ x, y, dir, dmg, life, t: 0, x0: x });
  }

  fall(x, wait, dmg, from) {
    const g = this.g,
      [a, b] = g.bounds(),
      X = clamp(x, a + 20, b - 20),
      y = g.level.floorAt(X, g.player.y + 60);
    if (y !== null) g.haz.push(new Fall(X, y, wait, dmg, from));
  }

  burstUp(x, y, dmg, h, w, wait) {
    const [a, b] = this.g.bounds();
    if (x > a && x < b) this.g.haz.push(new Burst(x, y, dmg, h, w, wait));
  }

  step(dt) {
    const g = this.g;
    g.shots = g.shots.filter((s) => this.arrow(s, dt));
    if (g.haz.length) g.haz = g.haz.filter((h) => h.step(dt, g) !== false);
    g.waves = g.waves.filter((w) => this.run(w, dt));
  }

  // -> false: it is spent
  arrow(s, dt) {
    const g = this.g,
      p = g.player,
      c = Math.cos(s.a),
      n = Math.sin(s.a);
    s.t += dt;
    s.x += c * s.v * dt;
    s.y += n * s.v * dt;
    const hers = segBox(s.x, s.y, s.x - c * 50, s.y - n * 50, p.x - 16, p.y + 10, p.x + 16, p.y + 158);
    if (
      !s.back &&
      !s.spent &&
      p.atk &&
      p.atk.hits &&
      !p.atk.committed &&
      p.t > p.atk.t0 - 0.03 &&
      p.t < p.atk.t1 + 0.05 &&
      hyp(s.x - p.x - p.f * 50, s.y - p.cy) < 125
    ) {
      this.sendBack(s);
      return true;
    }
    if (s.back) {
      for (const e of g.targets())
        if (!e.lamp && Math.abs(e.x - s.x) < e.w + 30 && Math.abs(e.cy - s.y) < e.h / 2 + 10) {
          const d = sign(Math.cos(s.a));
          e.onHit({
            move: 'reflect',
            reflected: true,
            committed: false,
            charged: false,
            dmg: 60,
            push: 300 * d,
            lift: 300,
            dir: d,
            launch: 1,
            heavy: 1,
            pierce: 1,
          });
          return false;
        }
    } else if (!s.spent && hers) {
      const q = p.hurt(s.dmg, sign(c), s.from, true, true);
      if (q === 'hit') return false;
      if (q === 'pass') s.spent = 1;
    }
    const fl = g.level.floorAt(s.x, s.y + 20);
    if (fl !== null && s.y < fl && s.y > fl - 34) {
      g.fx.spark(s.x, s.y, PI / 2, 5);
      return false;
    }
    return s.t < 2.4;
  }

  sendBack(s) {
    const g = this.g,
      gone = s.from.gone,
      tx = gone ? s.x + g.player.f * 500 : s.from.x,
      ty = gone ? s.y : s.from.cy;
    s.back = true;
    g.combat.reflect(s);
    s.a = Math.atan2(ty - s.y, tx - s.x);
    s.v = 2100;
    g.sfx('clang');
    g.stop(0.06);
    g.fx.spark(s.x, s.y, s.a, 12);
  }

  run(w, dt) {
    const g = this.g,
      p = g.player,
      [a, b] = g.bounds();
    w.t += dt;
    w.x += w.dir * 640 * dt;
    if (!w.hit && Math.abs(p.x - w.x) < 30 && p.y < w.y + 46 && p.y > w.y - 40 && p.hurt(w.dmg, w.dir, null, true))
      w.hit = 1;
    if (chance(dt * 50)) g.fx.dust(w.x, w.y, 1, w.dir, [0.9, 0.5, 0.25, 0.5]);
    return w.t < w.life && w.x > a && w.x < b;
  }

  draw(b) {
    for (const s of this.g.shots) {
      const c = Math.cos(s.a),
        n = Math.sin(s.a),
        col = s.back ? [0.4, 0.95, 1, 1] : [1, 0.72, 0.42, 1];
      b.seam(
        s.x - c * 180,
        s.y - n * 180,
        s.x - 22 * c,
        s.y - 22 * n,
        6,
        [col[0], col[1], col[2], 0.72],
        M.TRACE,
        0.55,
      );
      b.glow(s.x, s.y, 24, col, s.back ? 0.82 : 0.28);
      // A forged point and two distinct barbs instead of a square bar.
      const at = (u, v) => [s.x + c * u - n * v, s.y + n * u + c * v];
      b.shape([at(8, 0), at(-15, 6.5), at(-11, 0), at(-15, -6.5)], [0.022, 0.016, 0.014, 1], M.GLOW, 0);
      b.shape([at(4, 0), at(-11, 3.9), at(-8, 0)], col, M.GLOW, 0.26);
      b.tube([at(-62, 0), at(-50, 0.15), at(-10, 0)], [0.28, 1.6, 1.5], [0.08, 0.055, 0.043, 0.92], M.GLOW, 0, 0);
      for (const d of [-1, 1]) b.shape([at(-37, 0), at(-54, d * 5), at(-63, d * 4.2), at(-54, 0)], col, M.GLOW, 0.38);
      b.glow(s.x, s.y, 7.5, [1, 0.98, 0.86, 1], s.back ? 1.25 : 0.43);
    }
    for (const w of this.g.waves) {
      const h = 62 * clamp(1 - w.t / w.life);
      for (let i = 0; i < 4; i++)
        b.quad(
          w.x - w.dir * i * 17,
          w.y + h * (0.42 - i * 0.07),
          34,
          h * (1.1 - i * 0.2),
          0,
          [1, 0.35, 0.1, 1],
          M.FLAME,
          2.6 - i * 0.5,
          i * 3 + w.x0,
        );
    }
  }
}
