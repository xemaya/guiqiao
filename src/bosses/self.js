// 另一只蝶: her own moves, turned round. His roads are red. A road of hers laid across one of his cuts it.
import { split } from '../drawings/strikes.js';
import { clamp, lerp, damp, hyp, PI, E, rnd, sign, pick, segDist, inHull, hull } from '../util.js';
import { Figure } from '../figure.js';
import { MOVES } from '../moves.js';
import { Moth } from '../hazards.js';
import { M, STRIDE } from '../batch.js';
import { WARN } from '../boss.js';
import { turn } from '../gap.js';
import { Keeper } from './pillar.js';
import { shatter, centre } from '../slice.js';
import { stamp, frameOf } from '../figure.js';

const RED = [1, 0.1, 0.05, 1],
  PALE = [1, 0.9, 0.72, 1];
const SH = [
    [0.12, 'sh1', { sy: 0.94, x: 6 }, {}],
    [2, 'sh1', {}, { x: -5 }, E.lin],
  ],
  CK = [
    [0.05, 'sh2', { sy: 0.9 }, {}],
    [2, 'sh2', {}, {}],
  ],
  UP = [[0.24, 'sh2', {}, { sy: 1.04 }]];
const cross = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};

// his cuts: which painting, when it bites, how long it lasts, the box, the damage, the arc
const CUT = {
  a1: { fr: 'cut', t0: 0.05, w: 0.2, box: [104, 92, 104, 60], d: 9, fx: [2.3, -1.35, 0.78, 178], v: 560 },
  a2: { fr: 'spin', t0: 0.05, w: 0.2, box: [70, 96, 136, 50], d: 9, fx: [-2.6, 2.6, 0.32, 200], v: 380 },
  a3: { fr: 'cut', t0: 0.06, w: 0.24, box: [110, 88, 124, 56], d: 11, fx: [3.5, -0.7, 0.5, 206], v: 760 },
  a4: { fr: 'cut', t0: 0.1, w: 0.5, box: [124, 90, 134, 90], d: 17, fx: [2.7, -1.3, 1, 232], v: 1150 },
};

const N = {
  hp: 3700,
  need: 17,
  turn: [0.66, 0.33],
  slow: [1, 0.9, 0.8],
  rest: [0.75, 0.55, 0.42],
  moves: [
    ['combo', 'pass', 'drop', 'moths'],
    ['combo', 'pass', 'behind', 'moths', 'drop'],
    ['pass', 'behind', 'combo', 'moths', 'drop'],
  ],
  combo: { wind: { first: 0.46, then: 0.1, last: 0.4 } }, // the four cuts of CUT
  moths: { n: [5, 7, 9], wind: 0.55, d: 9, v: 470 },
  // home: how long his blade takes to go home; click: what it costs her to be on his roads, or inside them, when it does
  pass: { n: [[1, 2], [3], [3]], wind: { first: 0.62, then: 0.38 }, d: 9, home: [0.95, 0.85, 0.78], click: 21 },
  drop: { wind: 0.26, d: 15, wave: 10 },
  behind: { gone: 0.62, wind: { first: 0.46, then: 0.34 } },
  // 空鞘: he knows her sheath: it is his own. Seams along his line he has already drawn himself. Lay one across his roads before his blade is home
  // and there is nothing left for it to close on; then he stands there with an empty scabbard
  guard: {
    n: 1,
    through: 0.3,
    open: 4.6,
    worth: 1.5,
    tell: { k: [['W', 'K'], '斜穿他的红路，再归鞘'], big: '他会你会的' },
  },
  slant: 0.3, // how far across it has to lie, radians; a little short still counts, by `reach` at either end
  reach: 44,
  stall: 0.3, // and every road she cuts holds his blade up that much longer
  red: 0.5, // while he has not been emptied, how often he draws his roads
};

export class Self extends Keeper {
  static is = {
    name: '另一只',
    ages: ['一', '二', '三'],
    turn: N.turn,
    moves: {
      combo: ['四刀', '白'],
      pass: ['红路收刀', '红'],
      drop: ['落刺', '地'],
      moths: ['放蛾', '弹'],
      behind: ['化蝶到背后', '白', 2],
    },
  };

  // n: his numbers. Whoever is made after him brings his own (ying.js)
  constructor(g, o, n = N) {
    super(g, { name: '另一只', hp: n.hp, w: 26, h: 178, need: n.need, ...o }, n.guard);
    this.N = n;
    this.turns = n.turn;
    this.rig = new Figure('boss', 'self', { scale: 0.98, hip: 82, first: 'stand' });
    this.roads = [];
    this.f = -1;
    this.home = null;
    this.mid = (o.lock[0] + o.lock[1]) / 2;
    this.st = 'intro';
    this.fr = null;
    this.runT = 0;
    this.vanish = 0;
    this.rig.update(0.001, this.x, this.y, -1, 'stand');
    this.run(this.enter());
  }

  *enter() {
    const g = this.g,
      p = g.player;
    g.player.ctl = false;
    g.cam.look = [this.mid, 0.6];
    yield 0.6; // it does whatever she does
    this.fr = null;
    this.tick = (dt) => {
      this.x = damp(this.x, this.mid + 230, 1.6, dt);
      this.vx = -90;
    };
    yield 1.3;
    this.tick = null;
    this.vx = 0;
    if (!g.tries) yield* this.talk(this.script.in);
    this.rig.play('sheath', SH);
    p.rig.play('sheath', MOVES.sheath);
    g.sfx('sheath');
    yield 0.55;
    g.sfx('click');
    this.rig.play('draw', CK);
    p.rig.play('draw', MOVES.click);
    g.ui.chapter('蝶', '', 2200);
    g.sfx('gong');
    yield 1.1;
    this.rig.play('draw', UP);
    p.rig.play('draw', MOVES.draw);
    yield 0.4;
    g.cam.look = null;
    g.player.ctl = true;
    this.st = 'fight';
    this.next(0.5);
  }

  next(w) {
    this.halt();
    this.st = 'fight';
    this.run(this.think(w));
  }

  *think(w) {
    const g = this.g,
      k = this.by(this.N.slow);
    this.rig.stop();
    this.fr = null;
    const want = rnd(220, 340);
    this.tick = (dt) => {
      const dx = g.player.x - this.x,
        d = Math.abs(dx);
      this.f = sign(dx || 1);
      const v = d > want + 40 ? this.f : d < want - 60 ? -this.f * 0.6 : 0;
      this.vx = damp(this.vx, v * 460, 7, dt);
    };
    yield w * k;
    this.tick = null;
    if (g.player.dead) {
      this.next(1);
      return;
    }
    const set = this.by(this.N.moves).filter((s) => s !== this.last && (s === 'pass' || s !== this.last2));
    const m = this.force || (this.left > 0 && set.includes('pass') && rnd() < this.N.red ? 'pass' : pick(set));
    this.force = null;
    this.last2 = this.last;
    this.last = m;
    yield* this[m](k);
    this.next(this.by(this.N.rest));
  }

  *blade(n, k, first) {
    const g = this.g,
      c = CUT[n],
      f = this.f;
    if (first) {
      this.rig.play('w', [
        [0.12, 'wind', { x: 4 }, { x: -14 }],
        [first, 'wind', { x: -14 }, { x: -26, r: 0.05 }],
      ]);
      this.vx = 0;
      this.warnWhite(0.3 + c.t0);
      yield Math.max(0.02, first - 0.3);
      g.sfx('glint');
      const t = this.rig.j.tip;
      g.combat.signal(this, false, 0.3 + c.t0);
      g.fx.glint(t[0], t[1], PALE, 1.3, true);
      yield 0.3;
    }
    this.rig.play(n, [
      [0.08, c.fr, { sx: 1.26, sy: 0.92, x: 34 }, { x: 10 }],
      [1, c.fr, { x: 10 }, { x: 2 }],
    ]);
    this.vx = f * c.v;
    g.sfx('swing', n === 'a4' ? 2 : 0);
    yield c.t0;
    this.arc(18, 92, 84, c.fx[3], { a0: c.fx[0], a1: c.fx[1], sq: c.fx[2], c: [1, 0.42, 0.26, 1], life: 0.2 });
    let done = 0,
      t = 0;
    this.tick = (dt) => {
      t += dt;
      this.vx = damp(this.vx, 0, 10, dt);
      if (
        t < 0.1 &&
        !done &&
        this.strike([this.x + f * c.box[0], this.y + c.box[1], c.box[2], c.box[3] - 40], c.d, false)
      )
        done = 1;
    };
    yield c.w * k;
    this.tick = null;
  }

  *combo(k) {
    const g = this.g;
    yield* this.close(150);
    for (const n of ['a1', 'a2', 'a3', 'a4']) {
      this.f = sign(g.player.x - this.x || 1);
      yield* this.blade(
        n,
        k,
        n === 'a1' ? this.N.combo.wind.first * k : n === 'a4' ? this.N.combo.wind.last : this.N.combo.wind.then,
      );
    }
    yield 0.4;
  }

  // his butterflies. Cut them and they change sides
  *moths(k) {
    const g = this.g,
      n = this.by(this.N.moths.n);
    this.ground = false;
    this.float = true;
    this.vy = 0;
    const x0 = this.x - this.f * 160,
      y0 = 230;
    this.fr = 'hover';
    this.mod = null;
    g.sfx('flap');
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      this.x = damp(this.x, clamp(x0, this.lock[0] + 60, this.lock[1] - 60), 4, dt);
      this.y = damp(this.y, y0 + Math.sin(t * 5) * 10, 5, dt);
      this.vx = 0;
      this.f = sign(g.player.x - this.x || 1);
    };
    yield this.N.moths.wind * k;
    g.sfx('glint');
    const j = this.rig.j.head;
    g.fx.glint(j[0], j[1] - 40, RED, 1.7);
    yield 0.22;
    for (let i = 0; i < n; i++) {
      const a = PI / 2 + (i - (n - 1) / 2) * 0.5;
      g.haz.push(new Moth(this.x, this.y + 96, a, this.N.moths.v, this.N.moths.d, this, { turn: 2.5, life: 3.6 }));
      g.sfx('wing', i % 4);
      yield 0.07;
    }
    yield 0.7 * k;
    this.float = false;
    this.tick = null;
    this.fr = null;
    for (let i = 0; i < 14 && !this.ground; i++) yield 0.05;
  }

  *close(d) {
    const g = this.g;
    let t = 0;
    this.fr = null;
    this.tick = (dt) => {
      t += dt;
      const dx = g.player.x - this.x;
      this.f = sign(dx || 1);
      this.vx = damp(this.vx, Math.abs(dx) > d ? this.f * 720 : 0, 9, dt);
    };
    while (t < 0.9 && Math.abs(g.player.x - this.x) > d + 20) yield 0.04;
    this.tick = null;
    this.vx = 0;
  }

  // 穿 ×n, then the blade goes home. Step off his roads, cut them, or be inside when it clicks.
  *pass(k) {
    const g = this.g,
      p = g.player,
      C = this.by(this.N.pass.n),
      n = C.length > 1 ? pick(C) : C[0];
    this.torn = 0;
    this.ground = this.y <= 1;
    for (let i = 0; i < n; i++) {
      this.f = sign(p.x - this.x || 1);
      this.rig.play('w', [
        [0.12, 'wind', { sy: 0.96 }, { sy: 0.88, sx: 1.05, x: -8 }],
        [2, 'wind', { sy: 0.88, sx: 1.05, x: -8 }, { sy: 0.84, sx: 1.07, x: -18 }],
      ]);
      this.aim = { t: 0, T: (i ? this.N.pass.wind.then : this.N.pass.wind.first) * k };
      const A = this.aim;
      this.vx = 0;
      this.vy = 0;
      this.float = true;
      this.tick = (dt) => {
        A.t += dt;
        if (A.t < A.T - 0.12) {
          const dx = p.x - this.x,
            dy = p.cy - this.cy,
            d = hyp(dx, dy) || 1;
          A.d = [dx / d, dy / d];
          A.l = Math.min(d + 210, 760);
        }
      };
      yield* this.lead(A.T, true);
      this.aim = null;
      const a = [this.x, this.cy],
        [dx, dy] = A.d,
        an = Math.atan2(dy, Math.abs(dx));
      this.rig.play('dash', [
        [0.06, 'dash', { sx: 1.3, sy: 0.8, r: an }, { r: an }],
        [1, 'dash', { r: an }, { r: an }],
      ]);
      g.sfx('dash', 2);
      let go = 0,
        hit = 0;
      const L = A.l;
      this.tick = (dt) => {
        const s = Math.min((L / 0.15) * dt, L - go);
        go += s;
        this.x = clamp(this.x + dx * s, this.lock[0] + 30, this.lock[1] - 30);
        this.y = clamp(this.y + dy * s, 0, 560);
        this.gt = (this.gt || 0) - dt;
        if (this.gt <= 0) {
          this.gt = 0.022;
          this.snapG = 1;
        }
        if (!hit && hyp(p.x - this.x, (p.cy - this.cy) * 0.6) < 40) {
          hit = 1;
          p.hurt(this.N.pass.d, sign(dx), this, true);
        }
      };
      yield 0.16;
      this.tick = null;
      this.roads.push({ a, b: [this.x, this.cy], t: 0, sd: rnd(9) });
      g.sfx('seam', i + 1);
      yield 0.06 * k;
    }
    yield* this.shut(n, k);
  }

  // the blade goes home on n roads: so long she has to lay hers across half of them
  *shut(n, k) {
    const g = this.g;
    this.fr = null;
    this.rig.play('sheath', SH);
    g.sfx('sheath');
    this.home = { t: 0, T: this.by(this.N.pass.home) };
    const H = this.home;
    this.tick = (dt) => {
      H.t += dt;
      if (this.torn >= n / 2) H.off = 1; // half of them gone: the ring does not close
    };
    while (H.t < H.T) {
      yield 0.04;
      if (H.off) {
        this.fizzle();
        yield 9; // never comes back here: he has been halted. To return would be to go on with the next move
      }
    }
    this.home = null;
    this.tick = null;
    this.float = false;
    this.ground = false;
    this.clickNow();
    yield 0.5;
    this.rig.play('draw', UP);
    yield 0.3 * k;
  }

  clickNow() {
    const g = this.g,
      p = g.player,
      R = this.roads;
    this.roads = [];
    this.rig.play('click', CK);
    g.sfx('click', 1);
    g.v.flash = 0.3;
    g.shake(10);
    this.cutFx = { t: 0, R, H: null };
    let hit = R.some(
      (s) =>
        segDist(p.x, p.cy, s.a[0], s.a[1], s.b[0], s.b[1]) < 42 ||
        segDist(p.x, p.cy - 40, s.a[0], s.a[1], s.b[0], s.b[1]) < 30,
    );
    if (R.length > 2) {
      const h = hull(R.flatMap((s) => [s.a, s.b]));
      this.cutFx.H = h;
      if (h.length > 2 && inHull(h, p.x, p.cy, 10)) hit = true;
    }
    for (const s of R) {
      const a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
      for (let i = 0; i < 4; i++)
        g.fx.spark(lerp(s.a[0], s.b[0], rnd()), lerp(s.a[1], s.b[1], rnd()), a, 4, RED, 900, 0.3);
    }
    if (hit) p.hurt(this.N.pass.click, p.f * -1, this, true);
  }

  fizzle() {
    const g = this.g;
    this.home = null;
    this.tick = null;
    this.float = false;
    this.ground = false;
    g.popAt(this.x, this.y + 230, '空鞘', { size: 9, color: '#0b0a0c', life: 900 });
    this.wear(1);
  }

  // what he answers with
  get answer() {
    return 'pass';
  }

  ages(ph) {
    this.phase = ph;
    this.force = this.answer;
    this.bark(this.script['p' + ph]);
  }

  // she has closed her blade on him while his own was free: he answers with a road
  onCut(n, lines, ins, gold, L) {
    const shut = !this.open && this.st === 'fight' && !this.home && !this.roads.length;
    const r = super.onCut(n, lines, ins, gold, L);
    if (shut && !this.over && this.st === 'fight' && this.last !== this.answer) this.force = this.answer;
    return r;
  }

  crossed(s) {
    super.crossed(s);
    // a new road of hers
    const g = this.g,
      a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]),
      c = Math.cos(a) * this.N.reach,
      d = Math.sin(a) * this.N.reach,
      A = [s.a[0] - c, s.a[1] - d],
      B = [s.b[0] + c, s.b[1] + d];
    let n = 0;
    this.roads = this.roads.filter((r) => {
      const t = Math.atan2(r.b[1] - r.a[1], r.b[0] - r.a[0]);
      if (turn(a, t) < this.N.slant || !cross(A, B, r.a, r.b)) return true;
      n++;
      const m = [(r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2];
      g.fx.petals(m[0], m[1], 14, RED, 420, 0.5);
      g.fx.spark(m[0], m[1], 0, 14, RED, 900, 3);
      g.player.gain(1);
      return false;
    });
    if (n) {
      g.sfx('clang');
      g.stop(0.06);
      g.shake(6);
      this.poise += n;
      this.torn += n;
      if (this.home) this.home.T += this.N.stall * n;
    }
  }

  *drop(k) {
    const g = this.g,
      p = g.player;
    this.f = sign(p.x - this.x || 1);
    this.rig.play('c', [[0.2, 'wind', {}, { sy: 0.8, sx: 1.08 }]]);
    yield 0.18;
    g.sfx('jump');
    this.ground = false;
    this.vy = 1250;
    this.vx = clamp((p.x - this.x) / 0.5, -800, 800);
    this.rig.play('up', [
      [0.12, 'hover', { sy: 1.24, sx: 0.84 }, {}],
      [2, 'hover', {}, {}],
    ]);
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      if (t > 0.38) {
        this.vy = 0;
        this.vx = damp(this.vx, 0, 12, dt);
      }
    };
    yield 0.44;
    this.mark = { x: this.x, t: 0, T: this.N.drop.wind * k };
    this.rig.play('plunge', [
      [0.1, 'plunge', { sy: 0.9 }, { y: 14 }],
      [2, 'plunge', { y: 14 }, { y: 16 }],
    ]);
    const J = this.rig.j.tip;
    g.combat.signal(this, true, this.mark.T);
    g.fx.glint(J[0], J[1], RED, 1, true);
    g.sfx('glint');
    yield this.mark.T;
    this.tick = null;
    this.mark = null;
    this.vy = -2300;
    this.landing = 1;
    for (let i = 0; i < 12 && !this.ground; i++) yield 0.04;
    yield 0.42;
  }

  onLand() {
    if (!this.landing) return;
    this.landing = 0;
    const g = this.g;
    this.vx = 0;
    g.sfx('slam');
    g.shake(13, 0, -10);
    this.rig.play('land', [
      [0.08, 'sh2', { sy: 0.74, sx: 1.18 }, {}],
      [0.3, 'sh2', {}, {}],
    ]);
    g.fx.impact(this.x, this.y, 190);
    g.fx.dust(this.x, this.y, 12, 0);
    this.strike([this.x, this.y + 40, 140, 50], this.N.drop.d, true);
    g.wave(this.x + 50, this.y, 1, this.N.drop.wave);
    g.wave(this.x - 50, this.y, -1, this.N.drop.wave);
  }

  // into butterflies, and out again behind her
  *behind(k) {
    const g = this.g,
      p = g.player;
    this.scatter();
    this.vanish = 1;
    this.hidden = true;
    yield this.N.behind.gone * k;
    const s = -p.f;
    this.x = clamp(p.x + s * 160, this.lock[0] + 40, this.lock[1] - 40);
    this.y = 0;
    this.f = sign(p.x - this.x || 1);
    this.vanish = 0;
    this.hidden = false;
    this.rig.fresh = true;
    g.fx.petals(this.x, 90, 10, RED, 240, 0.5);
    yield* this.blade('a3', k, this.N.behind.wind.first * k);
    yield* this.blade('a4', k, this.N.behind.wind.then);
    yield 0.3;
  }

  scatter() {
    const g = this.g;
    g.sfx('flap');
    for (let i = 0; i < 18; i++)
      g.fx.fly(this.x + rnd(-22, 22), this.y + rnd(10, 140), {
        c: [1, 0.12, 0.06, 1],
        size: rnd(10, 19),
        life: rnd(0.6, 1.5),
      });
  }

  onBreak() {
    this.aim = this.home = this.mark = null;
    this.float = false;
    this.roads = [];
    this.vanish = 0;
    this.hidden = false;
    this.ground = false;
    this.rig.stop();
    this.fr = null;
    this.mod = null;
  }

  finish() {
    if (this.over) return;
    const g = this.g;
    this.over = true;
    this.halt();
    this.onBreak();
    this.st = 'end';
    g.haz = [];
    g.slow = 1.6;
    g.stop(0.25);
    g.shake(20);
    g.sfx('gong');
    g.arena = null;
    this.run(this.last_());
  }

  // both blades go home on the same beat, and one of the two is cut. After that the keys move the other one
  *last_() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    p.hp = p.maxHp;
    g.snd.duck(true);
    this.vx = 0;
    this.rig.stop();
    this.fr = 'down';
    this.mod = null;
    g.cam.look = [(this.x + p.x) / 2, 0.8];
    for (const w of g.words.list) w.out = 1;
    yield 1.5;
    this.fr = 'stand';
    let sd = sign(this.x - p.x || 1);
    if (sd < 0 && p.x < g.level.x1 - 2200) sd = 1;
    const to = p.x + sd * 330;
    this.f = -sd;
    p.f = sd;
    this.tick = (dt) => {
      this.x = damp(this.x, to, 3.4, dt);
      this.mod = { r: clamp((to - this.x) * -0.0006 * this.f, -0.2, 0.2) };
      g.cam.look = [(this.x + p.x) / 2, 0.8];
    };
    yield 1.5;
    this.tick = null;
    this.mod = null;
    p.atk = null;
    p.st = 'idle';
    yield* this.talk(this.script.out);
    this.rig.play('sheath', SH);
    p.rig.play('sheath', MOVES.sheath);
    g.sfx('sheath');
    yield 0.85;
    g.sfx('click', 3);
    g.v.flash = 1;
    g.v.ink = 0;
    g.shake(12);
    this.rig.play('click', CK);
    p.rig.play('click', [[9, 'sh2', {}, {}]]);
    if (g.fast && !g.slowTalk) {
      yield 1;
      g.flow.ending();
      return;
    }
    yield 1.5;
    this.undo(p);
    yield 2.6;
    g.words.write(this.script.end.replace('。', '。|'), this.x, { p: 0.9, size: 60, top: 480 });
    yield 3.4;
    this.rig.stop();
    this.fr = null;
    g.cam.look = null;
    this.f = 1;
    this.mine = true;
    g.bossFoe = this;
    const m = this.maskAt,
      D = Math.max(this.x, m) + 620,
      end = g.level.x1,
      dx = (this.deskAt = Math.min(D, end - 210));
    g.level.props.push({ n: 'desk', x: dx + 40, p: 1, w: 330, y: -8, sway: 0, glow: 0.5 });
    let t = 0,
      told = 0;
    while (this.maskOn) {
      yield 0.03;
      t += 0.03;
      const near = Math.abs(this.x - m) < 96;
      g.hintNow = near ? { k: [['J'], '捡起来'] } : t > 1.6 ? { k: [[this.x > m ? 'A' : 'D']] } : null;
      if (near && !told) {
        told = 1;
        g.words.write(g.dream.words.scribe.him, m + 120, { p: 0.9, size: 60, top: 440 });
      }
      if (near && this.grab) break;
      this.grab = false;
    }
    this.grab = false;
    g.hintNow = null;
    this.mine = false;
    this.vx = 0;
    this.fr = 'down';
    g.sfx('mask');
    yield 0.7;
    this.maskOn = false;
    g.words.write(g.dream.words.scribe.mask, m + 170, { p: 0.9, size: 60, top: 486 });
    yield 0.9;
    this.fr = null;
    this.mine = true;
    this.f = 1;
    told = 0;
    t = 0;
    while (Math.abs(this.x - dx) > 46) {
      yield 0.03;
      t += 0.03;
      g.hintNow = t > 3 && this.x < dx - 200 ? { k: [['D']] } : null;
      if (!told && t > 1.4) {
        told = 1;
        g.words.write(g.dream.words.scribe.sit, dx - 60, { p: 0.92, size: 70, top: 480 });
      }
    }
    g.hintNow = null;
    this.mine = false;
    this.vx = 0;
    this.fr = 'down';
    g.sfx('wood');
    yield 1.5;
    g.flow.ending();
  }

  // she comes apart into ink; the mask is left, and her butterflies go up
  undo(p) {
    const g = this.g,
      o = p.own;
    o.reset();
    p.rig.draw(o);
    const v = o.copy(0, o.n),
      L = [
        [p.x, p.cy + 30, 0.4],
        [p.x, p.cy - 10, -0.6],
        [p.x, p.cy + 6, 1.3],
        [p.x, p.cy + 50, -0.2],
      ];
    g.sfx('split');
    for (const q of shatter(v, L, 8)) {
      const [ox, oy] = centre(q.v);
      g.fx.shed(q.v, {
        ox,
        oy,
        half: 8,
        wait: 0,
        hold: 0.5,
        slide: [q.sx * 20, q.sy * 16],
        vx: q.sx * 60 + rnd(-20, 20),
        vy: q.sy * 40 + rnd(40, 130),
        vr: rnd(-0.8, 0.8),
        g: 420,
        life: rnd(1.8, 2.6),
        fc: [0.02, 0.02, 0.03, 1],
      });
    }
    g.fx.ink(p.x, p.cy, 26, 260);
    g.fx.ink(p.x, p.y + 20, 14, 160);
    for (let i = 0; i < 12; i++)
      g.fx.fly(p.x + rnd(-30, 30), p.cy + rnd(-50, 60), { vy: rnd(120, 420), life: rnd(2.4, 4.4), size: rnd(11, 19) });
    p.hide = true;
    this.maskAt = p.x;
    this.maskOn = true;
    this.mk = { y: p.cy + 62, v: 160, r: 0, n: 0 };
    g.words.write(g.dream.words.scribe.fall, p.x - 130, { p: 0.9, size: 60, top: 450 });
  }

  // afterwards the keys are his
  key(k) {
    if (!this.mk) return false;
    if (k !== 'jump' && k !== 'u') this.grab = true;
    return true;
  }

  walk(dt) {
    // slow, and he cannot do anything else
    const g = this.g,
      I = g.input,
      ax = I.x;
    this.vx = damp(this.vx, ax * 205, 7, dt);
    if (ax) this.f = sign(ax);
    this.x = clamp(this.x + this.vx * dt, g.level.x1 - 2500, g.level.x1 - 80);
    const s = Math.abs(this.vx) / 205;
    this.runT += dt * Math.abs(this.vx) * 0.026;
    const k = Math.floor(this.runT / PI);
    if (k !== this.stepK) {
      this.stepK = k;
      if (s > 0.2) g.sfx('step');
    }
    return {
      y: Math.abs(Math.sin(this.runT)) * 5 * s,
      r: (Math.sin(this.runT) * 0.018 - 0.03) * s,
      k: Math.sin(this.runT) * 0.02 * s,
      x: 0,
    };
  }

  update(dt) {
    const g = this.g,
      r = this.rig;
    if (this.over) {
      this.t += dt;
      this.drive(dt);
      const K = this.mk;
      if (K && K.y > 3) {
        K.v -= 1500 * dt;
        K.y += K.v * dt;
        K.r += dt * 5;
        if (K.y < 3) {
          if (K.n++ < 2) {
            K.y = 3.01;
            K.v = 190 / K.n;
            g.sfx('mask');
          } else {
            K.y = 3;
            K.r = 0;
          }
        }
      }
      if (this.over && this.y > 0) this.fallTo(dt, 2900);
      const m = this.mine ? this.walk(dt) : this.mod;
      if (this.mk) {
        const p = g.player;
        p.x = this.x;
        p.y = 0;
        p.f = this.f;
        p.vx = this.vx;
      }
      if (r.move && r.done && r.move !== 'sheath' && r.move !== 'click') r.stop();
      r.air = false;
      r.heat = 0;
      r.hot = damp(r.hot || 0, 0, 6, dt);
      r.update(dt, this.x, this.y, this.f, this.fr || 'stand', m, 16);
      return;
    }
    this.base(dt);
    for (const s of this.roads) s.t += dt;
    if (this.cutFx && (this.cutFx.t += dt) > 0.42) this.cutFx = null;
    if (this.st === 'stun') {
      this.stunT -= dt;
      this.vx = damp(this.vx, 0, 8, dt);
      this.rig.stop();
      this.fr = this.off ? 'hurt' : 'down';
      this.mod = { r: Math.sin(this.t * 9) * 0.015 };
      if (this.stunT <= 0) {
        if (!this.off) this.recover();
        this.next(0.25);
      }
    } else this.drive(dt);
    const ph = this.st === 'fight' && !this.roads.length && this.rise(this.N.turn);
    if (ph) this.ages(ph);
    if (r.move && r.done && r.move !== 'sheath' && r.move !== 'click') r.stop();
    this.x = clamp(this.x, this.lock[0] + 20, this.lock[1] - 20);
    if (!this.float) this.fallTo(dt, this.ground ? 0 : 2900);
    else this.x += this.vx * dt;
    let q = this.fr,
      m = this.mod;
    r.air = !this.ground;
    if (!q) {
      const s = Math.abs(this.vx) / 460;
      this.runT += dt * Math.abs(this.vx) * 0.013;
      if (!this.ground) q = 'hover';
      else if (s > 0.3) {
        q = 'run';
        m = {
          y: Math.abs(Math.sin(this.runT)) * 12,
          r: Math.sin(this.runT * 2) * 0.05,
          x: 0,
          sx: this.vx * this.f < 0 ? 0.94 : 1,
        };
      } else {
        q = 'stand';
        m = null;
      }
    }
    r.hot = damp(r.hot || 0, 0, 6, dt);
    r.heat = 0;
    r.update(dt, this.x, this.y, this.f, q, m, 24);
  }

  draw(b) {
    if (this.maskOn) {
      const q = frameOf('foes', 'mask'),
        K = this.mk,
        c = Math.cos(K.r),
        n = Math.sin(K.r);
      stamp(
        b,
        'foes',
        'mask',
        (x, y) => {
          const u = (x - 115) * 0.26,
            v = (q.o[1] - y) * 0.26;
          return [this.maskAt + u * c - v * n, K.y + u * n + v * c];
        },
        { tint: [1, 1, 1, 1] },
      );
    }
    if (this.vanish) return;
    this.own.reset();
    if (this.fr === 'hover' && this.float) this.own.glow(this.x, this.y + 100, 210, RED, 0.3);
    this.rig.draw(this.own);
    const n = this.own.n * STRIDE;
    if (this.snapG) {
      this.snapG = 0;
      this.g.fx.ghost(this.own.d.slice(0, n), [1, 0.15, 0.08], 0.24);
    }
    b.d.set(this.own.d.subarray(0, n), b.n * STRIDE);
    b.n += this.own.n;
  }

  overlay(b) {
    this.pips(b);
    this.ring(b);
    const t = this.g.t;
    if (this.aim && this.aim.d) {
      const A = this.aim,
        k = clamp(A.t / A.T);
      b.seam(this.x, this.cy, this.x + A.d[0] * A.l, this.cy + A.d[1] * A.l, lerp(2, 6, k), WARN(true, k), M.AIM, 0);
    }
    if (this.mark) {
      b.seam(this.x, 0, this.x, this.y + 60, 6, [1, 0.12, 0.05, 0.7], M.AIM, 0);
      split(b, this.x, 0, 270, clamp(this.mark.t / this.mark.T));
    }
    const hot = this.home ? clamp(this.home.t / this.home.T) : 0;
    for (const s of this.roads) {
      this.g.painter.under(b, s, 1 + hot * 0.7, [0.32, 0, 0.012, 1]);
      b.seam(
        s.a[0],
        s.a[1],
        s.b[0],
        s.b[1],
        10 + hot * 9 + Math.sin(t * 40) * hot * 3,
        [1, 0.1, 0.04, 0.95],
        M.AIM,
        0.4 + hot * 2,
        1,
        s.sd,
      );
      this.g.fx.butterfly(b, s.b[0], s.b[1] + 8, 13, t * 5 + s.sd, 0.4, RED, 1);
    }
    if (this.cutFx) {
      const q = this.cutFx,
        k = clamp(q.t / 0.07),
        o = 1 - clamp((q.t - 0.12) / 0.3);
      for (const s of q.R) {
        const dx = s.b[0] - s.a[0],
          dy = s.b[1] - s.a[1],
          l = hyp(dx, dy) || 1;
        b.seam(
          s.a[0] - (dx / l) * 80,
          s.a[1] - (dy / l) * 80,
          s.b[0] + (dx / l) * 80,
          s.b[1] + (dy / l) * 80,
          26 * o,
          [1, 0.12, 0.05, o],
          M.BEAM,
          3 * o,
          E.out(k),
          s.sd,
        );
      }
    }
  }
}
