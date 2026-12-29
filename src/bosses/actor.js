// 伶人, the singer with the long sleeves. One night, four parts: 生 in spring, 旦 in summer, 净 in autumn, 丑 in winter.
import { inkPath, relic, rupture } from '../drawings/relics.js';
import { mark, split } from '../drawings/strikes.js';
import { fighter, paint } from '../foes/gesture.js';
import { AIR } from '../look.js';
import { clamp, lerp, damp, hyp, PI, E, rnd, sign, chance, pick, segDist, segBox } from '../util.js';
import { frameOf, ribbon } from '../figure.js';
import { M, STRIDE } from '../batch.js';
import { Foe } from '../foes/foe.js';
import { roomFor, glide } from './footwork.js';
import { turn } from '../gap.js';
import { Pillar } from './pillar.js';
import { ExchangeKeeper } from './exchange.js';
import { blot } from './blot.js';
import { Moth } from '../hazards.js';

const VER = [1, 0.12, 0.05, 1],
  PALE = [1, 0.93, 0.78, 1],
  BLUSH = [1, 0.86, 0.84, 1];
// the sleeves: k world units to a pixel of the painted silk; the last stretch of every sleeve is the fluttering end
const SK = 0.4;
export function silk(b, pts, o = {}) {
  // The free end already includes a long embroidered run. Use that
  // whole painting from cuff to tip. Joining two ribbons at a sampled
  // joint broke both the flower pattern and the normal at that joint.
  let length = 0;
  for (let i = 1; i < pts.length; i++)
    length += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (length < 1) return;
  const width = frameOf('boss', 'sleevetip').r[2] - 1;
  const span = Math.min(width, length / SK);
  ribbon(b, 'boss', 'sleevetip', pts, {
    k: SK * (o.w || 1),
    kx: length / span,
    u0: width - span + 0.5,
    up: o.up || (pts[pts.length - 1][0] >= pts[0][0] ? 1 : -1),
    fade: o.fade ?? 1,
    alpha: o.alpha,
    tint: o.tint || [0.86, 0.84, 0.88, 1],
    e: o.e,
  });
}

const N = {
  hp: 3800,
  need: 17,
  turn: [0.75, 0.5, 0.25],
  slow: [1, 0.96, 0.92, 0.88],
  rest: [0.39, 0.34, 0.33, 0.29],
  // each part asks for something else: turn his white silk; go across it; find him among three; and then two of what he has shown, one on the heels of the other
  moves: [
    ['stab', 'spear', 'leap'],
    ['bind', 'bloom', 'sweep'],
    ['faces', 'whirl', 'leap'],
    ['rain', 'reel', 'gust'],
  ],
  first: { 2: 'bind', 3: 'whirl', 4: 'rain' }, // what a part opens with
  far: [480, ['spear', 'whirl']],
  low: ['sweep', 'spear'],
  stab: { n: [2, 2, 2, 3], wind: { first: 0.68, then: 0.44 }, d: 14, reach: 980 },
  sweep: { wind: 0.7, d: 16, reach: 1300 },
  bind: { wind: 0.8, d: 15, reach: 1240, y: 104, hang: 1.25, pull: 620 }, // hang: how long the sleeve stays out, stretched, when it has bitten or missed
  whirl: { wind: 0.6, time: 1.7, d: 11, r: 215, v: 390 },
  // three thrusts; hold: before the flash
  spear: { hold: { first: 0.36, then: 0.08, last: 0.3 }, d: { then: 11, last: 17 }, v: { then: 1150, last: 1700 } },
  bloom: { n: [5, 7, 7, 7], wind: 0.52, d: 10, v: 560 },
  leap: { up: 0.38, wind: 0.46, d: 19, wave: 13 }, // wind: how long the mark lies on the boards
  // every: not again before this many other moves; give: what it takes out of him to be found
  faces: { wind: 2.0, d: 15, reach: 560, every: 2, give: 6 },
  rain: { n: [5, 5, 5, 6], wind: 0.68, step: 0.21, d: 14 },
  cut: 3, // her sheath through a sleeve in flight
  // 水袖: silk wound round him, two turns of it. Turning his white silk (J) tears one, so does a seam drawn across a sleeve in flight (K, L),
  // and the blade that finds him among the three takes all of it
  guard: {
    school: '水袖',
    answer: '格开白袖',
    bank: 0.022,
    opening: 0.016,
    rip: 0.035,
    n: 2,
    through: 0.28,
    open: 3.15,
    worth: 1.9,
    tell: { k: [['白光', ''], ['guard'], '格开，袖子就裂'], big: '水袖是他的甲' },
  },
  gives: 0.62, // while he is wrapped, how often he comes with something that can cost him his silk
};

const ACTS = [
  null,
  { answer: '格开白袖', tell: N.guard.tell },
  { answer: '斜穿长袖', tell: { big: '袖子绷直了', k: [['W'], '加左右，按', ['K'], '斜穿水袖，再按', ['L']] } },
  { answer: '辨认倒影', tell: { big: '看脚下', k: ['水里有倒影的才是真身'] } },
  { answer: '格袖或返花', tell: { big: '那两重水袖', k: [['guard'], '格白袖，或把花打回去'] } },
];

// In challenge each act has a lead-in and an answer. The actor keeps
// his original wind-ups. Turning one stroke never skips the next act.
const EXCHANGES = [
  null,
  ['leap', 'stab', 'leap', 'spear'],
  ['sweep', 'bind', 'bloom', 'bind'],
  ['leap', 'faces', 'whirl', 'faces'],
  ['rain', 'reel', 'gust'],
];

const GIVES = ['stab', 'spear', 'bind', 'faces', 'reel'], // what she can take silk off him with
  COLUMN = 521, // from the middle of the stage to the red column on its right
  // what a part is called, what flies about when it begins, and its light
  PART = {
    2: [
      '夏',
      [
        [1, 0.72, 0.8, 1],
        [0.5, 0.85, 0.62, 1],
      ],
      [0.5, 0.95, 0.75, 1],
    ],
    3: [
      '秋',
      [
        [1, 0.3, 0.05, 1],
        [1, 0.6, 0.1, 1],
      ],
      [1, 0.5, 0.15, 1],
    ],
    4: ['冬', [0.85, 0.92, 1, 1], [0.6, 0.8, 1, 1]],
  };

const WINTER = { stand: 'winter', wind: 'winter', strike: 'reach', kneel: 'winter' };
const SUMMER = {};
export class Actor extends ExchangeKeeper {
  portion(left) {
    return this.g.challenge ? Math.min(left, this.maxHp / 4) : left;
  }

  static is = {
    name: '伶人',
    ages: ['生 · 春', '旦 · 夏', '净 · 秋', '丑 · 冬'],
    turn: N.turn,
    moves: {
      stab: ['连袖', '白'],
      spear: ['三枪', '白'],
      leap: ['扑落', '地'],
      bind: ['缠袖', '红', 2],
      bloom: ['落花', '弹', 2],
      sweep: ['低扫', '红', 2],
      faces: ['分身', '红', 3],
      whirl: ['旋身', '红', 3],
      rain: ['落雪', '地', 4],
      reel: ['连袖接旋身', '白', 4],
      gust: ['落花接低扫', '弹', 4],
    },
  };

  constructor(g, o) {
    super(g, { name: '伶人', hp: N.hp, w: 40, h: 226, need: N.need, ...o }, N.guard);
    this.turns = N.turn;
    this.costume = 0;
    this.quickSilver = true;
    this.torn = 0;
    this.paintedBreak = true;
    this.rig = fighter(this, 'boss', 'actor', {
      scale: 1.1,
      hip: 100,
      first: 'veil',
      sheets: { gather: 'festival', cast: 'festival', winter: 'festival', reach: 'festival' },
    });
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
    this.cry(this.script.p1);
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

  get challengeWindow() {
    const g = this.g;
    if (!g.challenge || this.over) return false;
    if (this.fold?.live || this.lowCurtain) return true;
    if (this.st !== 'fight') return false;
    if (this.faced || this.thrusting) return true;
    if (this.last === 'bind') return this.lash.some((q) => q.k >= 0.24);
    if (this.last === 'stab' || this.last === 'reel' || this.last === 'spear') {
      if (this.lash.length || g.combat.tells.get(this)?.melee) return true;
    }
    return (
      this.phase === 4 &&
      g.haz.some((h) => h.from === this && h.petal && h.fan?.costume === this.costume && !h.fan.torn && !h.back)
    );
  }

  // Winter's curtains hurt on the downstroke. Only the hanging hem can
  // be caught, and a whole row of them shares one stitch.
  get lowCurtain() {
    return !this.hemTaken && this.rains?.some((q) => q.t >= 0.16 && q.t < 0.66);
  }

  // At arm's length a horizontal dash could bend up by 31° to target
  // his chest, enough to sever a horizontal sleeve without aiming across.
  get aside() {
    return this.fold?.live || this.level_ || (this.last === 'bind' && this.lash.length) ? 2 : 0;
  }

  get guardCue() {
    if (this.g.player.seams.some((s) => s.silk === this.costume || s.faceCostume === this.costume)) return '按 L 归鞘';
    if (this.lowCurtain) return '横穿落袖';
    if (this.fold?.live) return '斜穿折袖';
  }

  get challengeCue() {
    if (this.drop) return '避开落点';
    if (this.floor) return '跳过低扫';
    if (this.faced) return '看水中倒影';
    if (this.level_) return '等袖绷直';
  }

  *think(w) {
    const g = this.g,
      slow = this.by(N.slow);
    // A turning step gives the long sleeves room after a close exchange.
    // Commit to the landing first. Crossing behind during the red light
    // must still take the player out of the forward sleeve.
    if (this.last && this.ground && Math.abs(g.player.x - this.x) < 210 && w > 0) {
      this.rig.play('t', this.twirl(0.09, 4));
      g.fx.petals(this.x, this.y + 76, 8, BLUSH, 240, 0.3);
      yield* glide(this, roomFor(this, 445, 280), 0.36);
    } else {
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
        this.vx = damp(this.vx, v * 490, 8, dt);
      };
      yield w * slow;
      this.tick = null;
    }
    this.vx = 0;
    if (g.player.dead) {
      this.next(1);
      return;
    }
    const d = Math.abs(g.player.x - this.x),
      air = g.player.y > 150;
    if (g.challenge && !this.force) {
      const order = EXCHANGES[this.phase];
      const i = this.exchange || 0;
      let m = order[i];
      this.exchange = (i + 1) % order.length;
      if (d > N.far[0] || air) {
        if (m === 'spear') m = 'stab';
        if (m === 'whirl') m = 'leap';
      }
      this.met = 0;
      this.last = m;
      yield* this[m](slow);
      this.next(this.by(N.rest));
      return;
    }
    const all = this.by(N.moves).filter((s) => s !== this.last);
    let set = all;
    if (d > N.far[0]) set = set.filter((s) => !N.far[1].includes(s));
    if (air) set = set.filter((s) => !N.low.includes(s));
    if (this.sinceFaces < N.faces.every) set = set.filter((s) => s !== 'faces');
    this.sinceFaces = (this.sinceFaces || 0) + 1;
    const W = set.filter((s) => GIVES.includes(s));
    if (this.left > 0 && W.length && chance(N.gives)) set = W;
    const m = this.force || pick(set.length ? set : all);
    this.force = null;
    this.last = m;
    if (this.maskAfterTurn && m === 'whirl') {
      this.maskAfterTurn = false;
      this.force = 'faces';
    }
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
        wave = Math.sin(u * 9 - this.t * 24) * (1 - q.taut) * 40 * u + Math.sin(this.t * 30 + u * 5) * 3 * u,
        wv = wave + (q.arc || 0) * Math.sin(PI * u) * (1 - q.taut * 0.84) * q.k;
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

  get sleeveLength() {
    // Losing the outer turn shortens the next cast. An attack already
    // announced keeps its original length through contact.
    return this.left <= 1 ? 0.8 : 1;
  }

  // 穿袖: a straight thrust of silk
  *stab(sl) {
    const g = this.g,
      p = g.player,
      n = this.by(N.stab.n);
    for (let i = 0; i < n; i++) {
      this.f = sign(p.x - this.x || 1);
      // The first beat gathers high, the reply comes out of a low turn.
      // Step into a distant target only while the audience sees the gather.
      const T = (i ? N.stab.wind.then : N.stab.wind.first) * sl,
        lift = T - 0.34;
      const step = Math.min(95, Math.max(0, Math.abs(p.x - this.x) - 470));
      const pose = i ? { x: -20, r: -0.1, sy: 0.9 } : { x: -10, r: 0.06, sy: 1.04 };
      this.rig.play('w', [
        [lift * 0.68, i ? 'wind' : 'gather', { x: 7, r: i ? 0.06 : -0.07 }, pose],
        [T - lift * 0.68, 'wind', pose, { x: -30, k: -0.1, r: i ? -0.07 : 0.06 }],
      ]);
      const reach = N.stab.reach * this.sleeveLength;
      const A = (this.aimAt = { t: 0, T });
      this.tick = (dt) => {
        A.t += dt;
        this.vx = A.t < lift ? this.f * Math.min(490, step / lift) : 0;
        if (!A.o || A.t < A.T - 0.34) {
          this.f = sign(p.x - this.x || 1);
          const sx = this.x + this.f * 20,
            sy = this.y + (i ? 128 : 148);
          A.length = i ? reach : clamp(Math.abs(p.x - sx) + 125, 440, reach);
          A.a = clamp(Math.atan2(p.cy - 6 - sy, Math.max(30, (p.x + p.vx * 0.05 - sx) * this.f)), -0.95, 1.15);
          A.o = [sx, sy];
        }
      };
      yield* this.white(A.T);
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
      const q = this.lashTo(a, A.length, {
        arc: f * (i ? -30 : 44),
        from: A.o,
        at: () => {
          const j = this.rig.j.tip;
          // The first collision step still sees the trailing hand of the
          // wind-up. Never stretch a striking sleeve behind the shoulder.
          if ((j[0] - this.x) * f < 0) return A.o;
          return [j[0] - Math.cos(a) * 46, j[1] - Math.sin(a) * 46];
        },
      });
      this.tick = (dt) => {
        t += dt;
        this.vx = damp(this.vx, 0, 10, dt);
        q.k = E.out(clamp(t / 0.12));
        q.taut = clamp(t / 0.07);
        if (t < 0.17 && (this.rig.j.tip[0] - this.x) * f >= 0) this.touch(q, 44, N.stab.d, false);
      };
      yield 0.36;
      const k0 = q.k;
      t = 0;
      this.tick = (dt) => {
        t += dt;
        q.k = k0 * (1 - E.io(clamp(t / 0.2)));
        q.taut = 1 - clamp(t / 0.1);
        q.arc = f * (i ? 78 : -54);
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
    this.rig.play('w', [[0.8, 'slam', { sy: 1 }, { sy: 0.86, sx: 1.04, x: -20 }]]); // low, both sleeves on the boards: not how he lifts a white one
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
        at: () => [this.x + this.f * 8, this.y + 24],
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
      [0.2, 'leap', {}, { x: -8, r: 0.04 }],
      [0.6, 'leap', { x: -8, r: 0.04 }, { x: -22, r: 0.09, sy: 0.95 }],
    ]);
    yield* this.lead(N.whirl.wind * sl, true);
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
    yield 0.37;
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
      const point = () => [this.rig.j.head[0] + f * 60, this.rig.j.head[1] - 70];
      this.warnWhite(0.33, point);
      yield (i === 0 ? N.spear.hold.first : last ? N.spear.hold.last : N.spear.hold.then) * sl;
      g.combat.signal(this, false, 0.33, point);
      {
        const t = this.rig.j.head;
        g.sfx('glint');
        g.fx.glint(t[0] + f * 60, t[1] - 70, PALE, 1.2, true);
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
        if (g.challenge) this.thrusting = t < 0.14 && !done;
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
    yield* this.lead(Math.max(N.bloom.wind * sl, 0.56), false);
    this.f = sign(p.x - this.x || 1);
    this.rig.play('s', [
      [0.14, 'strike', { sx: 1.2, x: 24, r: 0.12 }, { x: 8 }],
      [0.9, 'strike', { x: 8 }, {}],
    ]);
    g.sfx('silk');
    const j = this.rig.j.tip,
      fan = { costume: this.costume },
      a0 = this.f > 0 ? 0.25 : PI - 0.25;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i - (n - 1) / 2) * 0.34;
      g.haz.push(new Moth(j[0], j[1], a, N.bloom.v, N.bloom.d, this, { petal: 1, fan, wait: i * 0.05, turn: 2.3 }));
    }
    yield 0.48;
  }

  // 翻身: up out of frame, down where you stood
  *leap(sl) {
    const g = this.g,
      p = g.player;
    this.rig.play('w', [[0.4, 'kneel', { sy: 0.95 }, { sy: 0.8, sx: 1.08 }]]);
    this.glintJaw(true);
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
    yield this.drop.T - 0.14; // he falls for a fifth of a second: together that is as long as any flash comes before a blow
    g.sfx('glint');
    blot(g, x, 120);
    g.fx.glint(x, 120, VER, 1.6); // he is over the edge of the picture: it shows where he will be
    yield 0.14;
    this.tick = null;
    this.x = x;
    this.vy = -3100;
    this.rig.play('d', [[2, 'leap', { r: 0, sy: 1.25, sx: 0.84 }, { sy: 1.25, sx: 0.84 }]]);
    this.landing = 1;
    yield 0.27;
    this.drop = null;
    yield 0.46;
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
    g.fx.impact(this.x, this.y, 320);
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
      if (this.fan.t > this.fan.T - 0.34 && this.fr !== 'wind') {
        this.to_('wind', { x: -16 }, 18);
        g.sfx('glint');
        for (const s of [this, ...this.decoys.filter((d) => !d.gone)]) {
          blot(g, s.x, 110);
          g.fx.glint(s.x, 110, VER, 1.4);
        }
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
    this.glintJaw(true);
    this.ground = false;
    this.vy = 0;
    this.float = 1;
    this.hemTaken = false;
    const R = (this.rains = []),
      dir = chance(0.5) ? 1 : -1,
      x0 = this.mid - dir * 640,
      w = 1280 / n;
    this.tick = (dt) => {
      this.y = damp(this.y, 130 + Math.sin(this.t * 2.4) * 14, 3, dt);
      this.vy = 0;
      for (const q of R) {
        q.t += dt;
        if (q.t > -0.34 && !q.lit) {
          q.lit = 1;
          g.fx.glint(q.x, 60, VER, 1.1);
        }
        if (q.t > 0 && !q.said) {
          q.said = 1;
          g.sfx('silk');
          g.shake(6);
          g.fx.dust(q.x, 0, 6, 0);
        }
        // Keep the actual segment that crossed the hem. A sleeve that
        // fell behind her after K began cannot consume the early path.
        if (!this.hemTaken && q.t >= 0.16 && q.t < 0.66 && p.dashing) {
          if (q.lastDash === p.dashN && (q.prevX - q.x) * (p.x - q.x) <= 0 && p.cy < 560) q.crossing = p.dashN;
          q.lastDash = p.dashN;
          q.prevX = p.x;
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

  // the red light among red curtains: an ink blot behind it, and where the blow starts from
  glintJaw(red, lead) {
    if (!red && this.aimAt) this.g.combat.signal(this, false, lead);
    const g = this.g,
      L = this.level_,
      [x, y] = L ? [this.x + this.f * 118, this.y + N.bind.y] : this.rig.j.tip;
    g.sfx('glint');
    if (red) blot(g, x, y);
    g.fx.glint(x, y, red ? VER : PALE, 1.5, !red && !!this.aimAt);
  }

  // 缠袖: one long sleeve at the height of her heart. Whoever is caught is drawn in; whoever goes through it finds it still hanging there, stretched: go across
  *bind(sl) {
    const g = this.g,
      p = g.player,
      B = N.bind;
    this.f = sign(p.x - this.x || 1);
    this.rig.play('w', [
      [0.3, 'gather', { x: 0 }, { x: -14, r: 0.05 }],
      [0.7, 'gather', { x: -14, r: 0.05 }, { x: -25, r: 0.07, sy: 0.98 }],
    ]);
    const untouched = this.left;
    const F = (this.level_ = { t: 0, T: B.wind * sl, reach: B.reach * this.sleeveLength });
    this.tick = (dt) => {
      F.t += dt;
      if (F.t < F.T - 0.4) this.f = sign(p.x - this.x || 1);
    };
    yield* this.lead(F.T, true);
    this.level_ = null;
    const f = this.f;
    this.rig.play('s', [
      [0.12, 'cast', { x: 22, r: -0.16 }, { x: 13, r: -0.19 }],
      [3, 'cast', { x: 13, r: -0.19 }, { x: 7, r: -0.18 }],
    ]);
    g.sfx('silk');
    g.shake(6);
    const q = this.lashTo(f > 0 ? 0 : PI, F.reach, { w: 1.2, at: () => [this.x + f * 34, this.y + B.y] });
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      q.k = E.out(clamp(t / 0.13));
      q.taut = clamp(t / 0.09) * 0.94;
      if (t < 0.2 && !q.done) {
        const hp = p.hp;
        this.touch(q, 46, B.d, true);
        if (q.done && p.hp < hp) p.vx = -f * B.pull;
      }
    };
    yield 0.13 + B.hang + (g.challenge ? Math.min(g.tries, 4) * 0.15 : 0);
    t = 0;
    this.tick = (dt) => {
      t += dt;
      q.k = 1 - E.io(clamp(t / 0.24));
      q.taut = 0.7 - t * 2;
    };
    yield 0.24;
    this.lash = [];
    this.tick = null;
    // Once she has seen a cast, a cloth she ignored comes back low. A
    // real crossing holds it even if she is still waiting for the click.
    const caught = p.seams.some((s) => s.silk === this.costume);
    if (
      this.castSeen &&
      this.phase === 2 &&
      !g.challenge &&
      !this.relief &&
      !caught &&
      untouched === this.left &&
      !p.dead
    ) {
      this.last = 'sweep';
      yield 0.16;
      yield* this.sweep(sl);
    } else yield 0.25;
    this.castSeen = true;
  }

  // 丑: what the three before him did, two and two, and no breath between them. The lights are as honest as ever
  *reel(sl) {
    yield* this.stab(sl);
    yield* this.whirl(sl);
  }

  *gust(sl) {
    yield* this.bloom(sl);
    yield* this.sweep(sl);
  }

  onBreak() {
    if (this.toldFold && this.g.hintNow === this.toldFold) this.g.hintNow = null;
    this.releaseFold();
    if (this.open && !this.over) this.torn = 0.62;
    if (this.g.challenge) this.thrusting = this.landing = false;
    this.lash = [];
    this.unface();
    this.aimAt = this.floor = this.level_ = this.drop = this.rains = this.wheel = null;
    this.hidden = false;
    this.vanish = 0;
    this.float = 0;
    this.ground = this.y <= 2;
    this.rig.stop();
  }

  onCut(n, lines, ins, gold, L = []) {
    const g = this.g,
      wasOpen = this.open,
      silk = L.some((s) => s.silk === this.costume),
      canCut = this.st !== 'stun' || (this.off && silk && (g.challenge || L.some((s) => s.folded)));
    if (!this.over && canCut && (this.lash.length || silk)) {
      for (const [x, y] of this.lash[0]?.pts || []) if (chance(0.7)) g.fx.petals(x, y, 1, BLUSH, 200, 0.2);
      this.poise += N.cut;
      if (silk || (!g.challenge && this.across(L))) this.tear(1);
    }
    // A seam tied before the faces appeared cannot guess the real one.
    // A genuine crossing still counts if his masks vanished before L.
    if (!this.over && !this.open && L.some((s) => s.faceCostume === this.costume)) this.found();
    if (!wasOpen && this.open) {
      // Cutting the sleeve only uncovers him. Do not cash all of the
      // folded traces into this same click before she can even pursue.
      this.marks.length = 0;
      this.spend();
      return false;
    }
    return super.onCut(n, lines, ins, gold, L);
  }

  onHit(a) {
    if (this.faced) {
      this.found();
      return true;
    }
    return super.onHit(a);
  }

  // it was him: the other two go, and all his silk with them
  found() {
    this.poise += N.faces.give;
    this.halt();
    this.onBreak();
    this.g.sfx('decoy');
    this.tear(N.guard.n);
  }

  // The sleeve itself is a valid target. Remember the contact on the cut,
  // not on the renderer: the actor can retract the silk before the click.
  crossed(s) {
    super.crossed(s);
    // A turned sleeve hangs for the length of the parry recoil. A real
    // crossing is remembered even when L comes after the cloth falls.
    if (this.fold && (this.fold.crossing === this.g.player.dashN || (this.fold.live && this.across([s], this.fold)))) {
      this.fold.live = false;
      this.fold.crossing = null;
      this.G.answer = '按 L 归鞘';
      s.silk = this.costume;
      s.folded = true;
      s.hits.add(this);
      this.g.sfx('silk');
      return;
    }
    if (this.rains && !this.hemTaken && !s.free && Math.abs(s.b[0] - s.a[0]) > Math.abs(s.b[1] - s.a[1])) {
      const p = this.g.player;
      const q = this.rains.find(
        (v) =>
          (v.crossing != null && v.crossing === p.dashN) ||
          (v.t >= 0.16 &&
            v.t < 0.66 &&
            v.lastDash === p.dashN &&
            (v.prevX - v.x) * (s.b[0] - v.x) <= 0 &&
            s.b[1] < 560),
      );
      if (q) {
        this.hemTaken = q.torn = true;
        this.hemRip = { x: q.x, y: p.cy, t: 0, f: p.f };
        s.silk = this.costume;
        s.hits.add(this);
        this.g.sfx('snip');
        return;
      }
    }
    if (this.faced && !s.free && s.hits.has(this)) s.faceCostume = this.costume;
    if (this.g.challenge) {
      if (this.last !== 'bind' && this.last !== 'stab' && this.last !== 'reel') return;
    }
    if (this.parting || this.over || this.st !== 'fight' || !this.lash.length || !this.across([s])) return;
    s.silk = this.costume;
    s.hits.add(this);
    this.g.sfx('silk');
  }

  returnedPetal(q) {
    // One fan can tear one layer. Its remaining petals must not spend
    // the opening bonus before the player has made a follow-up attack.
    if (this.over || q.fan?.torn) return;
    if (!q.fan || q.fan.costume !== this.costume || this.open || this.phase !== 4) {
      this.bladeDamage(14, false);
      return;
    }
    q.fan.torn = true;
    this.tear(1);
  }

  across(S, fold) {
    return (fold ? [fold] : this.lash).some((q) => {
      if (q.k < 0.24) return false;
      const P = fold ? this.foldPath() : this.shape(q);
      return S.some(
        (s) =>
          turn(Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]), q.a) > 0.5 &&
          P.some(([x, y]) => segBox(s.a[0], s.a[1], s.b[0], s.b[1], x - 30, y - 30, x + 30, y + 30)),
      );
    });
  }

  tear(k) {
    const g = this.g;
    const lost = Math.min(k, this.left);
    if (lost <= 0 || this.open || this.over) return false;
    this.advance(this.maxHp * N.guard.rip * lost);
    g.sfx('silk');
    g.sfx('shing');
    g.fx.petals(this.x, this.y + 120, k < 1 ? 8 : 26, BLUSH, 520, 0.3);
    if (k >= 1 && this.left > 0)
      g.popAt(this.x, this.y + 300, '裂', { size: 8, color: '#ffe6e0', glow: '0 0 18px #a02020', life: 700 });
    this.torn = 0.5;
    this.frayedSide = this.f;
    return this.wear(k);
  }

  onParry(p, fine) {
    if (this.over || this.st === 'stun') return;
    // Capture contact before a precise parry clears the pose.
    const silk = !this.g.challenge || this.challengeWindow;
    const turned = fine && this.lash.some((q) => q.from);
    super.onParry(p, fine);
    if (!this.over && silk) this.tear(fine || (this.g.challenge && this.g.tries >= 3) ? 1 : 0.5);
    if (turned && !this.open && !this.over) {
      this.fold = {
        t: 0,
        k: 1,
        a: 0,
        live: true,
        f: this.f,
        span: clamp(Math.abs(p.x - this.x) + 145, 280, 560),
        rule: this.G,
      };
      this.G = { ...this.G, answer: '斜穿折袖' };
    }
  }

  releaseFold() {
    if (this.fold) this.G = this.fold.rule;
    this.fold = null;
  }

  foldPath() {
    const { t, f, span } = this.fold,
      gather = E.out(clamp(t / 0.22)),
      drop = E.io(clamp((t - 0.66) / 0.25)),
      x = this.x + f * 25,
      y = this.y + 134;
    return Array.from({ length: 23 }, (_, i) => {
      const u = i / 22,
        roll = Math.sin(PI * u);
      return [
        x + f * span * u * (1 - 0.44 * drop),
        y + roll * (115 * (1 - gather) - 62 * gather) + 32 * Math.sin(9 * u - 13 * t) * u - u * (30 + 100 * drop),
        0.68 + 0.2 * roll,
      ];
    });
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
    this.vx = 0;
    this.run(this.bow());
  }

  // he goes down, and one of the red columns of his stage turns out to be of stone. That one is hers to cut
  *bow() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    g.cam.look = [(this.x + p.x) / 2, 0.7];
    this.to_('kneel', null, 9);
    g.fx.petals(this.x, 150, 40, [BLUSH, [1, 0.97, 0.95, 1]], 420, 0.2);
    yield 1.3;
    const C = (this.pillar = new Pillar(this.mid + COLUMN, 0, 800, {
      art: ['festival', 'stage.pillar'],
      w: 128,
      tint: [1, 0.92, 0.91, 1],
    }));
    C.up = 1;
    g.cam.look = [C.x - 160, 0.75];
    g.sfx('wood');
    yield 1.1;
    yield* this.part(
      170,
      [C.x - 200, 0.35],
      (q) => {
        q.x = C.x;
        q.y = 82;
      },
      { k: [['K'], '穿过柱上的金缝'] },
    );
  }

  // he is not killed. He straightens his collar, bows, and does not come up again
  *apart() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    this.broken();
    g.slow = 1.2;
    g.sfx('beng');
    g.sfx('slam');
    g.shake(24);
    this.pillar.fall(g, 82);
    g.fx.sky({ kind: null }); // the snow of the stage stops with it
    yield 1.7;
    this.f = sign(p.x - this.x || 1);
    p.f = -this.f;
    g.cam.look = [(this.x + p.x) / 2, 0.7];
    this.to_('torn', null, 7);
    yield 0.5;
    g.fx.sky({ kind: AIR.flakes }); // and there is snow all the same
    yield 1.5;
    yield* this.talk(this.script.out);
    this.to_('tidy', null, 6);
    g.sfx('silk');
    yield 1.5;
    this.to_('last', null, 3.2);
    g.sfx('wood');
    yield 1.7;
    g.cam.look = null;
    this.rig.still = true;
    p.ctl = true;
    g.stage.cleared('walk');
  }

  // on the picture's own depth, between the painted stage and the people
  behind(k) {
    if (this.pillar) this.pillar.draw(k);
  }

  update(dt) {
    const r = this.rig;
    this.base(dt);
    this.torn = Math.max(0, this.torn - dt);
    if (this.curtainCall && (this.curtainCall.t += dt) > 0.76) this.curtainCall = null;
    if (this.hemRip && (this.hemRip.t += dt) > 0.5) this.hemRip = null;
    if (this.fold) {
      this.fold.t += dt;
      const p = this.g.player;
      // The sleeve is falling while she is in motion. Keep the contact
      // from the actual crossing, not just its position at the end of K.
      if (
        this.fold.live &&
        p.dashing &&
        this.fold.crossing !== p.dashN &&
        this.across([{ a: p.da, b: [p.x, p.cy] }], this.fold)
      )
        this.fold.crossing = p.dashN;
      if (this.fold.t > 0.66 && this.fold.live) {
        this.fold.live = false;
        this.G.answer = this.fold.rule.answer;
        const g = this.g;
        if (!this.toldFold && !this.fold.crossing && !g.hintNow) {
          const h =
            (this.toldFold =
            g.hintNow =
              {
                big: '精格后，袖子会折回来',
                k: [['W'], '加左右，按', ['K'], '斜穿折袖，再按', ['L']],
              });
          g.after(3.3, () => g.hintNow === h && (g.hintNow = null));
        }
      }
      if (this.fold.t > 0.91 || this.st !== 'stun') this.releaseFold();
    }
    r.heat = 0;
    r.air = !this.ground;
    if (this.st === 'stun') {
      this.stunT -= dt;
      this.vx = damp(this.vx, 0, 8, dt);
      const fall = this.open ? clamp(this.torn / 0.62) : 0;
      this.to_(
        this.off || fall > 0.68 ? 'hurt' : 'kneel',
        { r: Math.sin(this.t * 9) * 0.015 + fall * 0.12, x: -14 * fall, sy: 1 - 0.12 * Math.sin(PI * fall) },
        26,
      );
      if (this.stunT <= 0) {
        if (!this.off) this.wrap();
        this.next(0.3);
      }
    } else this.drive(dt);
    if (r.move && r.done) r.stop();
    const ph = (this.st === 'fight' || this.st === 'stun') && !this.faced && this.rise(N.turn);
    if (ph) {
      this.phase = ph;
      this.season = ph - 1;
      this.st = 'fight'; // on his knees or not: the next part begins
      this.halt();
      this.onBreak();
      this.poise = 0;
      this.run(this.turn(ph));
    }
    this.age = damp(this.age, this.phase === 4 || this.over ? 1 : 0, 0.8, dt);
    if (this.pillar) this.pillar.step(dt);
    r.names = this.phase === 4 && !this.over ? WINTER : SUMMER;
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

  // new silk; where turning is in his part he comes out of it turning
  wrap() {
    this.costume++;
    this.recover();
    this.g.sfx('silk');
    if (this.g.challenge) {
      // A second opening in the same costume only needs one fresh tear.
      this.exchange = 0;
      this.left = 1;
    } else if (this.by(N.moves).includes('whirl')) this.force = 'whirl';
  }

  *turn(ph) {
    const g = this.g;
    if (g.hintNow === this.G.tell) g.hintNow = null;
    this.costume++;
    this.G = { ...N.guard, ...ACTS[ph] };
    this.hintAfter = 0;
    this.recover();
    g.slow = 0.6;
    g.sfx('gong');
    this.to_('veil', null, 24);
    yield 0.35;
    this.rig.play('t', this.twirl(0.08, 9));
    g.sfx('spin');
    const [name, cloth] = PART[ph];
    g.fx.petals(this.x, this.cy, 60, cloth, 900, 0.3);
    this.curtainCall = { x: this.x, y: this.cy, t: 0, ph };
    g.ui.chapter(name, '', 1500);
    // Carry the change of costume across the stage, even when cornered.
    yield* glide(this, roomFor(this, 480, 325), 0.72);
    this.bark(this.script['p' + ph]);
    if (g.challenge) this.exchange = 0;
    else {
      this.maskAfterTurn = ph === 3;
      this.force = N.first[ph];
    }
    this.sinceFaces = 9;
    this.next(0.3);
  }

  hoop(b, front) {
    const W = this.wheel;
    if (!W || W.r < 20) return;
    this.turnOf(b, front, W, this.y + 104);
  }

  // one turn of silk round him: half of it behind, half in front
  turnOf(b, front, W, y) {
    const P = [];
    for (let i = 0; i <= 22; i++) {
      const a = (front ? -PI : 0) + (i / 22) * PI,
        x = Math.cos(a) * W.r,
        z = Math.sin(a);
      P.push([
        this.x + x,
        y + z * 44 * (W.flat || 1) + Math.sin(a * 3 + W.t * 14) * 9 + Math.cos(a) * (W.lean || 12),
        (front ? 1.05 : 0.7) * (W.thin || 1),
      ]);
    }
    ribbon(b, 'boss', 'sleeve', P, {
      k: SK,
      u0: 4000 + (front ? 1 : -1) * W.t * 2600,
      tint: front ? [0.88, 0.86, 0.9, 1] : [0.6, 0.53, 0.6, 1],
    });
  }

  // what is still wound round him
  wound(b, front) {
    if (this.wheel || this.st === 'intro' || this.over) return;
    for (let i = 0; i < 2; i++) {
      const k = clamp(this.kept - i);
      if (k > 0.06)
        this.turnOf(
          b,
          front,
          { r: (62 + i * 14) * k, t: this.t * 0.22 + i, flat: 0.34, lean: i ? -26 : 22, thin: 0.42 * k },
          this.y + 84 + i * 52,
        );
    }
  }

  // A torn cuff flies away from the attacking hand first. Only a true
  // break throws both turns of brocade off the shoulders.
  tornSilk(o) {
    const whole = this.open;
    const t = clamp(1 - this.torn / (whole ? 0.62 : 0.5));
    for (const side of whole ? [-1, 1] : [this.frayedSide]) {
      const X = this.x + side * (28 + (whole ? 180 : 108) * E.out(t)),
        Y = this.y + 120 + side * 28 + (whole ? 112 : 66) * Math.sin(PI * t) - 140 * t;
      const P = Array.from({ length: 19 }, (_, i) => {
        const u = i / 18,
          v = PI * u,
          a = v * 2.2 + side - t * 7;
        return [
          X + side * (u * (whole ? 174 : 86) + 18 * Math.sin(a)),
          Y + Math.sin(a) * 28 + (100 * u - 44) * Math.sin(PI * t) - u * Y * t,
          (whole ? 0.42 : 0.2) + 0.15 * Math.sin(v),
        ];
      });
      silk(o, P, { alpha: clamp(this.torn * 3.6), fade: 2, tint: [0.97, 0.87, 0.8, 1] });
    }
  }

  draw(b) {
    if (this.vanish) return;
    const o = this.own;
    o.reset();
    this.hoop(o, false);
    this.wound(o, false);
    if (this.torn > 0 && (this.open || this.frayedSide)) this.tornSilk(o);
    if (this.fold) silk(o, this.foldPath(), { w: 1.05, fade: 2, alpha: clamp((0.91 - this.fold.t) / 0.25) });
    for (const q of this.lash) silk(o, this.shape(q), { w: q.w, fade: 3, tint: this.rig.tint });
    paint(this, o);
    this.hoop(o, true);
    this.wound(o, true);
    this.paint(b);
  }

  overlay(b) {
    this.ring(b);
    if (!this.faced) this.pips(b); // three of him: that would tell which one he is
    if (this.curtainCall) {
      const { x, y, t, ph } = this.curtainCall,
        k = clamp(t / 0.74);
      const tint = ph === 2 ? null : ph === 3 ? [0.72, 0.87, 1.16] : [0.62, 0.76, 0.84];
      for (const d of [-1, 1]) {
        const X = lerp(x, this.x, 0.45) + d * 193 * E.out(k);
        relic(
          b,
          'sleeve',
          X,
          y + 105 * Math.sin(k * PI) - 54 * k,
          d * (175 + 163 * k),
          202,
          -d * (0.17 + 1.13 * k),
          0.83 * (1 - k * k),
          0.11,
          tint,
        );
      }
    }
    if (this.hemRip) {
      const { x, y, f, t } = this.hemRip;
      rupture(b, x, y, 149, t / 0.47, f, 'silk');
    }
    const A = this.aimAt;
    if (A && A.o) {
      const k = clamp(A.t / A.T),
        a = this.f > 0 ? A.a : PI - A.a;
      inkPath(
        b,
        A.o[0],
        A.o[1],
        A.o[0] + Math.cos(a) * (A.length + 95),
        A.o[1] + Math.sin(a) * (A.length + 95),
        k,
        false,
      );
    }
    if (this.floor) {
      const k = clamp(this.floor.t / this.floor.T);
      for (const d of [-1, 1]) inkPath(b, this.x, this.y + 22, this.x + d * 1300, this.y + 22, k, true);
    }
    if (this.level_) {
      const k = clamp(this.level_.t / this.level_.T),
        y = this.y + N.bind.y;
      inkPath(b, this.x, y, this.x + this.f * this.level_.reach, y, k, true);
    }
    if (this.parting) this.pillar.line(b, this.road, this.went, this.t, this.g.env ? this.g.env.ink : 0);
    if (this.drop) {
      const k = clamp(this.drop.t / this.drop.T);
      inkPath(b, this.drop.x, 730, this.drop.x, 0, k, true);
      split(b, this.drop.x, 0, 230, k);
    }
    for (const q of this.rains || []) {
      if (q.t < 0) {
        const k = clamp(1 + q.t / 0.68);
        inkPath(b, q.x, 720, q.x, 0, k, true);
        split(b, q.x, 0, 110, k);
      } else {
        const k = E.out(clamp(q.t / 0.1)),
          up = q.torn ? 1 : E.io(clamp((q.t - 0.66) / 0.26));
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
          if (!this.hemTaken && q.t >= 0.16 && q.t < 0.66) {
            mark(b, 'ore', q.x, 108, 126, 24, 0.01, 1, 0.53);
            mark(b, 'knot', q.x, 109, 38, 39, -0.12, 1, 0.21);
          }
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
          inkPath(b, x, 110, x + Math.cos(a) * 560, 110 + Math.sin(a) * 560, k * k, true);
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
