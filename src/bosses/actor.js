// 伶人, the singer with the long sleeves.
import { clamp, lerp, damp, hyp, PI, E, rnd, sign, chance, pick, segDist } from '../util.js';
import { Figure, ribbon } from '../figure.js';
import { M, STRIDE } from '../batch.js';
import { Foe } from '../foes/foe.js';
import { Boss, WARN } from '../boss.js';
import { Moth } from '../hazards.js';

const VER = [1, 0.12, 0.05, 1],
  PALE = [1, 0.93, 0.78, 1],
  BLUSH = [1, 0.86, 0.84, 1];
// the sleeves: k world units to a pixel of the painted silk; the last stretch of every sleeve is the fluttering end
const SK = 0.4,
  TIP = 1928 - 940;
function silk(b, pts, o = {}) {
  // pts: [x, y, w]
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = len[len.length - 1],
    tl = Math.min(TIP * SK, L * 0.7);
  let j = len.findIndex((v) => v >= L - tl);
  j = clamp(j, 1, pts.length - 2);
  const up = o.up || (pts[pts.length - 1][0] >= pts[0][0] ? 1 : -1);
  const tn = o.tint || [0.86, 0.84, 0.88, 1];
  ribbon(b, 'boss', 'sleeve', pts.slice(0, j + 1), { k: SK * (o.w || 1), kx: SK, up, fade: o.fade, tint: tn, e: o.e });
  ribbon(b, 'boss', 'sleevetip', pts.slice(j), {
    k: SK * (o.w || 1),
    kx: (L - len[j]) / TIP,
    u0: 940,
    up,
    tint: tn,
    e: o.e,
  });
}

const N = {
  hp: 5000,
  need: 17,
  turn: [0.66, 0.33],
  slow: [1, 0.92, 0.86],
  rest: [0.7, 0.55, 0.5],
  moves: [
    ['stab', 'spear', 'bloom', 'whirl', 'leap', 'sweep'],
    ['stab', 'spear', 'bloom', 'whirl', 'leap', 'faces', 'rain'],
    ['spear', 'bloom', 'whirl', 'leap', 'faces', 'storm', 'stab'],
  ],
  far: [480, ['spear', 'whirl']],
  low: ['sweep', 'spear'],
  stab: { n: [2, 3, 3], wind: { first: 0.68, then: 0.44 }, d: 14, reach: 980 },
  sweep: { wind: 0.7, d: 16, reach: 1300 },
  whirl: { wind: 0.6, time: 1.7, d: 11, r: 215, v: 390 },
  // three thrusts; hold: before the flash
  spear: { hold: { first: 0.36, then: 0.08, last: 0.3 }, d: { then: 11, last: 17 }, v: { then: 1150, last: 1700 } },
  bloom: { n: [5, 7, 9], wind: 0.52, d: 10, v: 560 },
  leap: { up: 0.38, wind: 0.46, d: 19, wave: 13 }, // wind: how long the mark lies on the boards
  // every: not again before this many other moves; give: what it takes out of him to be found
  faces: { wind: 2.0, d: 15, reach: 560, every: 4, give: 6 },
  rain: { n: [5, 5, 7], wind: 0.68, step: 0.21, d: 14 },
  storm: { slow: 0.92 }, // rain, then sweep, then whirl; the rain comes a little faster
  cut: 3, // her sheath through a sleeve in flight
};

export class Actor extends Boss {
  constructor(g, o) {
    super(g, { name: '伶人', hp: N.hp, w: 40, h: 226, need: N.need, ...o });
    this.turns = N.turn;
    this.rig = new Figure('boss', 'actor', { scale: 1.1, hip: 100, first: 'veil' });
    this.lash = [];
    this.f = -1;
    this.stage = [o.lock[0], o.lock[1]];
    this.mid = (o.lock[0] + o.lock[1]) / 2;
    this.st = 'intro';
    this.fr = 'veil';
    this.last = '';
    this.decoys = [];
    this.season = 3;
    this.age = 0;
    this.rig.update(0.001, this.x, this.y, -1, 'veil');
    this.run(this.enter());
  }

  *enter() {
    const g = this.g;
    g.player.ctl = false;
    g.cam.look = [this.mid, 0.6];
    yield 0.8;
    if (!g.tries) {
      this.to_('stand', null, 9);
      yield 0.3;
      yield* this.talk(this.script.in);
    }
    g.sfx('gong');
    this.season = 0;
    g.ui.chapter('伶人', '一生一折戏', 2600);
    this.rig.play('t', this.twirl(0.09, 7));
    g.sfx('spin');
    g.fx.petals(
      this.x,
      this.y + 160,
      40,
      [
        [1, 0.5, 0.6, 1],
        [1, 0.8, 0.85, 1],
      ],
      620,
      0.3,
    );
    yield 0.64;
    this.rig.play('s', [
      [0.2, 'strike', { sx: 1.2, x: 20 }, { x: 0 }],
      [1.2, 'strike', { x: 0 }, { x: -6 }],
    ]);
    g.sfx('silk');
    yield 1.1;
    this.to_('stand');
    yield 0.4;
    g.cam.look = null;
    g.player.ctl = true;
    this.st = 'fight';
    this.next(0.5);
  }

  twirl(d, n) {
    return Array.from({ length: n }, (_, i) => [
      d,
      'spin',
      { sx: i & 1 ? -1.04 : 1.04 },
      { sx: i & 1 ? -0.35 : 0.35 },
      E.lin,
    ]);
  }

  next(w = 0.6) {
    this.halt();
    this.st = 'fight';
    this.run(this.think(w));
  }

  *think(w) {
    const g = this.g,
      slow = this.by(N.slow);
    this.to_('stand');
    const want = rnd(270, 420);
    this.tick = (dt) => {
      const p = g.player,
        dx = p.x - this.x,
        d = Math.abs(dx);
      this.f = sign(dx || 1);
      let v = 0;
      if (d > want + 60) v = this.f;
      else if (d < want - 90) v = -this.f;
      this.vx = damp(this.vx, v * 260, 5, dt);
    };
    yield w * slow;
    this.tick = null;
    this.vx = 0;
    if (g.player.dead) {
      this.next(1);
      return;
    }
    const d = Math.abs(g.player.x - this.x),
      air = g.player.y > 150;
    let set = this.by(N.moves).filter((s) => s !== this.last && s !== this.last2);
    if (d > N.far[0]) set = set.filter((s) => !N.far[1].includes(s));
    if (air) set = set.filter((s) => !N.low.includes(s));
    if (this.sinceFaces < N.faces.every) set = set.filter((s) => s !== 'faces');
    this.sinceFaces = (this.sinceFaces || 0) + 1;
    const m = this.force || pick(set) || 'stab';
    this.force = null;
    this.last2 = this.last;
    this.last = m;
    if (m === 'faces') this.sinceFaces = 0;
    this.met = 0;
    yield* this[m](slow);
    this.next(this.by(N.rest));
  }

  // a sleeve in flight. Straight where it is fast, rippling where it is not
  lashTo(a, L, o) {
    const q = { a, L, k: 0, taut: 0, w: 1, at: () => this.rig.j.tip, ...o };
    this.lash.push(q);
    return q;
  }

  shape(q) {
    const h = q.at(),
      n = 26,
      c = Math.cos(q.a),
      s = Math.sin(q.a),
      l = q.L * clamp(q.k),
      P = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        wv = Math.sin(u * 9 - this.t * 24) * (1 - q.taut) * 40 * u + Math.sin(this.t * 30 + u * 5) * 3 * u;
      P.push([
        h[0] + c * l * u - s * wv,
        h[1] + s * l * u + c * wv,
        lerp(0.62, 1, Math.min(1, u * 3)) * lerp(1, 0.8, q.taut),
      ]);
    }
    q.pts = P;
    return P;
  }

  touch(q, r, dmg, red) {
    if (q.done) return;
    this.shape(q);
    const p = this.g.player;
    let d = 1e9;
    const e = q.pts.length - 2;
    for (let i = 0; i < e; i += 2) {
      const a = q.pts[i],
        b = q.pts[i + 2];
      d = Math.min(d, segDist(p.x, p.cy, a[0], a[1], b[0], b[1]), segDist(p.x, p.cy - 40, a[0], a[1], b[0], b[1]));
    }
    if (q.from) d = Math.min(d, segDist(p.x, p.cy, q.from[0], q.from[1], q.pts[0][0], q.pts[0][1]));
    if (d < r && p.hurt(dmg, sign(p.x - this.x), this, red)) q.done = 1;
  }

  // 穿袖: a straight thrust of silk
  *stab(sl) {
    const g = this.g,
      p = g.player,
      n = this.by(N.stab.n);
    for (let i = 0; i < n; i++) {
      this.f = sign(p.x - this.x || 1);
      this.rig.play('w', [
        [0.16, 'wind', { x: 6 }, { x: -14, k: -0.05 }],
        [1, 'wind', { x: -14, k: -0.05 }, { x: -30, k: -0.1 }],
      ]);
      const A = (this.aimAt = { t: 0, T: (i ? N.stab.wind.then : N.stab.wind.first) * sl });
      this.tick = (dt) => {
        A.t += dt;
        if (A.t < A.T - 0.17) {
          this.f = sign(p.x - this.x || 1);
          const sx = this.x + this.f * 20,
            sy = this.y + 148;
          A.a = clamp(Math.atan2(p.cy - 6 - sy, Math.max(30, (p.x + p.vx * 0.05 - sx) * this.f)), -0.95, 1.15);
          A.o = [sx, sy];
        }
      };
      yield* this.lead(A.T, false);
      this.aimAt = null;
      const f = this.f,
        a = f > 0 ? A.a : PI - A.a;
      this.rig.play('s', [
        [0.12, 'strike', { sx: 1.24, sy: 0.92, x: 40, r: A.a * 0.55 }, { x: 16, r: A.a * 0.5 }],
        [1, 'strike', { x: 16, r: A.a * 0.5 }, { x: 8, r: A.a * 0.4 }],
      ]);
      g.sfx('silk');
      this.vx = f * 520;
      let t = 0;
      const q = this.lashTo(a, N.stab.reach, {
        from: A.o,
        at: () => {
          const j = this.rig.j.tip;
          return [j[0] - Math.cos(a) * 46, j[1] - Math.sin(a) * 46];
        },
      });
      this.tick = (dt) => {
        t += dt;
        this.vx = damp(this.vx, 0, 10, dt);
        q.k = E.out(clamp(t / 0.12));
        q.taut = clamp(t / 0.07);
        if (t < 0.17) this.touch(q, 44, N.stab.d, false);
      };
      yield 0.36;
      const k0 = q.k;
      t = 0;
      this.tick = (dt) => {
        t += dt;
        q.k = k0 * (1 - E.io(clamp(t / 0.2)));
        q.taut = 1 - clamp(t / 0.1);
      };
      yield 0.2;
      this.lash = [];
      this.tick = null;
    }
    yield 0.2;
  }

  // 地袖: both sleeves along the boards. Be off the ground
  *sweep(sl) {
    const g = this.g;
    this.f = sign(g.player.x - this.x || 1);
    this.rig.play('w', [[0.8, 'wind', { sy: 1 }, { sy: 0.82, sx: 1.06, x: -16 }]]);
    const F = (this.floor = { t: 0, T: N.sweep.wind * sl });
    this.tick = (dt) => {
      F.t += dt;
    };
    yield* this.lead(F.T, true);
    this.floor = null;
    this.rig.play('s', [
      [0.12, 'slam', { sy: 0.8, sx: 1.14, x: 26 }, {}],
      [1.2, 'slam', {}, {}],
    ]);
    g.sfx('silk');
    g.shake(9);
    const q = this.lashTo(this.f > 0 ? 0 : PI, N.sweep.reach, {
        w: 1.15,
        at: () => [this.x + this.f * 120, this.y + 24],
      }),
      q2 = this.lashTo(this.f > 0 ? PI : 0, N.sweep.reach, { w: 1.15, at: () => [this.x - this.f * 10, this.y + 24] });
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      for (const e of [q, q2]) {
        e.k = E.out(clamp(t / 0.18));
        e.taut = clamp(t / 0.1) * 0.85;
        if (t < 0.28) this.touch(e, 30, N.sweep.d, true);
      }
      if (chance(dt * 70)) g.fx.dust(this.x + rnd(-700, 700), this.y, 1, 0);
    };
    yield 0.44;
    t = 0;
    this.tick = (dt) => {
      t += dt;
      q.k = q2.k = 1 - E.io(clamp(t / 0.24));
      q.taut = q2.taut = 0.6 - t * 2;
    };
    yield 0.24;
    this.lash = [];
    this.tick = null;
    yield 0.3;
  }

  // 大回旋: she turns inside a wheel of silk and walks it over you
  *whirl(sl) {
    const g = this.g,
      p = g.player;
    this.f = sign(p.x - this.x || 1);
    this.rig.play('w', [
      [0.2, 'wind', {}, { x: -10, r: 0.05 }],
      [0.6, 'wind', { x: -10, r: 0.05 }, { x: -26, r: 0.1, sy: 0.94 }],
    ]);
    yield* this.lead(N.whirl.wind * sl, true, 0.17);
    g.sfx('spin');
    this.rig.play('t', this.twirl(0.085, 40));
    const W = (this.wheel = { t: 0, r: 0 });
    let hit = 0;
    this.vx = this.f * 200;
    this.tick = (dt) => {
      W.t += dt;
      W.r = damp(W.r, N.whirl.r, 9, dt);
      hit -= dt;
      this.vx = damp(this.vx, sign(p.x - this.x || 1) * N.whirl.v, 2.6, dt);
      if (hit <= 0 && Math.abs(p.x - this.x) < W.r * 0.95 && Math.abs(p.cy - this.y - 104) < 104) {
        if (p.hurt(N.whirl.d, sign(p.x - this.x), this, true)) hit = 0.4;
      }
      if (chance(dt * 26)) g.fx.petals(this.x + rnd(-150, 150), this.y + rnd(60, 160), 1, BLUSH, 260, 0.4);
    };
    yield N.whirl.time;
    this.wheel = null;
    this.tick = null;
    this.vx = 0;
    this.rig.play('e', [[0.6, 'kneel', { sy: 0.92 }, {}]]);
    yield 0.62;
  }

  // 枪花: the spear comes out from under the sleeve. Three thrusts, all of them can be turned
  *spear(sl) {
    const g = this.g,
      p = g.player;
    for (let i = 0; i < 3; i++) {
      this.f = sign(p.x - this.x || 1);
      const f = this.f,
        last = i === 2;
      this.rig.play('w', [
        [0.14, 'draw', { x: 0 }, { x: -20, k: -0.04 }],
        [0.6, 'draw', { x: -20, k: -0.04 }, { x: -36, k: -0.08 }],
      ]);
      yield (i === 0 ? N.spear.hold.first : last ? N.spear.hold.last : N.spear.hold.then) * sl;
      {
        const t = this.rig.j.head;
        g.sfx('glint');
        g.fx.glint(t[0] + f * 60, t[1] - 70, PALE, 1.2);
      }
      yield 0.33;
      this.rig.play('s', [
        [0.1, 'thrust', { sx: 1.3, sy: 0.9, x: 60 }, { x: 30 }],
        [0.6, 'thrust', { x: 30 }, { x: 14 }],
      ]);
      g.sfx('swing', 3);
      this.vx = f * (last ? N.spear.v.last : N.spear.v.then);
      g.fx.dust(this.x, this.y, 5, -f);
      if (last) this.arc(30, 120, 120, 330, { a0: 0.7, a1: -0.7, sq: 0.35 });
      let t = 0,
        done = 0;
      this.tick = (dt) => {
        t += dt;
        this.vx = damp(this.vx, 0, last ? 7 : 10, dt);
        if (
          t < 0.14 &&
          !done &&
          this.strike([this.x + f * 130, this.y + 112, 130, 26], last ? N.spear.d.last : N.spear.d.then, false)
        )
          done = 1;
      };
      yield last ? 0.6 : 0.24;
      this.tick = null;
    }
    this.vx = 0;
    yield 0.2;
  }

  // 飞花: petals off the sleeve. Cut them and they go home
  *bloom(sl) {
    const g = this.g,
      p = g.player,
      n = this.by(N.bloom.n);
    this.f = sign(p.x - this.x || 1);
    this.rig.play('t', this.twirl(0.09, 6));
    g.sfx('spin');
    g.fx.petals(this.x, this.y + 130, 26, BLUSH, 360, 0.3);
    yield N.bloom.wind * sl;
    this.f = sign(p.x - this.x || 1);
    this.rig.play('s', [
      [0.14, 'strike', { sx: 1.2, x: 24, r: 0.12 }, { x: 8 }],
      [0.9, 'strike', { x: 8 }, {}],
    ]);
    g.sfx('silk');
    const j = this.rig.j.tip,
      a0 = this.f > 0 ? 0.25 : PI - 0.25;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i - (n - 1) / 2) * 0.34;
      g.haz.push(new Moth(j[0], j[1], a, N.bloom.v, N.bloom.d, this, { petal: 1, wait: i * 0.05, turn: 2.3 }));
    }
    yield 0.85;
  }

  // 翻身: up out of frame, down where you stood
  *leap(sl) {
    const g = this.g,
      p = g.player;
    this.rig.play('w', [[0.4, 'kneel', { sy: 0.95 }, { sy: 0.8, sx: 1.08 }]]);
    this.flashTip(true);
    yield N.leap.up * sl;
    g.sfx('flap');
    this.ground = false;
    this.vy = 1850;
    this.rig.play('l', [
      [0.14, 'leap', { sy: 1.3, sx: 0.8 }, {}],
      [3, 'leap', {}, {}],
    ]);
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      if (t > 0.42) this.vy = Math.max(this.vy, 0);
      this.x = damp(this.x, p.x, 5, dt);
    };
    yield 0.5;
    const x = clamp(p.x + p.vx * 0.15, this.stage[0] + 90, this.stage[1] - 90);
    this.drop = { x, t: 0, T: N.leap.wind * sl };
    this.tick = (dt) => {
      this.vy = 0;
      this.y = Math.max(this.y, 600);
      this.drop.t += dt;
      this.x = damp(this.x, x, 14, dt);
    };
    yield this.drop.T;
    this.tick = null;
    this.x = x;
    this.vy = -3100;
    this.rig.play('d', [[2, 'leap', { r: 0, sy: 1.25, sx: 0.84 }, { sy: 1.25, sx: 0.84 }]]);
    this.landing = 1;
    yield 0.27;
    this.drop = null;
    yield 0.8;
  }

  onLand() {
    if (!this.landing) return;
    this.landing = 0;
    const g = this.g;
    this.rig.play('s', [
      [0.1, 'slam', { sy: 0.66, sx: 1.24 }, {}],
      [1.2, 'slam', {}, {}],
    ]);
    g.shake(20, 0, -16);
    g.sfx('slam');
    g.fx.ring(this.x, this.y + 8, 320, [1, 0.55, 0.3, 1], 2, 0.45, 0.25);
    g.fx.petals(this.x, this.y + 40, 26, BLUSH, 760, 0.4);
    g.fx.dust(this.x, this.y, 20, 0);
    this.strike([this.x, this.y + 60, 110, 100], N.leap.d, true);
    g.wave(this.x + 60, this.y, 1, N.leap.wave);
    g.wave(this.x - 60, this.y, -1, N.leap.wave);
  }

  // 变脸: three on the boards, one in the water
  *faces(sl) {
    const g = this.g;
    if (!this.toldFaces) {
      this.toldFaces = 1;
      g.hintNow = { k: [['看水里', '']], big: '台上三个人，水里只有一个' };
      g.after(5.2, () => (g.hintNow = null));
    }
    this.to_('veil', null, 20);
    g.sfx('faces');
    yield 0.3;
    g.fx.petals(this.x, this.cy, 44, [BLUSH, [0.9, 0.05, 0.08, 1]], 760, 0.3);
    this.hidden = true;
    this.vanish = 1;
    yield 0.45;
    const xs = [this.mid - 440, this.mid, this.mid + 440].sort(() => rnd() - 0.5);
    this.x = xs[0];
    this.f = sign(g.player.x - this.x || 1);
    this.vanish = 0;
    this.hidden = false;
    this.rig.fresh = true;
    this.decoys = xs.slice(1).map((x) => {
      const d = new Decoy(g, { x, y: 0, src: this });
      g.foes.push(d);
      g.fx.petals(x, 100, 16, BLUSH, 420, 0.3);
      return d;
    });
    g.fx.petals(this.x, 100, 16, BLUSH, 420, 0.3);
    this.faced = true;
    this.to_('veil', { x: -4 }, 20);
    this.fan = { t: 0, T: N.faces.wind * sl };
    this.tick = (dt) => {
      this.fan.t += dt;
      if (this.fan.t > this.fan.T - 0.4 && this.fr !== 'wind') {
        this.to_('wind', { x: -16 }, 18);
        g.sfx('glint');
      }
    };
    yield this.fan.T;
    this.fan = null;
    this.rig.play('s', [
      [0.5, 'spin', { sx: 1.14 }, {}],
      [0.4, 'spin', {}, {}],
    ]);
    g.sfx('silk');
    g.shake(12);
    const src = [this, ...this.decoys.filter((d) => !d.gone)];
    this.fanHit = { t: 0, src: src.map((s) => s.x) };
    let done = 0;
    this.tick = (dt) => {
      const q = this.fanHit;
      q.t += dt;
      if (!done && q.t < 0.18)
        for (const x of q.src)
          for (const a of FAN) {
            const p = g.player;
            if (
              !done &&
              segDist(p.x, p.cy, x, 110, x + Math.cos(a) * N.faces.reach, 110 + Math.sin(a) * N.faces.reach) < 36
            ) {
              if (p.hurt(N.faces.d, sign(p.x - x), this, true)) done = 1;
            }
          }
    };
    yield 0.55;
    this.fanHit = null;
    this.unface();
    this.tick = null;
    yield 0.25;
  }

  unface() {
    this.faced = false;
    for (const d of this.decoys)
      if (!d.gone) {
        d.gone = true;
        this.g.fx.petals(d.x, 110, 24, BLUSH, 480, 0.3);
      }
    this.decoys = [];
    this.fan = null;
    this.fanHit = null;
  }

  // 落袖: she hangs in the air and the curtains come down, in order
  *rain(sl) {
    const g = this.g,
      p = g.player,
      n = this.by(N.rain.n);
    this.rig.play('l', [
      [0.3, 'leap', { sy: 0.9 }, {}],
      [9, 'leap', {}, {}],
    ]);
    this.flashTip(true);
    this.ground = false;
    this.vy = 0;
    this.float = 1;
    const R = (this.rains = []),
      dir = chance(0.5) ? 1 : -1,
      x0 = this.mid - dir * 640,
      w = 1280 / n;
    this.tick = (dt) => {
      this.y = damp(this.y, 130 + Math.sin(this.t * 2.4) * 14, 3, dt);
      this.vy = 0;
      for (const q of R) {
        q.t += dt;
        if (q.t > 0 && !q.said) {
          q.said = 1;
          g.sfx('silk');
          g.shake(6);
          g.fx.dust(q.x, 0, 6, 0);
        }
        if (q.t > 0 && q.t < 0.15 && !q.done && Math.abs(p.x - q.x) < 54) {
          if (p.hurt(N.rain.d, sign(p.x - q.x), this, true)) q.done = 1;
        }
      }
    };
    yield 0.35;
    for (let i = 0; i < n; i++) {
      R.push({
        x: clamp(chance(0.35) ? p.x : x0 + dir * w * (i + 0.5), this.stage[0] + 60, this.stage[1] - 60),
        t: -N.rain.wind * sl,
      });
      yield N.rain.step * sl;
    }
    yield 1.0;
    this.rains = null;
    this.tick = null;
    this.float = 0;
    this.rig.stop();
    this.to_('stand');
    yield 0.3;
  }

  *storm(sl) {
    yield* this.rain(sl * N.storm.slow);
    yield* this.sweep(sl);
    yield* this.whirl(sl);
    this.to_('kneel');
    yield 0.7;
  }

  onBreak() {
    this.lash = [];
    this.unface();
    this.aimAt = this.floor = this.drop = this.rains = this.wheel = null;
    this.hidden = false;
    this.vanish = 0;
    this.float = 0;
    this.ground = this.y <= 2;
    this.rig.stop();
  }

  onCut(n, lines, ins, gold, seams) {
    const g = this.g;
    if (this.lash.length && this.st !== 'stun') {
      for (const [x, y] of this.lash[0].pts || []) if (chance(0.7)) g.fx.petals(x, y, 1, BLUSH, 200, 0.2);
      this.poise += N.cut;
    }
    if (this.faced) this.poise += N.faces.give;
    return super.onCut(n, lines, ins, gold, seams);
  }

  finish() {
    if (this.over) return;
    const g = this.g;
    this.over = true;
    this.halt();
    this.onBreak();
    this.st = 'bow';
    this.hp = 0;
    g.haz = [];
    g.slow = 1.6;
    g.stop(0.25);
    g.shake(20);
    g.sfx('gong');
    g.arena = null;
    this.vx = 0;
    this.run(this.bow());
  }

  // he is not killed. He straightens his collar, bows, and does not come up again; behind her back his winter runs back to spring
  *bow() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    g.cam.look = [(this.x + p.x) / 2, 0.7];
    this.to_('kneel', null, 9);
    g.fx.petals(this.x, 150, 40, [BLUSH, [1, 0.97, 0.95, 1]], 420, 0.2);
    yield 1.4;
    this.f = sign(p.x - this.x || 1);
    p.f = -this.f;
    this.to_('torn', null, 7);
    yield 0.8;
    yield* this.talk(this.script.out);
    this.to_('tidy', null, 6);
    g.sfx('silk');
    yield 1.5;
    this.to_('last', null, 3.2);
    g.sfx('wood');
    yield 1.7;
    g.cam.look = null;
    this.rig.still = true;
    this.unwind = true;
    p.ctl = true;
    g.stage.cleared('walk');
  }

  update(dt) {
    const r = this.rig;
    this.base(dt);
    r.heat = 0;
    r.air = !this.ground;
    if (this.st === 'stun') {
      this.stunT -= dt;
      this.vx = damp(this.vx, 0, 8, dt);
      this.to_(this.off ? 'hurt' : 'kneel', { r: Math.sin(this.t * 9) * 0.015 }, 26);
      if (this.stunT <= 0) this.next(0.3);
    } else this.drive(dt);
    if (r.move && r.done) r.stop();
    const ph = this.due(N.turn);
    if (ph > this.phase && this.st === 'fight' && !this.over && !this.faced) {
      this.phase = ph;
      this.season = ph === 2 ? 2 : 3;
      this.halt();
      this.onBreak();
      this.poise = 0;
      this.run(this.turn(ph));
    }
    if (this.unwind) this.season = damp(this.season, 0, 0.42, dt);
    this.age = damp(this.age, (this.phase === 3 || this.over) && !this.unwind ? 1 : 0, 0.8, dt);
    r.tint = [0.88 - this.age * 0.12, 0.86 - this.age * 0.02, 0.88 + this.age * 0.12, 1];
    this.x = clamp(this.x, this.stage[0] + 40, this.stage[1] - 40);
    if (this.float) this.x += this.vx * dt;
    else this.fallTo(dt, this.ground ? 0 : 2400);
    const v = clamp(this.vx / 260, -1, 1) * this.f;
    let m = this.mod;
    if (this.fr === 'stand')
      m = { r: -0.05 * v, k: 0.04 * v, y: Math.abs(Math.sin(this.t * 5)) * 5 * Math.abs(v), x: 0 };
    r.update(dt, this.x, this.y, this.f, this.fr, m, this.pk);
  }

  *turn(ph) {
    const g = this.g;
    g.slow = 0.6;
    g.sfx('gong');
    this.to_('veil', null, 24);
    yield 0.35;
    this.rig.play('t', this.twirl(0.08, 9));
    g.sfx('spin');
    g.fx.petals(
      this.x,
      this.cy,
      60,
      ph === 2
        ? [
            [1, 0.3, 0.05, 1],
            [1, 0.6, 0.1, 1],
          ]
        : [0.85, 0.92, 1, 1],
      900,
      0.3,
    );
    g.fx.ring(this.x, this.cy, 420, ph === 2 ? [1, 0.5, 0.15, 1] : [0.6, 0.8, 1, 1], 2, 0.7);
    g.ui.chapter(ph === 2 ? '秋' : '冬', '', 1500);
    yield 0.9;
    this.bark(this.script['p' + ph]);
    this.force = ph === 2 ? 'faces' : 'storm';
    this.sinceFaces = 9;
    this.next(0.3);
  }

  hoop(b, front) {
    const W = this.wheel;
    if (!W || W.r < 20) return;
    const P = [],
      y = this.y + 104;
    for (let i = 0; i <= 22; i++) {
      const a = (front ? -PI : 0) + (i / 22) * PI,
        x = Math.cos(a) * W.r,
        z = Math.sin(a);
      P.push([this.x + x, y + z * 44 + Math.sin(a * 3 + W.t * 14) * 9 + Math.cos(a) * 12, front ? 1.05 : 0.7]);
    }
    ribbon(b, 'boss', 'sleeve', P, {
      k: SK,
      u0: 4000 + (front ? 1 : -1) * W.t * 2600,
      tint: front ? [0.88, 0.86, 0.9, 1] : [0.6, 0.53, 0.6, 1],
    });
  }

  draw(b) {
    if (this.vanish) return;
    const o = this.own;
    o.reset();
    this.hoop(o, false);
    for (const q of this.lash) silk(o, this.shape(q), { w: q.w, fade: 3, tint: this.rig.tint });
    this.rig.draw(o);
    this.hoop(o, true);
    this.paint(b);
  }

  overlay(b) {
    this.ring(b);
    const A = this.aimAt;
    if (A && A.o) {
      const k = clamp(A.t / A.T),
        a = this.f > 0 ? A.a : PI - A.a;
      b.seam(
        A.o[0],
        A.o[1],
        A.o[0] + Math.cos(a) * 1150,
        A.o[1] + Math.sin(a) * 1150,
        lerp(2, 6, k),
        WARN(false, k),
        M.SEAM,
        0,
      );
    }
    if (this.floor) {
      const k = clamp(this.floor.t / this.floor.T);
      b.seam(this.x - 1300, this.y + 22, this.x + 1300, this.y + 22, lerp(2, 11, k), WARN(true, k), M.SEAM, 0);
    }
    if (this.drop) {
      const k = clamp(this.drop.t / this.drop.T);
      b.seam(this.drop.x, 0, this.drop.x, 900, lerp(3, 18, k), WARN(true, k), M.SEAM, 0);
      b.quad(this.drop.x, 5, 230, 30, 0, VER, M.RING, 1.6, 0.4);
    }
    for (const q of this.rains || []) {
      if (q.t < 0) {
        const k = clamp(1 + q.t / 0.68);
        b.seam(q.x, -4, q.x, 800, lerp(3, 12, k), WARN(true, k), M.SEAM, 0);
        b.quad(q.x, 5, 110, 18, 0, VER, M.RING, 1.4, 0.4);
      } else {
        const k = E.out(clamp(q.t / 0.1)),
          up = E.io(clamp((q.t - 0.34) / 0.3));
        if (up < 1) {
          const P = [];
          for (let i = 0; i <= 18; i++) {
            const u = i / 18;
            P.push([
              q.x + Math.sin(this.t * 14 + u * 8 + q.x) * 10 * u * (0.3 + up * 2),
              lerp(860, lerp(800, 6, k) + up * 800, u),
              1.35 * (1 - up * 0.5),
            ]);
          }
          silk(b, P, { up: 1 });
        }
      }
    }
    const src = this.fan
      ? [this.x, ...this.decoys.filter((d) => !d.gone).map((d) => d.x)]
      : this.fanHit
        ? this.fanHit.src
        : [];
    for (const x of src)
      for (const a of FAN) {
        if (this.fan) {
          const k = clamp(this.fan.t / this.fan.T);
          b.seam(x, 110, x + Math.cos(a) * 560, 110 + Math.sin(a) * 560, lerp(1, 6, k), WARN(true, k * k), M.SEAM, 0);
        } else {
          const t = this.fanHit.t,
            k = E.out(clamp(t / 0.1)) * (1 - E.io(clamp((t - 0.26) / 0.26)));
          if (k > 0.05) {
            const P = [];
            for (let i = 0; i <= 12; i++) {
              const u = i / 12,
                l = 560 * k * u,
                w = Math.sin(u * 7 - t * 26 + a) * 12 * u;
              P.push([x + Math.cos(a) * l - Math.sin(a) * w, 110 + Math.sin(a) * l + Math.cos(a) * w, 0.55 + 0.5 * u]);
            }
            silk(b, P, { fade: 2 });
          }
        }
      }
  }
}

const FAN = [0.1, 0.8, 1.571, 2.34, 3.04];
export class Decoy extends Foe {
  constructor(g, o) {
    super(g, o);
    this.w = 38;
    this.h = 220;
    this.awake = true;
    this.decoy = true;
    this.boss = true;
  }

  pop() {
    if (this.gone) return;
    this.gone = true;
    this.g.sfx('decoy');
    this.g.fx.petals(this.x, this.cy, 28, [BLUSH, [0.9, 0.1, 0.1, 1]], 540, 0.3);
  }

  onHit() {
    this.pop();
    return true;
  }

  onCut() {
    this.pop();
    return false;
  }

  onParry() {}
  update() {}
  draw(b) {
    const s = this.src;
    b.put(s.own.d.slice(0, s.own.n * STRIDE), this.x - s.x, 0, 0, 0, 0);
  }

  overlay(b) {
    this.ring(b);
  }
}
