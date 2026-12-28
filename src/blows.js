// What flies and falls: arrows, fire running along the ground, and everything a foe or a boss lets loose (hazards.js, or its own).
import { mark, missile } from './drawings/strikes.js';
import { clamp, hyp, sign, chance, segBox, PI } from './util.js';
import { M } from './batch.js';
import { Fall, Burst } from './hazards.js';

export class Blows {
  constructor(g) {
    this.g = g;
  }

  // ---- let loose
  shoot(x, y, a, v, dmg, from, oil = false) {
    this.g.shots.push({ x, y, a, v, dmg, from, oil, t: 0 });
  }

  wave(x, y, dir, dmg, life = 0.8) {
    const b = this.g.bossFoe;
    const move = b?.action || b?.move || b?.last1 || b?.last;
    this.g.waves.push({ x, y, dir, dmg, life, t: 0, x0: x, move });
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
      p.turningBlade &&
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
      const q = p.hurt(s.dmg, sign(c), s.from, true, true, 'spit');
      if (q === 'hit') return false;
      if (q === 'pass') s.spent = 1;
    }
    const fl = g.level.floorAt(s.x, s.y + 20);
    if (fl !== null && s.y < fl && s.y > fl - 34) {
      if (s.oil && !s.back && !s.spent) s.from.kindle(s.x, fl);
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
    if (
      !w.hit &&
      Math.abs(p.x - w.x) < 30 &&
      p.y < w.y + 46 &&
      p.y > w.y - 40 &&
      p.hurt(w.dmg, w.dir, null, true, false, w.move)
    )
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
      const feather = !!s.from?.knot;
      if (s.oil && !s.back && !s.spent) {
        mark(b, 'fire', s.x - c * 82, s.y - n * 82, 117, 38, s.a, 0.9, 0.29);
      }
      const frozen = s.from?.as === 'she' || s.from?.kind === 'she';
      missile(
        b,
        feather ? 'pinion' : frozen ? 'needle' : 'arrow',
        s.x,
        s.y,
        s.a,
        feather ? 105 : frozen ? 94 : 84,
        s.back,
        s.spent ? 0.45 : 1,
      );
    }
    for (const w of this.g.waves) {
      const fade = clamp((w.life - w.t) / 0.14);
      const h = (52 + 6 * Math.sin(w.t * 36)) * fade;
      mark(b, 'fire', w.x, w.y, w.dir * 127, h, 0, w.hit ? 0.43 : 0.98, 0.35, null, 0.83, 0.08);
      mark(b, 'sparks', w.x - w.dir * 6, w.y + 3, -w.dir * 86, h * 0.67, 0, 0.75 * fade, 0.17, null, 0.06, 0.14);
    }
  }
}
