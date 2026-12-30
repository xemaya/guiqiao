// Short-lived things: petals, sparks, crescents, seams' butterflies, ink, falling halves.
import { rnd, clamp, damp, hyp, PI, TAU, wob, pick, chance, mix } from './util.js';
import { M } from './batch.js';
import { mark, sweep } from './drawings/strikes.js';
import { drawFracture } from './drawings/fracture.js';
import { AIR } from './look.js';
import { drawEdge, followEdge, feather } from './motion/edge.js';
import { solid } from './figure.js';
import { footing, impact, drawDust, drawImpact } from './drawings/impact.js';

const WHITE = [1, 1, 1, 1];
const DUST = [0.8, 0.8, 0.85, 0.28];
export class FX {
  constructor(g) {
    this.g = g;
    this.p = [];
    this.slashes = [];
    this.rings = [];
    this.breaks = [];
    this.impacts = [];
    this.ghosts = [];
    this.debris = [];
    this.flies = [];
    this.air = [];
    this.texts = [];
    this.sky(null);
    this.airA = 1;
  }

  // what falls stops (kind null), or something else than the season's comes down from the top of the picture. sky(null): the season's own again
  sky(w) {
    this.weather = w;
    if (!w || w.kind === null) return;
    this.airA = 0;
    for (const q of this.air) {
      q.out = q.h > 0.4; // not to be seen before it has gone round once
      if (!q.out && this.g.cam) q.y = this.g.cam.y + rnd(80, 420);
    }
  }

  clear() {
    for (const k of ['p', 'slashes', 'rings', 'breaks', 'impacts', 'ghosts', 'debris', 'flies', 'air', 'texts'])
      this[k].length = 0;
    this.sky(null);
    this.airA = 1;
  }

  add(o) {
    if (this.p.length < 900)
      this.p.push({
        t: 0,
        vx: 0,
        vy: 0,
        g: 0,
        drag: 0,
        r: 0,
        vr: 0,
        fl: 5, // rotation for hand-spawned petals, shards and snow; NaN makes black cores
        size: 6,
        c: WHITE,
        e: 1,
        m: M.DISC,
        life: 0.5,
        u: rnd(6),
        ...o,
      });
  }

  spark(x, y, a, n = 8, c = [1, 0.8, 0.45, 1], sp = 700, spread = 0.6) {
    for (let i = 0; i < n; i++) {
      const q = a + rnd(-spread, spread),
        v = sp * rnd(0.25, 1);
      this.add({
        x,
        y,
        vx: Math.cos(q) * v,
        vy: Math.sin(q) * v,
        g: 1300,
        drag: 2.2,
        life: rnd(0.16, 0.42),
        size: rnd(1.4, 3),
        c,
        e: 3.2,
        streak: 1,
        m: M.GLOW,
      });
    }
  }

  burst(x, y, r, c, e = 3, life = 0.16) {
    this.add({ x, y, size: r, c, e, life, grow: 1.4 });
  }

  // A glint is also the timing event heard by the sparring tools.
  // Tracked attacks already own a moving tell. Do not leave a second
  // stationary star behind at the position of the previous frame.
  glint(x, y, c, r = 1, tracked = false) {
    // Keep the same three random samples as the former two rays + core;
    // changing a painted effect must not select the next attack for the boss.
    const tilt = rnd(-0.09, 0.09),
      scale = rnd(0.95, 1.05);
    if (tracked) {
      rnd(6);
      return;
    }
    const red = c[0] - c[1] > 0.53,
      gold = c[1] < 0.84;
    this.add({ x, y, size: r * scale, r: tilt, c, life: 0.2, stamp: red ? 'scarlet' : gold ? 'sparks' : 'clang' });
  }

  ring(x, y, r, c, e = 2, life = 0.35, sq = 1) {
    this.rings.push({ x, y, r, c, e, life, t: 0, sq });
  }

  fracture(x, y, side, heavy = false) {
    this.breaks.push({ x, y, side: side || 1, heavy, t: 0, life: heavy ? 0.44 : 0.51, seed: this.g.t % 37 });
  }

  impact(x, y, reach, direction = 0, span = 0) {
    const q = impact(this.g.level, x, y, reach, direction, span, this.g.t);
    if (q) this.impacts.push(q);
  }

  feather(x, y, kind, face) {
    this.rings.push({ x, y, t: 0, life: kind === 'step' ? 0.27 : 0.2, kind, face });
  }

  // 无厚. Let the two gilded edges separate along the actual dash. Keep
  // the centre clear for the joint, the player and the next tell.
  slip(x, y, [dx, dy]) {
    this.rings.push({ x, y, t: 0, life: 0.34, kind: 'slip', angle: Math.atan2(dy, dx) });
  }

  edges(b) {
    for (const o of this.slashes) if (o.stroke) drawEdge(b, o);
  }

  slash(o) {
    this.slashes.push({ t: 0, life: 0.2, sq: 1, rot: 0, rin: 40, rout: 130, c: [0.3, 0.85, 1, 1], sd: rnd(9), ...o });
  }

  petals(x, y, n, c, sp = 420, e = 0.2) {
    for (let i = 0; i < n; i++) {
      const a = rnd(TAU),
        v = rnd(0.15, 1) * sp;
      this.add({
        x: x + rnd(-14, 14),
        y: y + rnd(-26, 26),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v + 80,
        g: 190,
        drag: 2.4,
        sway: 90,
        life: rnd(0.9, 2.1),
        size: rnd(5, 10),
        c: Array.isArray(c[0]) ? pick(c) : c,
        e,
        m: M.PETAL,
        vr: rnd(-7, 7),
        r: rnd(6),
        fl: rnd(3, 9),
      });
    }
  }

  ink(x, y, n, sp = 300) {
    for (let i = 0; i < n; i++) {
      const a = rnd(TAU),
        v = rnd(sp);
      this.add({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        drag: 5,
        life: rnd(0.35, 0.8),
        size: rnd(8, 26),
        grow: 1.2,
        c: [0.015, 0.012, 0.02, 0.85],
        m: M.INK,
        u: rnd(9),
      });
    }
  }

  dust(x, y, n, dir = 0, c = DUST) {
    // Leave the old particle budget, lifetimes and random draws intact.
    const foot = footing(this.g.level, x, y);
    if (foot) {
      foot.weight = clamp(0.56 + n * 0.066, 0.62, 1.7);
      foot.spread = Math.min(96, n * 4.8);
      if (c !== DUST && !foot.wet) foot.tint = c;
    }
    for (let i = 0; i < n; i++)
      this.add({
        x: x + rnd(-10, 10),
        y: y + rnd(0, 6),
        vx: dir * rnd(40, 240) + rnd(-60, 60),
        vy: rnd(20, 110),
        drag: 4,
        life: rnd(0.3, 0.7),
        size: rnd(9, 24),
        grow: 1.6,
        c,
        foot,
        m: M.INK,
        u: rnd(9),
      });
  }

  // free butterflies: fly off, or home to a moving target
  fly(x, y, o = {}) {
    this.flies.push({
      x,
      y,
      vx: rnd(-160, 160),
      vy: rnd(-60, 220),
      t: 0,
      life: rnd(1.1, 2.4),
      ph: rnd(6),
      sp: rnd(13, 20),
      size: rnd(12, 20),
      c: [0.35, 0.9, 1, 1],
      e: 0.9,
      ...o,
    });
  }

  text(x, y, s, o = {}) {
    this.g.ui && this.g.ui.pop(x, y, s, o);
  }

  shed(verts, o) {
    this.debris.push({
      v: verts,
      t: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 0,
      vr: 0,
      wait: 0,
      slide: [0, 0],
      life: 1.5,
      g: 1900,
      ...o,
    });
  }

  ghost(verts, c, life = 0.26) {
    this.ghosts.push({ v: verts, c, life, t: 0 });
  }

  ambient(dt, env, cam, hw, hh) {
    // weather of the current season, kept at a steady count round the camera
    const drift = this.g.dream.look.air,
      s = env.season,
      A = this.air,
      want = drift.count,
      w = this.weather;
    this.airA = damp(this.airA, w && w.kind === null ? 0 : 1, w && w.kind === null ? 4 : 1.6, dt);
    while (A.length < want)
      A.push({
        x: cam.x + rnd(-hw, hw) * 1.2,
        y: cam.y + rnd(-hh, hh) * 1.1,
        z: rnd(0.75, 1.7),
        a: rnd(9),
        k: 0,
        s: rnd(0.6, 1.3),
        h: rnd(),
      });
    for (const q of A) {
      q.a += dt;
      const kind = w && w.kind !== null ? w.kind : drift.kind(s, q.h);
      let vx = -60,
        vy = -60;
      if (kind === AIR.petals) {
        vx = -70 - 50 * q.s;
        vy = -62 * q.s;
      } else if (kind === AIR.fireflies) {
        vx = wob(q.a * 0.8, q.h * 60) * 60;
        vy = wob(q.a * 0.7, q.h * 90 + 4) * 46;
      } else if (kind === AIR.leaves) {
        vx = -130 * q.s;
        vy = -95 * q.s;
      } else if (kind === AIR.snow) {
        vx = -46 - 30 * q.s;
        vy = -85 * q.s;
      } else if (kind === AIR.flakes) {
        vx = -8;
        vy = -58 - 34 * q.s;
      } else if (kind === AIR.wind) {
        vx = -620 * q.s * (this.g.wind === undefined ? 1 : this.g.wind);
        vy = 12;
      } else if (kind === AIR.dust) {
        vx = 9;
        vy = -7;
      } else {
        vx = 20;
        vy = -26 * q.s;
      }
      q.kind = kind;
      q.x += (vx + Math.sin(q.a * 1.7 + q.h * 20) * 36 - cam.vx * (q.z - 1)) * dt;
      q.y += (vy + Math.cos(q.a * 2.1 + q.h * 9) * 18) * dt;
      const W = hw * 1.25,
        H = hh * 1.15;
      if (q.x < cam.x - W) q.x += W * 2;
      if (q.x > cam.x + W) q.x -= W * 2;
      if (q.y < cam.y - H) {
        q.y += H * 2;
        q.out = false;
      }
      if (q.y > cam.y + H) q.y -= H * 2;
    }
  }

  drawAmbient(b, env) {
    const bloom = this.g.dream.look.lights[0].bloom;
    const have = this.airA; // they dwindle rather than fade
    if (have < 0.01) return;
    // The falling petals are scenery. Don't alter the RNG stream, a
    // flying flower blade, or any enemy's real warning. Open space
    // only where a small opponent has actually lifted a weapon.
    const g = this.g;
    const offsets = [];
    if (g.dream.id === 'four' && !g.seq && g.player.ctl && !g.bossFoe && !g.talk.on) {
      for (const [e, tell] of g.combat.tells) {
        if (e.gone || e.hidden || !e.rig?.j?.tip) continue;
        const [x, y] = e.rig.j.tip;
        offsets.push([e.x, e.cy, 132, x, y, 112, tell.preparing ? 0.65 : 1]);
      }
    }
    for (const q of this.air) {
      if (q.out) continue;
      const k = q.kind,
        t = q.a;
      if (k === null) continue;
      let intensity = 1;
      if (offsets.length && (k === AIR.petals || k === AIR.snow || k === AIR.fireflies || k === AIR.leaves)) {
        for (const [cx, cy, rc, x, y, rt, a] of offsets) {
          const d2 = Math.min(
            ((q.x - cx) ** 2 + (q.y - cy) ** 2) / (rc * rc),
            ((q.x - x) ** 2 + (q.y - y) ** 2) / (rt * rt),
          );
          if (d2 >= 1) continue;
          intensity = Math.min(intensity, 1 - 0.95 * a * (1 - d2 * d2));
        }
      }
      const z = q.z * have * intensity;
      if (k === AIR.petals)
        b.quad(
          q.x,
          q.y,
          9 * z,
          9 * z,
          t * 1.4 + q.h * 6,
          mix(bloom, WHITE, 0.25 + q.h * 0.4),
          M.PETAL,
          0.12,
          t * 3 * q.s,
        );
      else if (k === AIR.fireflies) {
        const f = Math.max(0, Math.sin(t * 1.9 + q.h * 30)) ** 2;
        b.glow(q.x, q.y, 15 * z, [0.75, 1, 0.35, 1], 0.95 * f);
        b.glow(q.x, q.y, 3.6 * z, [1, 1, 0.8, 1], 4 * f);
      } else if (k === AIR.leaves)
        b.quad(
          q.x,
          q.y,
          13 * z,
          11 * z,
          t * 1.8 + q.h * 6,
          mix([0.9, 0.12, 0.02, 1], [1, 0.55, 0.06, 1], q.h),
          M.PETAL,
          0.12,
          t * 3.4 * q.s,
        );
      else if (k === AIR.snow) b.glow(q.x, q.y, 3.4 * z * q.s + 1.4 * have * intensity, [0.85, 0.92, 1, 1], 0.85);
      else if (k === AIR.flakes) b.glow(q.x, q.y, 5.2 * z * q.s + 1.6 * have, [0.95, 0.97, 1, 1], 1);
      else if (k === AIR.wind) b.quad(q.x, q.y, 90 * z, 1.5 * z, 0, [0.9, 0.95, 1, 0.16], M.GLOW, 0.3);
      else if (k === AIR.dust) b.glow(q.x, q.y, 3.2 * z, [1, 0.8, 0.5, 1], 0.4 + 0.3 * Math.sin(t * 2 + q.h * 9));
      else if (q.h > 0.55)
        b.quad(q.x, q.y, 10 * z, 9 * z, t * 1.3 + q.h * 6, [0.75, 0.03, 0.03, 1], M.PETAL, 0.05, t * 3 * q.s);
      else b.quad(q.x, q.y, 6 * z, 6 * z, t, [0.03, 0.03, 0.03, 0.7], M.INK, 0, q.h * 9);
    }
  }

  update(dt, real) {
    const upd = (arr, f) => {
      let n = 0;
      for (const o of arr) {
        o.t += o.rt ? real : dt;
        if (o.t < o.life && f(o) !== false) arr[n++] = o;
      }
      arr.length = n;
    };
    upd(this.p, (o) => {
      const d = Math.exp(-o.drag * dt);
      o.vx *= d;
      o.vy = o.vy * d - o.g * dt;
      if (o.sway) o.vx += Math.sin(o.t * 5 + o.u * 9) * o.sway * dt * 3;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.r += o.vr * dt;
      if (o.floor !== undefined && o.y < o.floor) {
        o.y = o.floor;
        o.vy *= -0.3;
        o.vx *= 0.7;
      }
    });
    upd(this.slashes, followEdge);
    upd(this.rings, () => {});
    upd(this.breaks, () => {});
    upd(this.impacts, () => {});
    upd(this.ghosts, () => {});
    upd(this.debris, (o) => {
      if (o.t < o.wait) return;
      const k = o.t - o.wait;
      if (k < o.hold) {
        o.x += o.slide[0] * dt;
        o.y += o.slide[1] * dt;
        return;
      }
      o.vy -= o.g * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.r += o.vr * dt;
      const fl = this.g.level.floorAt(o.ox + o.x, o.oy + 60);
      if (fl !== null && o.oy + o.y < fl + o.half && o.vy < 0) {
        o.y = fl + o.half - o.oy;
        o.vy *= -0.22;
        o.vx *= 0.75;
        o.vr *= 0.5;
      }
      if (!o.shedding && o.t > o.life * 0.45) {
        o.shedding = 1;
      }
      if (o.shedding && this.flies.length < 90 && chance(dt * 26 * Math.min(1, 14 / this.debris.length)))
        this.fly(o.ox + o.x + rnd(-16, 16), o.oy + o.y + rnd(-16, 16), {
          c: o.fc || [1, 0.4, 0.15, 1],
          e: 0.4,
          size: rnd(8, 14),
          vy: rnd(60, 200),
          life: rnd(0.8, 1.6),
        });
    });
    upd(this.flies, (o) => {
      if (o.to) {
        const [tx, ty] = o.to(),
          dx = tx - o.x,
          dy = ty - o.y,
          d = hyp(dx, dy) || 1,
          k = clamp(o.t * 2.2) * 2600;
        o.vx += (dx / d) * k * dt - o.vx * 5 * dt;
        o.vy += (dy / d) * k * dt - o.vy * 5 * dt;
        if (d < 26 && o.t > 0.12) {
          o.done && o.done();
          return false;
        }
      } else {
        o.vx += (wob(o.t * 3, o.ph) * 900 - o.vx * 2.2) * dt;
        o.vy += (wob(o.t * 2.6, o.ph + 9) * 700 + 90 - o.vy * 2) * dt;
      }
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.ph += o.sp * dt;
    });
  }

  drawGhosts(b) {
    // the air she has just left: always behind her
    for (const o of this.ghosts) {
      const k = 1 - o.t / o.life;
      b.put(o.v, 0, 0, 0, 0, 0, (d, i) => {
        d[i + 6] = o.c[0] * k * 0.6;
        d[i + 7] = o.c[1] * k * 0.6;
        d[i + 8] = o.c[2] * k * 0.6;
        d[i + 9] = 0.42 * k;
        d[i + 10] = solid(d[i + 10]);
        d[i + 11] = 0.15;
      });
    }
  }

  draw(b) {
    for (const o of this.debris) {
      const k = clamp((o.life - o.t) / (o.life * 0.4));
      b.put(
        o.v,
        o.x,
        o.y,
        o.r,
        o.ox,
        o.oy,
        k < 1
          ? (d, i) => {
              d[i + 9] *= k;
            }
          : null,
      );
    }
    for (const q of this.impacts) drawImpact(b, q);
    for (const q of this.breaks) drawFracture(b, q);
    for (const o of this.p) {
      if (o.foot) {
        drawDust(b, o, o.foot);
        continue;
      }
      const k = o.t / o.life,
        a = 1 - k,
        s = o.size * (o.grow ? 1 + o.grow * (1 - (1 - k) ** 3) : 1);
      if (o.paint) o.paint(b, o.x, o.y, s, a, o.c);
      else if (o.streak) {
        const l = hyp(o.vx, o.vy);
        b.quad(o.x, o.y, Math.max(3, l * 0.032), o.size * a, Math.atan2(o.vy, o.vx), o.c, M.GLOW, o.e);
      } else if (o.stamp) {
        const pulse = Math.sin(PI * clamp(k * 0.87 + 0.13));
        const r = o.size * (0.65 + 0.47 * pulse);
        mark(
          b,
          o.stamp,
          o.x,
          o.y,
          98 * r,
          (o.stamp === 'scarlet' ? 32 : 38) * r,
          o.r || 0.07,
          clamp(a * 2.2),
          0.18 + 0.31 * pulse,
          null,
          o.stamp === 'sparks' ? 0.07 : 0.5,
          o.stamp === 'clang' ? 0.32 : o.stamp === 'sparks' ? 0.16 : 0.5,
        );
      } else if (o.m === M.DISC) b.glow(o.x, o.y, s, o.c, o.e * a * a);
      else if (o.m === M.PETAL)
        b.quad(o.x, o.y, s, s, o.r, [o.c[0], o.c[1], o.c[2], clamp(a * 3)], M.PETAL, o.e, o.t * o.fl);
      else b.quad(o.x, o.y, s * 2, s * 2, o.r, [o.c[0], o.c[1], o.c[2], o.c[3] * a], o.m, o.e, o.u);
    }
    for (const o of this.rings) {
      if (o.kind === 'slip') {
        const u = clamp(o.t / o.life),
          out = 1 - (1 - u) ** 3;
        const dx = Math.cos(o.angle),
          dy = Math.sin(o.angle);
        for (const side of [-1, 1]) {
          const d = side * (9 + out * 47),
            lead = 58 * out - (side === 1 ? 34 : 61);
          const x = o.x + lead * dx - d * dy,
            y = o.y + lead * dy + d * dx;
          const angle = o.angle + side * (0.14 + 0.15 * out);
          mark(b, 'ore', x, y, (side === 1 ? 195 : 158) * (0.46 + out), 23 - 12 * u, angle, 1 - u, 0.38);
          mark(b, 'sparks', x, y, 118, side * 45, angle, (1 - u) ** 2, 0.22);
        }
        continue;
      }
      if (o.kind) {
        feather(b, o);
        continue;
      }
      const k = o.t / o.life,
        r = o.r * (1 - (1 - k) ** 3) + 6;
      b.quad(o.x, o.y, r * 2, r * 2 * o.sq, 0, [o.c[0], o.c[1], o.c[2], 1 - k], M.RING, o.e, k);
    }
    for (const o of this.slashes) if (!o.stroke) sweep(b, o);
    for (const o of this.flies) {
      const k = Math.min(1, (o.life - o.t) * 3, o.t * 12 + 0.3);
      this.butterfly(b, o.x, o.y, o.size * k, o.ph, clamp(o.vx * 0.0016, -0.6, 0.6), o.c, o.e);
    }
  }

  butterfly(b, x, y, s, ph, rot, c, e) {
    b.quad(x, y, s * 2, s * 2, -rot, c, M.FLY, e, Math.sin(ph) * 1.25);
    b.glow(x, y, s * 1.7, c, 0.22 * e);
  }
}
