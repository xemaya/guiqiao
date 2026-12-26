// 七窍魔, 浑沌: an old god under the ground who never had a face and never missed one. Somebody meant well and chiselled seven holes in him; somebody else drove a bronze nail into each, and the whole dream lives on his breath. He is not wicked. It hurts.
// What he asks: nothing new. Each hole has one thing it does, and each of them is something she has met before. Answer it, and there is gold in the nail for three seconds: go through along it (K). The mark stays, and that hole is quiet from then on.
// With seven marks he stops, and waits for one sheath. There is no hurry any more. A blade on his body does him nothing, neither way.
import { chance, clamp, damp, E, hash, hex, hyp, lerp, PI, rnd, segDist, sign, TAU } from '../util.js';
import { Batch, M, STRIDE } from '../batch.js';
import { Foe } from '../foes/foe.js';
import { gapOf, joint, turn } from '../gap.js';
import { hard } from '../heavy.js';
import { Ring } from '../hazards.js';
import { Surge } from '../surge.js';
import { Keeper } from './pillar.js';

const N = {
  name: '七窍魔',
  own: '浑沌',
  w: 210,
  h: 300,
  rest: 1.3, // between two of his moves; for every two nails she has been through 0.2 less
  less: 0.2,
  mercy: 2, // so often the same hole for nothing, and from then on it pushes the nail out by itself
  knocks: 3, // cuts on the head of a nail that shines: that will do as well. Anywhere else on him they count for half; a seam through him for one and a half
  shine: 3, // so long the gold is there
  len: 128,
  from: [4, 2], // who has got so far begins there the next time
  drift: 46,
  huan: { wind: 1.0, d: 13, v: 560, near: 360, far: 620 },
  bi: { wind: 0.8, d: 15, reach: 190, stuck: 4.6 },
  shell: { n: 3 },
  xi: { wind: 1.5, then: 0.6, d: 16, pull: 330, w: 92, nose: 150 },
  lang: { wind: 0.9, then: 0.65, d: 13, v: 1050 },
  zhao: { wind: 0.7, d: 14, reach: 120 },
  shi: { wind: 1.0, d: 17, w: 40, slant: 0.3 },
  xiao: { wind: 1.0, d: 14, wide: 130, lift: 780, top: 350 },
};
// where each nail sits, from the middle of him; m: what that hole does; ask: after two failures, what the chapter it comes from said about it
const HOLES = [
  { k: '左耳', m: 'huan', x: -300, y: 178, ask: { k: [['音环到身前', ''], ['J'], '打回去'], big: '等它走到，再出刀' } },
  { k: '右耳', m: 'bi', x: 300, y: 178, ask: { k: [['J'], '轻三下', ['S', 'J'], '按住，压满'], big: '刀痕挂不住玉' } },
  { k: '左鼻', m: 'xi', x: -52, y: 138, ask: { k: [['红光', ''], '站到钉子前头，引它喷'], big: '引它过来' } },
  { k: '右鼻', m: 'lang', x: 52, y: 138, ask: { k: [['K', 'K'], '迎着两道浪'], big: '穿过去，再穿回来' } },
  { k: '左目', m: 'zhao', x: -138, y: 172, ask: { k: [['J'], '格开，再照着水里的钉子穿'], big: '看水里' } },
  { k: '右目', m: 'shi', x: 138, y: 214, ask: { k: [['S'], '或', ['W'], '加左右，再按', ['K']], big: '斜着穿过红线' } },
  { k: '口', m: 'xiao', x: 0, y: 72, up: 402, ask: { k: [['W'], '站进风里，上去了再', ['K']], big: '借它这口气' } },
];
const TELL = { k: [['J'], '先答它这一招，再', ['K'], '顺着钉上的金缝'], big: '它疼' },
  HOME = { k: [['L'], '归鞘'] },
  RED = [1, 0.13, 0.05, 1],
  PALE = [1, 0.93, 0.78, 1],
  GOLD = [1, 0.76, 0.34, 1],
  INK = [0.035, 0.035, 0.05, 1],
  WASH = [0.2, 0.215, 0.29, 1],
  RIM = [0.3, 0.34, 0.44, 1],
  BRONZE = hex(0xb07a3c),
  DARK = hex(0x3c2412),
  JADE = [0.7, 0.96, 0.86, 1];

export class Dun extends Keeper {
  static is = {
    name: '七窍魔',
    moves: {
      huan: ['左耳 音环', '白'],
      bi: ['右耳 石臂横扫', '白'],
      xi: ['左鼻 吸，再喷', '红'],
      lang: ['右鼻 两边来浪', '红'],
      zhao: ['左目 墨爪', '白'],
      shi: ['右目 视线', '红'],
      xiao: ['口 长啸', '红'],
    },
  };

  static got = 0; // how far she had come when she lost

  constructor(g, o) {
    super(g, { name: N.name, hp: 7, need: 1e9, w: N.w, h: N.h, ...o }, { n: 1, through: 0, open: 3, worth: 1 });
    this.noShadow = true;
    this.cells = 7; // of the bar
    this.poise = -1; // nothing wears him out
    this.stage = [o.lock[0], o.lock[1]];
    this.mid = (o.lock[0] + o.lock[1]) / 2;
    this.x = this.mid + 240;
    this.y = 0;
    this.f = -1;
    this.st = 'intro';
    this.own = new Batch(30000);
    this.nails = HOLES.map((q, i) => ({
      ...q,
      i,
      at: { x: q.x, y: q.y },
      done: false,
      lit: 0, // how much longer it shines
      glow: 0,
      miss: 0,
      ooze: 1,
      heal: 0,
      gap: Object.assign(gapOf(this, 0, 0, 0, N.len), { freeQi: true }),
    }));
    this.shell = N.shell.n;
    this.breath = rnd(9);
    this.rise = 0; // he throws his head back
    this.lean = 0;
    this.pain = 0;
    this.calm = 0;
    this.arm = null;
    this.jet = null;
    this.look_ = null;
    this.draught = 0;
    if (!g.tries) Dun.got = 0;
    const have = N.from.find((n) => Dun.got >= n) || 0;
    for (let i = 0; i < have; i++) this.nails[i].done = true;
    if (have > 1) this.shell = 0;
    this.place();
    this.run(this.enter());
  }

  get aside() {
    return 2; // roads go where the nails are, not where he is
  }

  get marks_() {
    return this.nails.filter((q) => q.done).length;
  }

  get lit() {
    return this.nails.find((q) => q.lit > 0 && !q.done) || null;
  }

  get gap() {
    if (this.parting) return this.road;
    const q = this.lit;
    return q && !this.over ? q.gap : null;
  }

  // the seven cells are all the life he has
  hurtBy() {}
  spent() {}
  stagger() {}

  onHit(a) {
    const g = this.g,
      p = g.player;
    if (this.over) return false;
    g.sfx(a.heavy ? 'hitBig' : 'hit');
    this.pain = Math.max(this.pain, a.heavy ? 0.5 : 0.25);
    g.fx.ink(p.x + p.f * 70, p.cy + rnd(-20, 30), 5, 260);
    // whoever cannot find the line can still knock it out
    const q = this.lit;
    if (q)
      this.knock(
        q,
        (a.heavy ? 2 : 1) * (Math.abs(q.gap.x - p.x - p.f * 60) < 170 && Math.abs(q.gap.y - p.cy) < 190 ? 1 : 0.5),
      );
    return true;
  }

  knock(q, k) {
    q.knock = (q.knock || 0) + k;
    this.g.fx.spark(...this.spot(q), rnd(TAU), 6, GOLD, 600, 0.3);
    if (q.knock >= N.knocks) this.score(q);
  }

  finish() {
    if (this.over || this.loose) return;
    for (const q of this.nails) q.done = true;
    this.run(this.apart());
  }

  onPass() {
    return true;
  }

  // whatever hangs in a nail is his, wherever it is
  crossed(s) {
    if (s.gap && s.gap.src === this) s.hits.add(this);
    const L = this.look_;
    if (L && !L.cut && this.st === 'fight') {
      const a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]),
        b = Math.atan2(L.y1 - L.y0, L.x1 - L.x0),
        mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2],
        near = [s.a, s.b, mid].some((c) => segDist(c[0], c[1], L.x0, L.y0, L.x1, L.y1) < 62);
      if (near && turn(a, b) > N.shi.slant) this.sever(mid);
    }
  }

  onCut(n, lines, ins, gold, L = []) {
    if (this.parting) return super.onCut(n, lines, ins, gold, L);
    this.marks.length = 0;
    this.pain = 0.4;
    if (this.lit) this.knock(this.lit, n * 1.5);
    return false;
  }

  onThread(p, gap) {
    this.went = 1;
    if (this.parting) return true;
    const q = this.nails.find((v) => v.gap === gap);
    if (q && q.lit > 0 && !q.done) this.score(q);
    return true;
  }

  // three times through whatever shines just now, and through nothing else
  onButterfly() {
    if (this.over || this.parting || this.st !== 'fight') return false;
    const q = this.lit;
    if (q) this.score(q);
    return true;
  }

  score(q) {
    const g = this.g,
      [x, y] = this.spot(q);
    q.done = true;
    q.lit = 0;
    Dun.got = Math.max(Dun.got, this.marks_);
    this.pain = 1;
    g.sfx('perfect');
    g.sfx('qing', Math.min(5, this.marks_ - 1));
    g.fx.ring(x, y, 150, GOLD, 2, 0.45);
    g.fx.spark(x, y, 0, 12, GOLD, 900, 0.4);
    g.fx.spark(x, y, PI, 12, GOLD, 900, 0.4);
    if (g.hintNow === TELL || g.hintNow === q.ask) g.hintNow = null;
    if (this.marks_ === 7) {
      // the seam she has just left is the first of the last
      this.halt();
      this.run(this.last());
    }
  }

  // she has answered it: gold in the nail
  won(q) {
    const g = this.g;
    if (q.done) return;
    q.lit = N.shine;
    this.draught = q.m === 'xiao' ? N.shine : this.draught;
    q.miss = 0;
    const [x, y] = this.spot(q);
    g.sfx('open');
    g.fx.glint(x, y, GOLD, 1.8);
    g.fx.ring(x, y, 120, GOLD, 1.6, 0.4);
  }

  spot(q) {
    return [q.gap.x, q.gap.y];
  }

  // where they all are at this moment
  place() {
    const b = Math.sin(this.breath) * (5 + this.pain * 5) * (1 - this.calm * 0.5);
    for (const q of this.nails) {
      const s = q.x / 300,
        y = q.m === 'xiao' ? lerp(q.y, q.up, E.io(clamp(this.rise))) : q.y + this.rise * 70;
      q.gap.x = this.x + q.at.x;
      q.gap.y = y + b * (1 - Math.abs(s) * 0.4) - this.lean * s * 62;
      q.gap.a = 0;
      q.gap.src = this;
    }
  }

  // ---- how it goes
  *enter() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    g.cam.look = [this.x - 120, 0.85, 60];
    yield 0.7;
    g.sfx('whale');
    this.pain = 1;
    g.shake(9);
    yield 1.6;
    g.ui.chapter(N.name, '', 2400);
    g.sfx('gong');
    yield 1.1;
    g.cam.look = null;
    p.ctl = true;
    this.st = 'fight';
    this.next(0.7);
  }

  next(w) {
    this.halt();
    this.st = 'fight';
    this.run(this.think(w));
  }

  // the holes that still hurt, one after the other; the one she has failed at comes round again
  *think(w) {
    const g = this.g,
      p = g.player;
    this.rest_();
    yield w;
    const left = this.nails.filter((q) => !q.done);
    if (!left.length) {
      yield* this.last();
      return;
    }
    const q = this.force
      ? this.nails.find((v) => v.m === this.force)
      : left.find((v) => v.i > (this.was ?? -1)) || left[0];
    this.force = null;
    this.was = q.i;
    this.answered = false;
    if (!this.told && !g.tries) g.hintNow = TELL;
    else if (q.miss >= 2) g.hintNow = q.ask;
    this.told = 1;
    this.move = q.m;
    yield* this[q.m](q);
    this.move = null;
    if (!this.answered && q.miss >= N.mercy - Math.min(1, g.tries || 0)) {
      this.yes(q);
      g.hintNow = TELL;
      q.miss = N.mercy;
    }
    if (this.answered) while (q.lit > 0) yield 0.03;
    if (!q.done) {
      q.miss++;
      // she knew what it wanted and was late: at once again. But not for ever
      if (this.answered && (q.late = (q.late || 0) + 1) % 3) this.was = q.i - 1;
    }
    if (g.hintNow === TELL || g.hintNow === q.ask) g.hintNow = null;
    this.next(p.dead ? 1 : Math.max(0.5, N.rest - N.less * Math.floor(this.marks_ / 2)));
  }

  rest_() {
    const g = this.g;
    this.arm = this.jet = this.look_ = null;
    this.tick = (dt) => {
      const p = g.player,
        to = clamp(p.x + 250, this.stage[0] + 620, this.stage[1] - 400);
      this.x += clamp(to - this.x, -N.drift * dt, N.drift * dt);
      this.rise = damp(this.rise, 0, 4, dt);
      this.lean = damp(this.lean, 0, 4, dt);
    };
  }

  yes(q) {
    if (this.answered) return;
    this.answered = true;
    this.won(q);
  }

  // the light of a hole, before what comes out of it
  *flash(q, T, red) {
    const g = this.g;
    yield Math.max(0.02, T - 0.34);
    const at = () => this.spot(q);
    g.combat.signal(this, red, 0.34, at);
    g.sfx('glint');
    g.fx.glint(...at(), red ? RED : PALE, 1.8);
    yield 0.34;
  }

  // 一 音环: it comes along the ground from him to her, and shows its own light
  *huan(q) {
    const g = this.g,
      p = g.player,
      B = N.huan;
    g.sfx('whale');
    this.swell = q.i;
    yield B.wind;
    this.swell = -1;
    const dir = sign(p.x - this.x || -1),
      [a, b] = this.stage;
    let x = p.x - dir * clamp(Math.abs(p.x - this.x), B.near, B.far),
      way = dir;
    if (x < a + 20 || x > b - 20) {
      way = -dir;
      x = p.x - way * B.near;
    }
    this.hum = new Ring(this, x, 0, way, B.v, B.d);
    this.hum.onParry = function () {
      this.back = true; // here anybody may send it home
      this.t = 0;
    };
    g.haz.push(this.hum);
    g.sfx('beng');
    g.fx.ring(x, 60, 150, PALE, 1.6, 0.4);
    const h = this.hum;
    for (let t = 0; t < 2.6 && !this.answered && g.haz.includes(h); t += 0.03) yield 0.03;
  }

  gotBack() {
    const g = this.g,
      q = this.nails[0];
    g.sfx('gong');
    g.shake(8);
    if (this.move === 'huan') this.yes(q);
  }

  // 二 石臂横扫: turned, the arm lies there, and he leans on it: the ear comes down. There is jade over it
  *bi(q) {
    const g = this.g,
      p = g.player,
      B = N.bi,
      s = sign(p.x - this.x || -1);
    this.arm = { x: this.x + s * 210, y: 250, s, t: 0, up: 1 };
    const A = this.arm;
    this.tick = (dt) => {
      A.t += dt;
      A.x = damp(A.x, p.x + s * 40, 7, dt);
      A.y = damp(A.y, 210, 6, dt);
    };
    yield Math.max(0.02, B.wind - 0.34);
    g.combat.signal(this, false, 0.34, () => [A.x, A.y]);
    g.sfx('glint');
    g.fx.glint(A.x, A.y, PALE, 1.8);
    yield 0.34;
    g.sfx('swing', 4);
    g.shake(8);
    let t = 0,
      met = null;
    this.f = s;
    this.tick = (dt) => {
      t += dt;
      A.y = damp(A.y, 66, 26, dt);
      A.x = damp(A.x, p.x - s * 20, 16, dt);
      if (t < 0.15 && !met) {
        this.sweeping = true;
        met = this.strike([A.x, 88, B.reach, 60], B.d, false);
        this.sweeping = false;
      }
    };
    yield 0.2;
    if (!this.parried) {
      yield 0.5;
      this.arm = null;
      return;
    }
    this.parried = false;
    // it lies there
    A.stuck = 1;
    g.sfx('slam');
    g.shake(12, 0, -8);
    g.fx.dust(A.x, 0, 14, 0);
    this.tick = (dt) => {
      A.y = damp(A.y, 40, 14, dt);
      this.lean = damp(this.lean, 1, 5, dt);
    };
    if (this.shell > 0) {
      const J = new Shell(g, { x: this.x, y: 0, of: this, q });
      g.foes.push(J);
      for (let u = 0; u < B.stuck && !J.gone; u += 0.03) yield 0.03;
      J.gone = true;
      if (this.shell > 0) return;
    }
    this.yes(q);
  }

  onParry() {
    if (this.sweeping) this.parried = true;
    if (this.move === 'zhao') this.turned = true;
    this.pain = 0.6;
    this.g.shake(6);
  }

  // 三 吸，再喷: he draws her in under his nose; where she stands is where it goes. In front of the nail he washes it bare himself
  *xi(q) {
    const g = this.g,
      p = g.player,
      B = N.xi;
    g.sfx('breath');
    let t = 0;
    this.sniff = 1;
    this.tick = (dt) => {
      t += dt;
      const [x] = this.spot(q),
        d = x - p.x;
      if (p.st !== 'dash' && !p.path && p.ctl && Math.abs(d) > 24)
        p.x += clamp(d * 3, -B.pull, B.pull) * dt * clamp(t * 2) * (Math.abs(d) < 900 ? 1 : 0);
      if (chance(dt * 40)) this.whiff(x, -1);
    };
    yield B.wind;
    this.sniff = 0;
    const [nx, ny] = this.spot(q),
      J = (this.jet = { x: p.x, k: 0, t: 0, nx, ny });
    this.tick = (dt) => {
      J.t += dt;
      if (J.t < B.then - 0.36) J.x = damp(J.x, p.x, 14, dt);
    };
    yield* this.flash(q, B.then, true);
    g.sfx('splash');
    g.sfx('roar');
    g.shake(12);
    if (Math.abs(J.x - nx) < B.nose) this.yes(q);
    let met = 0;
    this.tick = (dt) => {
      J.k += dt;
      if (J.k < 0.24 && !met && Math.abs(p.x - J.x) < B.w && p.y < ny + 30) if (this.bite(J.x, B.d)) met = 1;
      for (let i = 0; i < 3; i++)
        g.fx.add({
          x: J.x + rnd(-50, 50),
          y: rnd(0, 40),
          vx: rnd(-420, 420),
          vy: rnd(80, 460),
          g: 900,
          drag: 1,
          life: rnd(0.3, 0.7),
          size: rnd(6, 16),
          c: [0.08, 0.09, 0.13, 0.9],
          m: M.INK,
          u: rnd(9),
        });
    };
    yield 0.42;
    this.jet = null;
    this.tick = null;
  }

  bite(x, d) {
    const p = this.g.player;
    return p.hurt(d, sign(p.x - x || 1), this, true);
  }

  // 四 两边来浪: one from this side, one from that. Through the one, and back through the other
  *lang(q) {
    const g = this.g,
      p = g.player,
      B = N.lang,
      [a, b] = this.stage;
    this.crests = 0;
    const hp = p.hp;
    const s = p.x < (a + b) / 2 ? 1 : -1;
    for (const [i, dir] of [
      [0, -s],
      [1, s],
    ]) {
      const x = dir > 0 ? Math.max(a + 40, p.x - 900) : Math.min(b - 40, p.x + 900);
      g.haz.push(
        new Surge(this, x, 0, dir, { dmg: B.d, v: B.v, wait: i ? B.then : B.wind, tint: [0.12, 0.13, 0.19, 1] }),
      );
      this.swell = 2 + i;
      const w = (i ? B.then : B.wind) + Math.abs(x - p.x) / B.v + 0.16;
      yield w;
    }
    this.swell = -1;
    if (this.crests && (p.hp >= hp || this.crests > 1)) this.yes(q);
    yield 0.2;
  }

  crest() {
    this.crests++;
  }

  // 五 墨爪: a claw out of the wet at her feet. The nail that belongs to it is nowhere to be seen, but in the water
  *zhao(q) {
    const g = this.g,
      p = g.player,
      B = N.zhao,
      C = (this.claw = { x: p.x, t: 0, k: 0 });
    g.sfx('drip');
    this.turned = false;
    this.tick = (dt) => {
      C.t += dt;
      if (C.t < B.wind - 0.3) C.x = damp(C.x, p.x, 12, dt);
      C.k = damp(C.k, 0.45, 6, dt);
    };
    yield Math.max(0.02, B.wind - 0.34);
    g.combat.signal(this, false, 0.34, () => [C.x, 150]);
    g.sfx('glint');
    g.fx.glint(C.x, 150, PALE, 1.8);
    yield 0.34;
    g.sfx('splash');
    let met = null,
      t = 0;
    this.f = sign(p.x - this.x || -1);
    this.tick = (dt) => {
      t += dt;
      C.k = damp(C.k, t < 0.3 ? 1 : 0, 20, dt);
      if (t < 0.14 && !met) met = this.strike([C.x, 80, B.reach, 90], B.d, false);
    };
    yield 0.2;
    if (this.turned) this.yes(q);
    yield 0.3;
    this.claw = null;
    this.tick = null;
  }

  // 六 视线: from his eye to her, and it takes its time. Whatever crosses it aslant has cut it
  *shi(q) {
    const g = this.g,
      p = g.player,
      B = N.shi,
      L = (this.look_ = { t: 0, T: B.wind, x0: 0, y0: 0, x1: p.x, y1: p.cy, k: 0 });
    g.sfx('qing', 0);
    this.tick = (dt) => {
      L.t += dt;
      [L.x0, L.y0] = this.spot(q);
      if (L.t > B.wind * 0.56 || L.cut) return;
      // to her heart, and on into the ground
      const dx = p.x - L.x0,
        dy = Math.min(-60, p.cy - L.y0),
        k = Math.min(3, L.y0 / -dy);
      L.x1 = damp(L.x1, L.x0 + dx * k, 16, dt);
      L.y1 = damp(L.y1, L.y0 + dy * k, 16, dt);
    };
    yield Math.max(0.02, B.wind - 0.34);
    if (!L.cut) {
      g.combat.signal(this, true, 0.34, () => [lerp(L.x0, L.x1, 0.7), lerp(L.y0, L.y1, 0.7)]);
      g.sfx('glint');
      g.fx.glint(L.x0, L.y0, RED, 1.8);
    }
    for (let t = 0; t < 0.34 && !L.cut; t += 1 / 60) yield 1 / 60;
    if (L.cut) {
      this.yes(q);
      yield 0.3;
      this.look_ = null;
      return;
    }
    g.sfx('shing');
    g.shake(8);
    let met = 0;
    this.tick = (dt) => {
      L.k += dt;
      if (L.k < 0.16 && !met && !L.cut && segDist(p.x, p.cy, L.x0, L.y0, L.x1, L.y1) < B.w)
        if (this.bite(L.x0, B.d)) met = 1;
    };
    yield 0.2;
    if (L.cut) this.yes(q);
    yield 0.25;
    this.look_ = null;
    this.tick = null;
  }

  sever([x, y]) {
    const g = this.g,
      L = this.look_;
    L.cut = 0.001;
    L.cx = clamp(x, Math.min(L.x0, L.x1), Math.max(L.x0, L.x1));
    L.cy = y;
    g.sfx('snip');
    g.sfx('clang');
    g.player.gain(1);
    for (const a of [0, PI]) g.fx.spark(L.cx, y, a, 12, RED, 900, 0.7);
    g.popAt(L.cx, y + 90, '截', { size: 8, color: '#ffd9cf', glow: '0 0 18px #a01a08', life: 640 });
  }

  // 七 长啸: his head goes back, and the breath of it goes up. On the ground it hurts; in the wind it carries
  *xiao(q) {
    const g = this.g,
      p = g.player,
      B = N.xiao;
    this.draught = B.wind + 0.7;
    g.sfx('wind');
    this.tick = (dt) => (this.rise = damp(this.rise, 1, 5, dt));
    yield* this.flash(q, B.wind, true);
    g.sfx('whale');
    g.sfx('roar');
    g.shake(14);
    this.pain = 1;
    g.fx.ring(this.x, 20, 900, RED, 1.6, 0.6, 0.12);
    g.fx.dust(this.x, 0, 14, 0);
    let t = 0,
      met = null;
    const reach = (x) => Math.abs(x - this.x) < 160 + t * 3600;
    this.howl = { t: 0 };
    this.tick = (dt) => {
      t += dt;
      this.howl.t = t;
      this.rise = damp(this.rise, 1, 5, dt);
      if (t < 0.34 && !met && reach(p.x) && p.y < 74) met = this.bite(this.x, B.d);
    };
    yield 0.36;
    this.howl = null;
    this.tick = (dt) => (this.rise = damp(this.rise, 1, 5, dt));
    if (met !== 'hit') this.yes(q);
    yield 0.2;
  }

  // ---- seven marks. He does nothing more, and waits for her
  *last() {
    const g = this.g,
      p = g.player;
    this.halt_();
    this.tick = (dt) => {
      this.rise = damp(this.rise, 0, 2, dt);
      this.lean = damp(this.lean, 0, 2, dt);
      this.calm = damp(this.calm, 0.5, 1, dt);
    };
    this.road = this.nails[6].gap;
    this.parting = true;
    this.rdT = 0;
    if (g.dream.pillar) g.combat.armPillar(g.dream.pillar, this.road);
    g.sfx('perfect');
    while (this.parting) {
      const s = p.seams.find((v) => v.gap && v.gap.src === this);
      if (s) {
        // whichever nail it hangs in: they are all one now
        this.road = s.gap;
        s.t = 0;
        s.hits.add(this);
      }
      if (g.combat.armed) g.combat.armed.gap = this.road;
      g.hintNow = s ? HOME : { k: [['K'], '顺着金缝'] };
      yield 0.016;
    }
  }

  halt_() {
    this.arm = this.jet = this.look_ = this.claw = this.howl = null;
    this.draught = 0;
    for (const h of this.g.haz) h.gone = 1;
    this.g.haz = [];
  }

  // the nails come out by themselves, the holes close, and all the snow in the city falls
  *apart() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    g.hintNow = null;
    g.slow = 1.2;
    g.sfx('beng');
    g.shake(16);
    this.loose = 0.001;
    this.tick = (dt) => {
      this.loose += dt;
      this.calm = damp(this.calm, 1, 0.8, dt);
      this.rise = damp(this.rise, 0, 2, dt);
      this.lean = damp(this.lean, 0, 2, dt);
      for (const q of this.nails) if (this.loose > 0.5 + q.i * 0.16) q.heal = damp(q.heal, 1, 0.9, dt);
    };
    p.f = sign(this.x - p.x || 1);
    g.cam.look = [lerp(this.x, p.x, 0.35), 0.85, 70];
    for (let i = 0; i < 7; i++) {
      this.nails[i].out = 0.001;
      this.nails[i].vy = 60;
      g.sfx('mask');
      yield 0.16;
    }
    yield 1.4;
    // it has no face any more, and does not cry
    g.sfx('breath');
    this.broken();
    yield 2.4;
    this.say = '';
    yield 0.6;
    this.say = N.own;
    g.sfx('snow');
    yield 3.4;
    this.over = true;
    this.st = 'end';
    g.cam.look = null;
    p.ctl = true;
    this.tick = (dt) => (this.calm = damp(this.calm, 1, 0.8, dt));
    g.stage.cleared('walk');
  }

  whiff(x, way) {
    const a = rnd(TAU),
      r = rnd(300, 520);
    this.g.fx.add({
      x: x + Math.cos(a) * r,
      y: Math.max(10, 120 + Math.sin(a) * r * 0.5),
      vx: Math.cos(a) * r * way * 1.7,
      vy: Math.sin(a) * r * way * 0.8,
      drag: 0.2,
      life: 0.55,
      size: rnd(5, 11),
      c: [0.7, 0.78, 0.92, 0.8],
      m: M.PETAL,
      e: 0.2,
    });
  }

  update(dt) {
    const g = this.g,
      p = g.player;
    this.base(dt);
    this.poise = -1;
    this.maxHp = 7;
    this.hp = Math.max(this.over || this.parting || this.loose ? 0.001 : 1, 7 - this.marks_);
    this.breath += dt * lerp(1.5, 0.8, this.calm) * (1 + this.pain);
    this.pain = damp(this.pain, 0, 1.6, dt);
    this.drive(dt);
    this.place();
    for (const q of this.nails) {
      if (q.lit > 0 && !g.seq && !(p.path && p.path.q === q.gap)) q.lit = Math.max(0, q.lit - dt);
      q.glow = damp(q.glow, q.lit > 0 ? 1 : q.done ? 0.55 : 0, 9, dt);
      q.ooze = damp(q.ooze, q.done ? 0 : 1, 2, dt);
      if (q.out) {
        q.out += dt;
        q.vy -= 1100 * dt;
        q.fall = Math.min(0, (q.fall || 0) + q.vy * dt);
      }
      if (q.ooze > 0.5 && chance(dt * 2.4) && this.st !== 'intro')
        g.fx.add({
          x: q.gap.x + rnd(-14, 14),
          y: q.gap.y - 22,
          vx: 0,
          vy: -20,
          g: 520,
          drag: 0.4,
          life: 0.7,
          size: rnd(5, 10),
          c: INK,
          m: M.INK,
          u: rnd(9),
        });
    }
    // the breath he lets go lifts whoever stands in it
    this.draught = Math.max(0, this.draught - (this.lit && this.lit.m === 'xiao' ? 0 : dt));
    if (this.lit === null && this.move !== 'xiao') this.draught = Math.min(this.draught, 0.2);
    const B = N.xiao;
    if (
      this.draught > 0 &&
      Math.abs(p.x - this.x) < B.wide &&
      p.y < B.top + 60 &&
      !p.path &&
      p.st !== 'dash' &&
      !p.dead
    ) {
      if (p.ground) {
        p.ground = false;
        p.y += 2;
        p.vy = Math.max(p.vy, 300);
        if (p.st !== 'air') p.to('air');
      }
      p.vy = damp(p.vy, B.lift * clamp((B.top - p.y) / 130, -0.3, 1), 9, dt);
      p.jumps = Math.max(p.jumps, 1);
    }
    if (this.draught > 0 && chance(dt * 34))
      g.fx.add({
        x: this.x + rnd(-B.wide, B.wide),
        y: rnd(0, 60),
        vy: rnd(500, 820),
        drag: 0.1,
        life: rnd(0.5, 0.9),
        size: rnd(6, 13),
        c: [0.8, 0.88, 1, 1],
        m: M.PETAL,
        e: 0.3,
        vr: rnd(-5, 5),
      });
  }

  // ---- what he looks like, until somebody paints him: four washes of ink that move each on its own, six short legs, four small wings
  blob(b, s, c, dx, dy, k, m = M.PAPER, e = 0.03, n = 34) {
    const P = [],
      t = this.breath,
      w = 1 + this.pain * 0.02;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        v = Math.sin(a * 3 + t * 0.9 + k) * 0.035 + Math.sin(a * 5 - t * 1.3 + k * 2) * 0.022 * (1 - this.calm);
      const X = Math.cos(a) * 356 * s * (1 + v) * w,
        Y = Math.sin(a) * 196 * s * (1 + v) * (1 + this.rise * 0.16) * (1 - this.calm * 0.12);
      P.push([
        this.x + dx + X + this.rise * Y * 0.06,
        Math.max(
          8,
          212 -
            this.calm * 34 +
            dy +
            Y +
            Math.sin(t) * 5 * (1 - Math.abs(X) / 700) -
            (this.lean * X * 62) / 300 +
            this.rise * 40,
        ),
      ]);
    }
    b.shape(P, c, m, e, 34 * s, this.x + dx, 205 + dy);
    return P;
  }

  shape_(b) {
    const { x, breath: t, calm } = this,
      up = this.rise * 30;
    b.glow(x, 250, 620, [0.5, 0.6, 0.78, 1], 0.1 + 0.05 * Math.sin(t) + calm * 0.1);
    // legs
    for (let i = 0; i < 6; i++) {
      const u = -230 + i * 92,
        k = Math.sin(t * 0.8 + i * 1.7) * 5,
        y = 92 - (this.lean * u * 62) / 300 + up * 0.4;
      b.tube(
        [
          [x + u, y],
          [x + u + k, 44],
          [x + u + k * 2 - 8, 4],
        ],
        [40, 34, 28],
        i & 1 ? INK : WASH,
        M.BODY,
        0.02,
      );
      b.shape(
        Array.from({ length: 12 }, (_, j) => [
          x + u + k * 2 - 11 + Math.cos((j / 12) * TAU) * 36,
          11 + Math.sin((j / 12) * TAU) * 13,
        ]),
        i & 1 ? INK : WASH,
        M.BODY,
        0.02,
        8,
      );
    }
    // wings, much too small for him
    for (let i = 0; i < 4; i++) {
      const u = -170 + i * 112,
        f = Math.sin(t * (2.2 - calm) + i * 1.3) * (0.34 - calm * 0.2),
        X = x + u,
        Y = 380 - Math.abs(u) * 0.12 - calm * 40 + up * 2,
        s = i < 2 ? -1 : 1,
        at = (r, a) => [X + s * Math.cos(a + f) * r, Y + Math.sin(a + f) * r];
      b.shape([at(4, 0), at(52, 0.35), at(108, 0.72), at(96, 1.05), at(58, 1.2), at(18, 1.4)], RIM, M.PAPER, 0.05, 6);
      for (const a of [0.55, 0.78, 1.0]) b.tube([at(12, a), at(92, a)], [1.6, 0.6], INK, M.BODY, 0);
    }
    this.blob(b, 1.05, [INK[0], INK[1], INK[2], 0.5], 8, 6, 2, M.GLOW, 0);
    this.blob(b, 1, WASH, 0, 0, 0, M.BODY, 0.02);
    this.blob(b, 0.84, [0.34, 0.37, 0.48, 0.9], -12, 22, 1.4);
    this.blob(b, 0.6, [0.56, 0.6, 0.74, 0.6], -30, 48, 3.1);
    // the lines in him go slower as he grows quieter
    for (let i = 0; i < 7; i++) {
      const P = [],
        q = i / 7;
      for (let j = 0; j <= 10; j++) {
        const u = j / 10 - 0.5;
        P.push([
          x + u * 600 * (0.95 - Math.abs(q - 0.45) * 0.9),
          100 +
            q * 250 +
            Math.sin(u * 7 + t * (1.6 - calm) + i) * (12 - calm * 8) -
            (this.lean * u * 620 * 62) / 300 +
            up,
        ]);
      }
      b.tube(
        P,
        P.map((_, j) => 2.4 * Math.sin((j / 10) * PI) + 0.4),
        [0.4, 0.46, 0.6, 0.3],
        M.GLOW,
        0.02,
        0,
      );
    }
  }

  // one hole, and the nail in it
  hole(b, q) {
    const [x, y] = this.spot(q),
      k = 1 - q.heal,
      r = q.m === 'xiao' ? [46, 27] : q.i > 3 ? [34, 24] : [28, 28],
      oval = (s, X = x, Y = y) =>
        Array.from({ length: 16 }, (_, i) => [
          X + Math.cos((i / 16) * TAU) * r[0] * s,
          Y + Math.sin((i / 16) * TAU) * r[1] * s,
        ]);
    if (k > 0.03) {
      b.shape(oval(1.24 * k), [0.3, 0.31, 0.38, 1], M.BODY, 0.03, 5);
      b.shape(oval(k), [0.005, 0.005, 0.01, 1], M.BODY, 0, 5);
      if (q.ooze > 0.05)
        b.tube(
          [
            [x - 6, y - r[1] * 0.6],
            [x - 8, y - r[1] - 26 * q.ooze],
            [x - 5, y - r[1] - 62 * q.ooze - Math.sin(this.t + q.i) * 6],
          ],
          [9, 6, 1.5],
          [0.01, 0.01, 0.015, q.ooze],
          M.BODY,
          0,
        );
    }
    if (q.i === this.swell) b.glow(x, y, 90, q.i > 1 ? RED : PALE, 0.35 + 0.2 * Math.sin(this.t * 14));
    if (q.i === 4 && !q.done && !this.loose) {
      // of this one there is only the hole to be seen, up here
      b.shape(oval(0.5), [0.2, 0.22, 0.28, 1], M.BODY, 0.02, 4);
      return;
    }
    this.nail(b, q, x, y + (q.fall || 0));
  }

  nail(b, q, x, y) {
    if (q.fall && y < -30) return;
    const s = q.m === 'xiao' ? 1.15 : 1,
      a = (q.out || 0) * 3 * (q.i & 1 ? 1 : -1),
      hot = this.loose ? 0 : q.glow;
    // the head of it from in front: a boss of bronze, eight studs, and in the middle where the hammer has been
    b.disc(x, y, 25 * s, DARK, M.BODY, 0.05, 22);
    b.disc(x, y, 21 * s, BRONZE, M.BODY, 0.12 + hot * 0.2, 22);
    for (let i = 0; i < 8; i++)
      b.disc(
        x + Math.cos(a + (i / 8) * TAU) * 15 * s,
        y + Math.sin(a + (i / 8) * TAU) * 15 * s,
        2.6,
        GOLD,
        M.BODY,
        0.25,
        8,
      );
    b.disc(x, y, 8 * s, DARK, M.BODY, 0.05, 12);
    if (q.i === 1 && this.shell > 0 && !q.done) this.jade(b, x, y);
    if (q.done && !this.loose) {
      // her mark stays in it
      b.seam(x - 58, y, x + 58, y, 7, [0.55, 0.95, 1, 0.9], M.SEAM, 0.8, 1, q.i);
      b.seam(x - 50, y, x + 50, y, 3, [1, 0.86, 0.5, 1], M.SEAM, 1, 1, q.i + 2);
    }
  }

  jade(b, x, y) {
    const cut = N.shell.n - this.shell;
    b.shape(
      Array.from({ length: 9 }, (_, i) => [
        x + Math.cos((i / 9) * TAU + 0.2) * 40,
        y + Math.sin((i / 9) * TAU + 0.2) * 38,
      ]),
      [...JADE.slice(0, 3), 0.62],
      M.PAPER,
      0.3,
      7,
    );
    for (let i = 0; i < cut * 2; i++) {
      const a = i * 1.1 + 0.4;
      b.tube(
        [
          [x, y],
          [x + Math.cos(a) * 20, y + Math.sin(a) * 16 + 4],
          [x + Math.cos(a + 0.2) * 40, y + Math.sin(a + 0.2) * 37],
        ],
        [2.4, 1.8, 0.6],
        GOLD,
        M.GLOW,
        0.6,
      );
    }
  }

  draw(b) {
    const o = this.own;
    o.reset();
    this.shape_(o);
    for (const q of this.nails) this.hole(o, q);
    b.d.set(o.d.subarray(0, o.n * STRIDE), b.n * STRIDE);
    b.n += o.n;
    if (this.claw) this.claws(b);
    if (this.arm) this.stone(b);
  }

  // an arm of stone, out of the ink
  stone(b) {
    const A = this.arm,
      x0 = this.x + A.s * 170,
      y0 = 236,
      kx = lerp(x0, A.x, 0.5) + A.s * 60,
      ky = Math.max(y0, A.y) + 90,
      P = Array.from({ length: 10 }, (_, i) => {
        const u = i / 9,
          v = 1 - u;
        return [v * v * x0 + 2 * u * v * kx + u * u * (A.x - A.s * 10), v * v * y0 + 2 * u * v * ky + u * u * A.y];
      });
    b.tube(
      P,
      P.map((_, i) => 34 + Math.abs(i - 4.5) * 2.4),
      [0.46, 0.48, 0.56, 1],
      M.PAPER,
      0.03,
    );
    for (let i = 0; i < 4; i++)
      b.quad(A.x + A.s * (16 + (i & 1) * 12), A.y - 27 + i * 18, 44, 19, A.s * 0.1, [0.3, 0.33, 0.4, 1], M.BODY, 0.05);
  }

  claws(b) {
    const C = this.claw,
      k = clamp(C.k);
    b.quad(C.x, 4, 300, 22, 0, [0.01, 0.01, 0.02, 0.9], M.INK, 0, 3);
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 52,
        h = (180 - Math.abs(u) * 0.5) * k;
      b.tube(
        [
          [C.x + u * 1.2, 0],
          [C.x + u * 1.42, h * 0.3],
          [C.x + u * 1.46, h * 0.58],
          [C.x + u * 1.24, h * 0.82],
          [C.x + u * 0.7, h],
        ],
        [18, 16, 13, 8, 1],
        WASH,
        M.BODY,
        0.02,
      );
    }
  }

  // what can only be seen in the water: the fifth
  mirror(m) {
    const q = this.nails[4],
      [x, y] = this.spot(q);
    if (this.over || this.loose || q.done) return;
    this.nail(m, q, x, y);
    m.glow(x, y, 80 + 60 * q.glow, GOLD, 0.35 + 0.9 * q.glow);
    if (q.lit > 0) m.seam(x - 70, y, x + 70, y, 14, GOLD, M.SEAM, 1.2, 1, 4);
  }

  overlay(b) {
    const g = this.g,
      p = g.player,
      t = this.t;
    if (this.over) return;
    for (const q of this.nails) {
      if (this.parting || q.lit <= 0 || q.done) continue;
      const [x, y] = this.spot(q);
      if (q.i === 4) {
        // over the water, a glimmer where it should be. The place itself is below
        b.glow(x, 6, 90, GOLD, 0.5);
        continue;
      }
      joint(
        b,
        q.gap,
        clamp(1 - hyp(p.x - x, p.cy - y) / 420),
        q.lit < 0.9 ? 0.5 + 0.5 * Math.sin(t * 24) : 1,
        false,
        t,
        g.v.ink,
      );
      b.glow(x, y, 130, GOLD, 0.5);
    }
    if (this.parting) {
      const held = p.seams.some((s) => s.gap && s.gap.src === this);
      joint(b, this.road, 1, 1, held, t, g.v.ink);
      for (const q of this.nails) b.glow(...this.spot(q), 80, GOLD, 0.35 + 0.12 * Math.sin(t * 2 + q.i));
    }
    if (this.jet) {
      const J = this.jet,
        k = clamp(J.t / N.xi.then);
      if (!J.k) {
        b.quad(J.x, 6, N.xi.w * 2.3, 26, 0, [RED[0], RED[1], RED[2], 0.4 + 0.6 * k], M.RING, 1.5, 0.4);
        b.seam(J.nx, J.ny, J.x, 8, 3 + k * 3, [RED[0], RED[1], RED[2], 0.2 + 0.5 * k], M.SEAM, 0.4);
      } else {
        const a = clamp(1 - (J.k - 0.16) / 0.26);
        b.shape(
          [
            [J.nx - 18, J.ny],
            [J.nx + 18, J.ny],
            [J.x + N.xi.w * 0.95, 0],
            [J.x - N.xi.w * 0.95, 0],
          ],
          [0.05, 0.055, 0.09, 0.9 * a],
          M.PAPER,
          0,
          14,
        );
        b.glow(J.x, 30, 160 * a, RED, 0.5 * a);
      }
    }
    const L = this.look_;
    if (L) {
      const k = clamp(L.t / L.T);
      if (L.cut) {
        L.cut += 1 / 60;
        const a = clamp(1 - L.cut * 3);
        b.seam(L.x0, L.y0, lerp(L.x0, L.cx, a), lerp(L.y0, L.cy, a), 5 * a, [RED[0], RED[1], RED[2], a], M.SEAM, 1);
      } else if (!L.k)
        b.seam(L.x0, L.y0, L.x1, L.y1, 2 + k * 5, [RED[0], RED[1], RED[2], 0.3 + 0.7 * k], M.SEAM, 0.4 + k * 0.6);
      else {
        const a = clamp(1 - L.k * 3);
        b.seam(L.x0, L.y0, L.x1, L.y1, 40 * a, [0.02, 0.01, 0.01, a], M.INK, 0);
        b.seam(L.x0, L.y0, L.x1, L.y1, 16 * a, [1, 0.18, 0.08, a], M.SEAM, 1.5);
      }
    }
    if (this.draught > 0) {
      const k = clamp(this.draught * 3),
        W = N.xiao.wide;
      for (let i = 0; i < 9; i++) {
        const u = (hash(i * 3.7) + t * (0.7 + hash(i) * 0.4)) % 1,
          x = this.x + (hash(i * 9.1) - 0.5) * 2 * W;
        b.seam(
          x,
          u * 460,
          x + Math.sin(t + i) * 14,
          u * 460 + 120,
          10,
          [0.8, 0.9, 1, 0.4 * k * Math.sin(u * PI)],
          M.SEAM,
          0.3,
          1,
          i,
        );
      }
    }
    if (this.howl) {
      const u = this.howl.t,
        r = 160 + u * 3600;
      for (const s of [-1, 1])
        b.seam(this.x + s * (r - 90), 12, this.x + s * r, 70, 12 * clamp(1 - u * 2.4), RED, M.SEAM, 1.2);
    }
  }
}

// the jade over his right ear. It gives way to what such jade gives way to
class Shell extends Foe {
  constructor(g, o) {
    super(g, { w: 46, h: 190, hp: 1e9, ...o });
    this.boss = this.awake = this.noShadow = true;
    this.st = 'fight';
    this.aside = 2;
  }

  onPass() {
    this.g.sfx('qing', 0);
    return true;
  }

  onCut() {
    this.marks.length = 0;
    this.refuse('滑', 150);
    return false;
  }

  onHit(a) {
    const g = this.g,
      o = this.of,
      x = this.x,
      y = o.spot(this.q)[1],
      big = hard(a) || !g.combat.hasHeavy;
    if (o.shell <= 0) return false;
    if (big && o.shell <= 1) o.shell = 0;
    else if (o.shell > 1) o.shell--;
    else if (!this.said) {
      this.said = 1;
      this.refuse('裂', 150);
    }
    g.sfx('qing', Math.min(5, N.shell.n - o.shell + 1));
    g.fx.spark(x, y, a.dir > 0 ? PI : 0, 9, JADE, 620, 0.9);
    if (o.shell > 0) return true;
    g.sfx('beng');
    g.sfx('break');
    g.stop(0.1);
    g.shake(11);
    g.fx.petals(x, y, 22, [JADE, [1, 1, 1, 1]], 620, 0.4);
    g.popAt(x, y + 90, '玉碎', { size: 8, color: '#f2fff9', glow: '0 0 20px #2f8a70', life: 800 });
    this.gone = true;
    return true;
  }

  update(dt) {
    this.t += dt;
    [this.x] = this.of.spot(this.q);
  }

  draw() {}
  overlay() {}
  ring() {}
}
