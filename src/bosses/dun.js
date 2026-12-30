// 七窍魔, 浑沌: an old god under the ground who never had a face and never missed one. Somebody meant well and chiselled seven holes in him; somebody else drove a bronze nail into each, and the whole dream lives on his breath. He is not wicked. It hurts.
// What he asks: nothing new. Each hole has one thing it does, and each of them is something she has met before. Answer it, and there is gold in the nail for three seconds: go through along it (K). The mark stays, and that hole is quiet from then on.
// A blade on his body gets nobody anywhere: it only hurts him more. A few cuts, and the hole nearest to them wakes at once, before its turn: so she can choose, and need not wait for him.
// Whoever goes on and on gets all the open holes at the same time, and what he was just about to do is off.
// Between two holes he does not lie still. A nail she has been through leaves him no rest on that side: he heaves himself over, down on the place where she stands (翻身), or the open holes spit after her (滴墨). Neither can be answered into a nail; one is only not to be there.
// 一口气: after two nails, and again after five, he draws one long breath. It runs under his skin from the far end of him to the near one, and out of every hole that is still open some of it drops, straight down. Under a nail she has been through it stays dry: what she has done is where she can stand.
// What is left of it sticks in the open hole nearest to her, and the gold is there without a question: so she picks the nail by where she stands. Whoever has been hit has let it go.
// And whatever a hole does, all of him does: the breath is seen to run there first, he fills, leans or sinks with it, and falls in when it is out. That is for the eye. The nails that shine stand where they always stood.
// 挑战 (g.challenge): he heaves himself over before the very first hole and before every one after it, sooner twice over, and spits as well once half of them are quiet. The gold is there for a shorter while.
// With seven marks he stops, and waits for one sheath. There is no hurry any more.
import { grant } from '../combat/qi.js';
import { TUNE } from '../combat/tuning.js';
import { braid, castDown, strikeRoot } from '../drawings/kite-silk.js';
import { inkPath, brush, relic, rupture } from '../drawings/relics.js';
import { split, mark } from '../drawings/strikes.js';
import { chance, clamp, damp, E, hash, hyp, lerp, PI, pick, rnd, segDist, sign, TAU } from '../util.js';
import { Batch, M, STRIDE } from '../batch.js';
import { cutout } from '../drawings/cutout.js';
import { frameOf, stamp } from '../figure.js';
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
  // The same hole for nothing, how often. A list: the first time she stands before him, the second, and from then on
  say: [2, 1, 1], // and it is said what the chapter it comes from said about it
  ease: [3, 2, 1], // and it takes its time
  slower: 1.3,
  mercy: [5, 4, 2], // and it pushes the nail out by itself. The gold she still has to go through
  sore: { wake: 3, all: [10, 14, 20, 30], sheath: 2, calm: 0.8, cool: 1.6 }, // cuts on his body (a heavy one is two, a sheath `sheath`): so many wake a hole, so many wake them all (he bears more from one who has lost to him). calm: so long after the last one it begins to pass off, so much a second
  knocks: [0, 0, 0, 3], // so many cuts on the head of a nail that shines will do as well: not before she has lost to him three times
  gush: { wind: 0.85, d: 13, reach: 470, top: 330, v: 1500, rest: 1.0 },
  shine: [3, 3.6, 4.2], // so long the gold is there
  len: 128,
  from: [4, 2], // who has got so far keeps so many the next time
  drift: 46,
  ahead: 3, // the first time he opens none that lies further ahead than this
  under: 120, // closer to the middle of him than this she stands under him
  huan: { wind: 1.0, d: 13, v: 560, near: 360, far: 620 },
  bi: { wind: 0.8, d: 15, reach: 190, stuck: 4.6 },
  shell: { n: 3 },
  xi: { wind: 1.5, then: 0.6, d: 16, pull: 330, w: 92, nose: 150 }, // whoever stands in it to the end has kept it off the nail herself
  lang: { wind: 0.9, then: 0.65, d: 13, v: 1050 },
  zhao: { wind: 0.7, d: 14, reach: 120, deep: 3, feel: { wind: 0.95, still: 0.52, r: 96, gap: 0.5 } }, // with so many marks (deep) it feels for her once, red, before it takes hold
  shi: { wind: 1.0, d: 17, w: 40, slant: 0.3, still: 0.56 }, // still: from this part of the wind on it does not follow her any more. Before that there is nothing to cut
  xiao: { wind: 1.0, d: 14, wide: 130, lift: 780, top: 350 },
  // ---- between two holes. A list: for one who has lost to him so often
  stir: { every: [1, 1, 2, 4], first: 0.45, then: 0.5 }, // after every so many of his moves; so long before it, and so long after it before the next hole
  fan: { wind: 1.3, again: 1.1, crouch: 0.36, still: 0.8, d: 13, half: 250, top: 300, up: 300, room: 400, twice: 4 }, // still: so long before he comes down the place is settled; twice: with so many marks he turns over, and over again
  di: { n: 3, every: 0.34, wait: 0.85, d: 9, r: 62, ahead: 0.55, far: 320 }, // the middle one falls where she is running to
  // at: after so many nails. deep: from so many on there are few holes left, and each wets the places beside its own as well; step: from place to place; stick: before it shines
  guan: { at: [2, 5], deep: 5, wind: 1.15, every: 0.17, wait: 0.85, d: 9, r: 78, step: 150, stick: 0.34, reel: 0.75 },
  // ---- 挑战. twice, both: from so many marks he turns over twice, and lets the ink follow; shine: so long the gold is there; mild: from so many defeats on it is as it always was
  hard: { twice: 3, both: 3, shine: [2.3, 2.6, 3], mild: 3 },
};
// where each nail sits, from the middle of him; m: what that hole does; ask: after two failures, what the chapter it comes from said about it
const HOLES = [
  { k: '左耳', m: 'huan', x: -300, y: 178, ask: { k: [['音环到身前', ''], ['guard'], '打回去'], big: '等它走到，再出刀', ps5Big: '等音环到身前' } },
  { k: '右耳', m: 'bi', x: 300, y: 178, ask: { k: [['J'], '轻三下', ['S', 'J'], '按住，压满'], ps5: [['J'], '轻三下', ['heavy'], '单按蓄满'], big: '刀痕挂不住玉' } },
  { k: '左鼻', m: 'xi', x: -52, y: 138, ask: { k: [['红光', ''], '站到钉子前头，引它喷，再让开'], big: '引它过来' } },
  { k: '右鼻', m: 'lang', x: 52, y: 138, ask: { k: [['K', 'K'], '迎着两道浪'], big: '穿过去，再穿回来' } },
  { k: '左目', m: 'zhao', x: -138, y: 172, ask: { k: [['guard'], '格开，再照着水里的钉子穿'], big: '看水里' } },
  {
    k: '右目',
    m: 'shi',
    x: 138,
    y: 214,
    ask: { k: ['等红线停住，', ['S'], '或', ['W'], '加左右，再按', ['K']], big: '斜着穿过红线' },
  },
  { k: '口', m: 'xiao', x: 0, y: 72, up: 402, ask: { k: [['W'], '站进风里，上去了再', ['K']], big: '借它这口气' } },
];
const TELL = { k: [['J'], '先答它这一招，再', ['K'], '顺着钉上的金缝'], ps5: ['先答它这一招，再', ['K'], '顺着钉上的金缝'], big: '它疼' },
  ALONG = { k: [['K'], '顺着钉上的金缝穿'], big: '敲不出来' },
  ENOUGH = { k: ['看哪个窍亮，先答那一窍'], big: '别砍它' },
  HOME = { k: [['L'], '归鞘'] },
  DRY = { k: ['站到干的地方去'], big: '钉住的窍底下是干的' },
  STUCK = { k: [['K'], '顺着钉上的金缝穿'], big: '气都往这里来了' },
  ROW = HOLES.map((q) => q.x).sort((u, v) => u - v),
  STIRS = ['fan', 'di'],
  WHITE = ['huan', 'bi', 'zhao'],
  RED = [1, 0.13, 0.05, 1],
  PALE = [1, 0.93, 0.78, 1],
  GOLD = [1, 0.76, 0.34, 1],
  INK = [0.035, 0.035, 0.05, 1],
  JADE = [0.7, 0.96, 0.86, 1];

// 滴墨: a gout out of an open hole, in a high curve. The ground says where, from the moment it leaves him
class Gout {
  constructor(from, [x0, y0], x, wait, r = N.di.r) {
    Object.assign(this, { from, x0, y0, x, wait, t: 0, r, originMove: from.move, dmg: N.di.d, sd: rnd(9) });
  }

  at(u) {
    return [lerp(this.x0, this.x, u), lerp(this.y0, 0, u) + 900 * u * (1 - u)];
  }

  step(dt, g) {
    this.t += dt;
    if (this.gone) return false;
    if (this.t < this.wait) return;
    if (!this.hit) {
      const p = g.player;
      this.hit = 1;
      g.sfx('splash');
      g.shake(4);
      g.fx.ink(this.x, 24, 9, 330);
      if (Math.abs(p.x - this.x) < this.r && p.y < 70)
        this.met = p.hurt(this.dmg, sign(p.x - this.x || 1), this.from, true, false, this.originMove);
    }
    return this.t - this.wait < 0.45;
  }

  draw(b) {
    const u = this.t / this.wait;
    if (this.hit) {
      const k = clamp((this.t - this.wait) / 0.45);
      mark(b, 'crack', this.x, 7, this.r * 2.47, 41, 0, 0.91 * (1 - k), 0.02, [0.18, 0.14, 0.13]);
      for (const dir of [-1, 1])
        mark(
          b,
          'spray',
          this.x,
          0,
          dir * this.r * 1.6,
          this.r * 0.91,
          0,
          0.96 * (1 - k),
          0.12,
          [0.15, 0.24, 0.34],
          0.06,
          0.08,
        );
      return;
    }
    split(b, this.x, 0, this.r * 2, u);
    mark(b, 'scarlet', this.x, 167, 334, 17, -PI * 0.5, 0.28 + 0.46 * u, 0.12);
    const [x, y] = this.at(u);
    const [ox, oy] = this.at(Math.max(0, u - 0.03));
    mark(b, 'drop', x, y, 58, 96, Math.atan2(y - oy, x - ox) + PI / 2, 0.99, 0.12, null, 0.39, 0.25);
  }
}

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
      fan: ['翻身', '红'],
      di: ['滴墨', '地'],
      guan: ['一口气', '地'],
    },
  };

  static got = []; // the holes she had been through when she lost, in her order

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
      cracked: false,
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
    this.sore = this.soreT = 0;
    this.gush = null;
    this.roll = null; // where he will come down
    this.lift = this.press = 0; // off the ground; pressed flat
    // the breath under his skin: where it is, how much of it (less than nothing: he has fallen in there), and where it is going
    this.gas = { x: 0, k: 0, to: 0, on: 0 };
    this.body = { full: 0, tilt: 0, sink: 0 }; // what he is about to be, and what he is
    this.full = this.tilt = this.sink = 0;
    this.reel = this.reelV = 0; // thrown over, and back
    this.wet = null; // the places under him, while the long breath runs
    this.blown = [];
    this.turns_ = 0; // so many holes have had their turn
    this.hard = !!g.challenge;
    this.shows = 0;
    if (!g.tries) Dun.got = [];
    Dun.got.length = Math.min(Dun.got.length, N.from.find((n) => Dun.got.length >= n) || 0);
    for (const q of this.nails) q.done = Dun.got.includes(q.m);
    this.syncNails();
    if (this.nails[1].done) this.shell = 0;
    this.place();
    this.run(this.enter());
  }

  // 挑战, and she has not lost to him so often yet that he gives way
  get strict() {
    return this.hard && this.g.tries < N.hard.mild;
  }

  get challengeWindow() {
    return this.hard && this.st === 'fight' && !!this.lit;
  }

  // three times through whatever shines, and nothing does: the wings are kept for later
  get blocksUltimate() {
    return this.hard && !this.lit;
  }

  get aside() {
    return 2; // roads go where the nails are, not where he is
  }

  get guardDisplay() {
    if (this.loose) return { quiet: true };
    const q = this.lit;
    const L = this.look_;
    let cue = '看亮处';
    if (q) cue = '穿过金钉';
    else if (this.parting) cue = this.g.player.seams.some((s) => s.gap?.src === this) ? '归鞘' : '顺缝穿';
    else if (this.gush) cue = '别砍它';
    else if (L)
      cue = L.cut ? '视线已断' : L.t < L.T * N.shi.still ? '等视线停住' : L.k > 0.16 ? '避开视线' : '斜穿视线';
    else if (this.wet) cue = this.wet.kept != null ? '守住干地' : '站进干地';
    return {
      name: '窍钉',
      values: this.nails.map((n) => (n.done ? 0 : n.cracked ? 0.65 : 1)),
      active: q?.i,
      cue,
      time: q && q.lit / this.given(this.hard ? N.hard.shine : N.shine),
    };
  }

  get marks_() {
    return this.nails.filter((q) => q.done).length;
  }

  get lit() {
    return this.nails.find((q) => q.lit > 0 && !q.done) || null;
  }

  // the number for one who has lost to him so often
  given(L) {
    return L[Math.min(this.g.tries || 0, L.length - 1)];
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
    if (this.lit) this.clang(this.lit, a.heavy ? 2 : 1);
    else this.hurts(a.heavy ? 2 : 1, p.x + p.f * 70, p.cy);
    return true;
  }

  // a nail is not to be had with a blade
  clang(q, k) {
    const g = this.g,
      n = this.given(N.knocks);
    if (n && (q.knock = (q.knock || 0) + k) >= n) return this.score(q);
    g.sfx('clang');
    g.fx.spark(...this.spot(q), rnd(TAU), 6, GOLD, 600, 0.3);
    if (!g.hintNow || g.hintNow === TELL || g.hintNow === q.ask) g.hintNow = ALONG;
  }

  // so much of it he bears
  get bears() {
    return this.given(N.sore.all);
  }

  // it hurts him, k more, there
  hurts(k, x, y) {
    const B = N.sore;
    if (this.st !== 'fight' || this.over || this.parting || this.gush || (this.arm && this.arm.stuck)) return;
    this.sore += k;
    this.soreT = B.calm;
    // once its light has been shown, what he does is done to the end, and the answer to it counts
    if (this.sore >= this.bears) return void (this.shown_ || this.run(this.spouts()));
    if (this.move || this.woken || this.sore < B.wake) return;
    const q = this.nails
      .filter((v) => !v.done)
      .sort((u, v) => hyp(u.gap.x - x, (u.gap.y - y) * 0.5) - hyp(v.gap.x - x, (v.gap.y - y) * 0.5))[0];
    if (!q) return;
    this.next(0.35);
    this.woken = q;
    this.swell = q.i;
    this.g.sfx('whale');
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
    if (L && (L.k ?? 0) <= 0.16 && !L.cut && !s.free && this.st === 'fight') {
      // Intersect the full dash. Sampling only the two ends and the
      // midpoint used to reject a clean quarter-length crossing.
      const [x, y] = s.a,
        dx = s.b[0] - x,
        dy = s.b[1] - y;
      const vx = L.x1 - L.x0,
        vy = L.y1 - L.y0,
        det = dx * vy - dy * vx;
      if (Math.abs(det) < 0.01 || turn(Math.atan2(dy, dx), Math.atan2(vy, vx)) <= N.shi.slant) return;
      const u = clamp(((L.x0 - x) * vy - (L.y0 - y) * vx) / det);
      const v = clamp(((L.x0 - x) * dy - (L.y0 - y) * dx) / det);
      if (hyp(x + dx * u - L.x0 - vx * v, y + dy * u - L.y0 - vy * v) > 62) return;
      if (L.t < L.T * N.shi.still) this.g.sfx('snag');
      else this.sever([L.x0 + v * vx, L.y0 + v * vy]);
    }
  }

  onCut(n, lines, ins, gold, L = []) {
    if (this.parting) return super.onCut(n, lines, ins, gold, L);
    this.marks.length = 0;
    this.pain = 0.4;
    if (this.lit) this.clang(this.lit, n);
    else this.hurts(N.sore.sheath, this.g.player.x, this.g.player.cy);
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
    if (q.done) return;
    const g = this.g,
      [x, y] = this.spot(q);
    q.done = true;
    q.lit = 0;
    this.syncNails();
    Object.assign(this.gas, { x: q.x, k: 1, on: 0 }); // from here it has to find another way out
    this.reelV += (q.x > 0 ? 1 : -1) * 1.6;
    if (!Dun.got.includes(q.m)) Dun.got.push(q.m);
    this.pain = 1;
    g.sfx('perfect');
    g.sfx('qing', Math.min(5, this.marks_ - 1));
    this.sealed = { x, y, t: 0, dir: q.x > 0 ? 1 : -1 };
    g.fx.spark(x, y, 0, 12, GOLD, 900, 0.4);
    g.fx.spark(x, y, PI, 12, GOLD, 900, 0.4);
    if ([TELL, ALONG, q.ask].includes(g.hintNow)) g.hintNow = null;
    if (this.marks_ === 7) {
      // the seam she has just left is the first of the last
      this.halt();
      this.run(this.last());
    }
  }

  // she has answered it: gold in the nail
  won(q, earned = true) {
    const g = this.g;
    if (q.done) return;
    if (earned && !q.cracked) {
      q.cracked = true;
      this.syncNails();
    }
    q.lit = this.given(this.hard ? N.hard.shine : N.shine);
    this.sore = 0;
    this.draught = q.m === 'xiao' ? q.lit : this.draught;
    q.miss = 0;
    const [x, y] = this.spot(q);
    g.sfx('open');
    g.fx.glint(x, y, GOLD, 1.8);
    this.protrude = { q, t: 0 };
  }

  // Only a closed hole counts towards the next pattern or survives a
  // rematch. A correct answer leaves a visible split if the dash misses.
  syncNails() {
    let life = 0;
    for (const n of this.nails) if (!n.done) life += n.cracked ? 0.65 : 1;
    this.hp = Math.max(0.001, life);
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
    this.move = null;
    this.shown_ = false;
    this.run(this.think(w));
  }

  // the holes that still hurt, one after the other; the one she has failed at comes round again
  *think(w) {
    const g = this.g,
      p = g.player;
    this.rest_();
    const due = this.due_();
    const stir = this.marks_ < 7 && !(due && !this.strict) ? this.stirs() : null;
    if (stir) {
      yield Math.min(w, N.stir.first);
      if (!p.dead) yield* this.stirred(stir);
      if (this.strict && !this.force && !due && !p.dead && stir === 'fan' && this.marks_ >= N.hard.both) {
        this.rest_();
        yield N.stir.first;
        yield* this.stirred('di');
      }
      if (STIRS.includes(this.force)) return void this.next(N.rest);
      this.rest_();
      yield N.stir.then;
    } else yield w;
    const left = this.nails.filter((q) => !q.done);
    if (!left.length) {
      yield* this.last();
      return;
    }
    if (due) {
      if (!p.dead) yield* this.stirred('guan');
      this.turns_++;
      return void this.next(p.dead ? 1 : N.rest);
    }
    const q = this.force
      ? this.nails.find((v) => v.m === this.force)
      : [this.woken, this.again].find((v) => v && !v.done) || this.turn_(left, stir);
    q.seen = ++this.shows; // one that was woken has had its turn, the others keep theirs
    q.came = (q.came || 0) + 1;
    this.force = this.woken = this.again = null;
    this.now = q;
    this.shown_ = false;
    this.swell = -1;
    this.answered = false;
    this.k = q.miss >= this.given(N.ease) ? N.slower : 1;
    // whoever has made him burst is told at once, hole by hole
    if (this.burst || q.miss >= this.given(N.say)) g.hintNow = q.ask;
    else if (!this.told && !g.tries) g.hintNow = TELL;
    this.told = 1;
    this.move = q.m;
    yield* this[q.m](q);
    this.move = null;
    if (!this.answered && q.miss >= this.given(N.mercy)) {
      const n = q.miss;
      this.yes(q, false);
      g.hintNow = ALONG;
      q.miss = n;
    }
    if (this.answered) while (q.lit > 0) yield 0.03;
    this.shown_ = false;
    this.turns_++;
    if (!this.answered && this.sore >= this.bears) {
      yield* this.spouts();
      return;
    }
    if (!q.done) {
      q.miss++;
      // she knew what it wanted and was late: at once again. But not for ever
      if (this.answered && (q.late = (q.late || 0) + 1) % 3) this.again = q;
    }
    if ([TELL, ALONG, q.ask].includes(g.hintNow)) g.hintNow = null;
    this.next(p.dead ? 1 : Math.max(0.5, N.rest - N.less * Math.floor(this.marks_ / 2)));
  }

  // the long breath: once after two nails, once after five, and never first of all
  due_() {
    if (this.force) return this.force === 'guan';
    if (this.woken || !this.turns_ || this.marks_ > 6) return false;
    const n = N.guan.at.filter((m) => this.marks_ >= m).length;
    if (!n || this.blown[n]) return false;
    for (let i = 0; i <= n; i++) this.blown[i] = true;
    return true;
  }

  // what he does before the next hole, if anything. One that a blade has woken comes at once
  stirs() {
    if (this.force) return STIRS.includes(this.force) ? this.force : null;
    // a blade has woken this one: he spits first. Otherwise over he goes, every time
    if (this.strict) return this.woken ? 'di' : 'fan';
    if (this.woken || !this.turns_ || this.turns_ === this.stirredAt || this.turns_ % this.given(N.stir.every))
      return null;
    this.stirredAt = this.turns_;
    return STIRS[(this.stirN = (this.stirN ?? -1) + 1) % 2];
  }

  // whose turn it is. She has just run from under him, with her back to him: then a red one, that is met wherever she looks. After the ink a white one.
  // Of those the one that has come least often; then the one on the side where she stands (under him: the nostrils and the mouth), and that asks for the other hand than the last; and only between equals the dice.
  // The first hole of all is always the same, and the first time he opens them roughly in the order of his face. Whoever has lost to him too often gets the one that has waited longest, as it always was
  turn_(left, stir) {
    const tries = this.g.tries || 0,
      kind = stir ? left.filter((v) => WHITE.includes(v.m) === (stir === 'di')) : left,
      L = kind.length ? kind : left;
    if (tries >= N.hard.mild || (!tries && !this.shows))
      return L.slice().sort((u, v) => (u.seen || 0) - (v.seen || 0) || u.i - v.i)[0];
    const other = L.filter((q) => q !== this.now),
      came = (q) => q.came || 0,
      least = Math.min(...(other.length ? other : L).map(came)),
      rest = (other.length ? other : L).filter((q) => came(q) === least).slice(0, tries ? 7 : N.ahead),
      d = this.g.player.x - this.x,
      side = (q) => (Math.abs(d) < N.under ? Math.abs(q.x) < 60 : q.x * d > 0),
      turned = !stir && this.answered && this.now ? WHITE.includes(this.now.m) : null,
      fits = (q) => side(q) + (turned !== null && WHITE.includes(q.m) !== turned),
      best = Math.max(...rest.map(fits)),
      same = rest.filter((q) => fits(q) === best);
    return same.length > 1 ? pick(same) : same[0];
  }

  *stirred(m) {
    this.k = this.g.tries > 1 ? N.slower : 1;
    this.move = m;
    yield* this[m]();
    this.move = null;
    this.shown_ = false;
  }

  // 翻身: he cannot lie on that side any longer. Up he goes, and comes down where she stands
  *fan() {
    const g = this.g,
      p = g.player,
      B = N.fan,
      [a, b] = this.stage,
      n = this.marks_ >= (this.hard ? N.hard.twice : B.twice) && !(g.tries > 1) ? 2 : 1;
    this.shown_ = true; // nothing calls him back out of the air
    for (let i = 0; i < n; i++) {
      const T = (i ? B.again : B.wind) * this.k,
        x0 = this.x,
        R = (this.roll = { t: 0, T, x: clamp(p.x, a + B.room, b - B.room), k: 0 });
      this.pain = 1;
      g.sfx('whale');
      this.tick = (dt) => {
        R.t += dt;
        if (R.t < T - B.still * this.k) R.x = damp(R.x, clamp(p.x, a + B.room, b - B.room), 14, dt);
        const u = clamp((R.t - B.crouch) / (T - B.crouch));
        this.press = damp(this.press, u > 0 ? -0.35 : 1, 14, dt);
        this.lift = B.up * Math.sin(PI * Math.pow(u, 0.8));
        this.x = lerp(x0, R.x, E.io(clamp(u * 1.12)));
        this.rise = damp(this.rise, u > 0 ? 0.5 : 0, 6, dt);
        this.pain = Math.max(this.pain, 0.7);
      };
      yield B.crouch;
      g.sfx('flap');
      g.fx.dust(x0, 0, 14, 0);
      const at = () => [R.x, 130];
      yield T - B.crouch - 0.34;
      g.combat.signal(this, true, 0.34, at);
      g.sfx('glint');
      g.fx.glint(...at(), RED, 2, true);
      yield 0.34;
      this.lift = 0;
      this.x = R.x;
      this.press = 1.3;
      g.sfx('slam');
      g.sfx('splash');
      g.shake(15, 0, -11);
      g.fx.impact(this.x, 0, B.half * 1.2, 0, B.half * 0.7);
      for (const s of [-1, 1]) g.fx.dust(this.x + s * B.half * 0.7, 0, 9, s);
      g.fx.ink(this.x, 40, 14, 520);
      let met = 0;
      this.tick = (dt) => {
        R.k += dt;
        this.press = damp(this.press, 0, 7, dt);
        this.rise = damp(this.rise, 0, 6, dt);
        if (R.k < 0.12 && !met && Math.abs(p.x - this.x) < B.half && p.y < B.top) {
          met = this.bite(this.x, B.d);
          if (met === 'hit') p.vx = sign(p.x - this.x || -1) * 700;
        }
      };
      yield i < n - 1 ? 0.24 : 0.36;
    }
    this.roll = null;
  }

  // 滴墨: what oozes out of him is flung after her, hole by hole. Whoever stands still is stood upon
  *di() {
    const g = this.g,
      p = g.player,
      B = N.di,
      [a, b] = this.stage,
      open = this.nails.filter((q) => !q.done);
    this.shown_ = true; // what has left him comes down, whatever she does to him meanwhile
    for (let i = 0; i < B.n; i++) {
      const q = open[i % open.length],
        x = p.x + (i % 2 ? clamp(p.vx * B.ahead, -B.far, B.far) : 0);
      this.swell = q.i;
      Object.assign(this.gas, { to: q.x, k: 1 });
      this.body.tilt = -Math.sign(q.x) * 0.4;
      this.pain = Math.max(this.pain, 0.6);
      g.haz.push(new Gout(this, this.spot(q), clamp(x, a + 30, b - 30), B.wait * this.k));
      g.sfx('drip');
      g.fx.ink(...this.spot(q), 6, 300);
      yield B.every * this.k;
    }
    this.swell = -1;
    while (g.haz.some((h) => h instanceof Gout && !h.hit)) yield 0.03; // her own blows hold the ink up in the air
    yield 0.05;
  }

  // the breath goes to that hole, under the skin, and so much of him with it
  fills(q, full = 0, tilt = 0, sink = 0) {
    this.gas.to = q.x;
    this.gas.on = 1;
    this.body = { full, tilt, sink };
  }

  // and is out
  lets(q, n = 5) {
    this.gas.x = this.gas.to = q.x;
    this.gas.k = -0.9;
    this.gas.on = 0;
    this.full = Math.min(this.full, -0.5);
    this.body = { full: 0, tilt: 0, sink: 0 };
    if (n) this.g.fx.ink(...this.spot(q), n, 340);
  }

  // 一口气: from the far end to the near one; what drops, and where it sticks
  // Holding a dry patch for one beat stores breath for the crossing.
  // It never absorbs a hit and never takes the nail for her.
  collectBreath(W, dt) {
    const p = this.g.player;
    if (W.kept != null || p.dead) return;
    const lane =
      p.ground && !p.dashing ? W.dry.find((i) => Math.abs(p.x - this.x - i * W.step) < W.step * 0.4) : undefined;
    W.held = lane != null && lane === W.at ? (W.held || 0) + dt : 0;
    W.at = lane;
    if (W.held >= 0.46) W.kept = lane;
  }

  *guan() {
    const g = this.g,
      p = g.player,
      B = N.guan,
      s = sign(p.x - this.x || -1),
      T = B.wind * this.k,
      far = (u, v) => (u.x - v.x) * s,
      open = this.nails.filter((q) => !q.done).sort(far),
      L = [];
    this.shown_ = true;
    // with next to nothing nailed yet it does not get as far as her
    for (const q of open.slice(0, 5))
      for (const d of this.marks_ >= B.deep ? [-s, 0, s] : [0]) {
        const r = ROW.indexOf(q.x) - 3 + d;
        if (Math.abs(r) < 4 && !L.some((w) => w.r === r)) L.push({ r, q, x: this.x + r * B.step });
      }
    const W = (this.wet = {
      t: 0,
      T,
      L,
      step: B.step,
      dry: [-3, -2, -1, 0, 1, 2, 3].filter((r) => !L.some((w) => w.r === r)),
    });
    if (!g.tries && !this.toldDry) g.hintNow = DRY;
    this.toldDry = 1;
    g.sfx('breath');
    g.sfx('whale');
    this.fills({ x: -s * 330 }, 1);
    this.tick = (dt) => {
      W.t += dt;
      this.collectBreath(W, dt);
      this.rise = damp(this.rise, 0.42, 4, dt);
      if (chance(dt * 46)) this.whiff(this.x - s * 330, -1);
    };
    yield T;
    // on its way
    this.body.full = 0.25;
    this.tick = (dt) => {
      W.t += dt;
      this.collectBreath(W, dt);
      this.rise = damp(this.rise, 0, 5, dt);
    };
    const drops = [];
    for (const w of L) {
      this.swell = w.q.i;
      Object.assign(this.gas, { to: w.q.x, k: 1 });
      this.body.tilt = -Math.sign(w.q.x) * 0.35;
      const h = new Gout(this, this.spot(w.q), w.x, B.wait * this.k, B.r);
      drops.push(h);
      g.haz.push(h);
      g.sfx('drip');
      g.fx.ink(...this.spot(w.q), 6, 300);
      yield B.every * this.k;
    }
    this.swell = -1;
    while (drops.some((h) => !h.hit && g.haz.includes(h))) yield 0.03;
    this.wet = null;
    if (g.hintNow === DRY) g.hintNow = null;
    // not in the fifth: that one is to be seen in the water only, and has to be learnt first
    const left = this.nails.filter((q) => !q.done),
      seen = left.filter((q) => q.i !== 4),
      q = (seen.length ? seen : left).sort((u, v) => Math.abs(u.gap.x - p.x) - Math.abs(v.gap.x - p.x))[0];
    if (!q || p.dead) return;
    this.fills(q);
    g.sfx('whale');
    yield B.stick * this.k;
    if (drops.some((h) => h.met === 'hit') && g.tries < N.hard.mild) return yield* this.gone_(q);
    // stuck. The jade has nothing to say against that much of it
    if (q.i === 1 && this.shell > 0) {
      const [x, y] = this.spot(q);
      this.shell = 0;
      g.sfx('beng');
      g.fx.petals(x, y, 22, [JADE, [1, 1, 1, 1]], 620, 0.4);
    }
    if (q.m === 'xiao') {
      this.tick = (dt) => (this.rise = damp(this.rise, 1, 6, dt));
      yield 0.4;
    }
    this.now = q;
    this.answered = true;
    this.won(q);
    if (W.kept != null && !drops.some((h) => h.met === 'hit')) {
      if (grant(p, TUNE.dash) > 0) {
        g.popAt(p.x, p.cy + 121, '回气', { size: 6, life: 600, color: '#cbf6e2', glow: '0 0 13px #082d31' });
      }
      this.respite = { x: this.x + W.kept * B.step, t: 0, q };
    }
    g.hintNow = STUCK;
    while (q.lit > 0) yield 0.03;
    if (g.hintNow === STUCK) g.hintNow = null;
    this.answered = false;
    if (!q.done) return yield* this.gone_(q);
    // it had nowhere to go: over he goes
    this.pain = 1;
    this.reelV += (q.x > 0 ? 1 : -1) * 9;
    this.full = -0.9;
    g.sfx('whale');
    g.sfx('slam');
    g.shake(14, 0, -9);
    for (const v of this.nails) if (!v.done) g.fx.ink(...this.spot(v), 7, 420);
    for (const i of [-1, 1]) g.fx.dust(this.x + i * 240, 0, 9, i);
    // down into the water with it, then: that is the one that wakes next
    if (!this.nails[4].done) this.again = this.nails[4];
    g.popAt(this.x, 440, '气路断了', { size: 9, color: '#e9fbff', glow: '0 0 22px #2c7f96', life: 900 });
    yield B.reel;
  }

  // out where it stuck, and she has nothing of it
  *gone_(q) {
    const g = this.g,
      [x, y] = this.spot(q);
    this.lets(q, 9);
    g.sfx('breath');
    for (let i = 0; i < 12; i++) this.whiff(x, 1);
    g.popAt(x, y + 120, '气走了', { size: 7, color: '#cfe2ee', glow: '0 0 16px #14303e', life: 800 });
    yield 0.35;
  }

  rest_() {
    const g = this.g;
    this.arm = this.jet = this.look_ = this.roll = this.wet = null;
    this.swell = -1;
    this.gas.on = 0;
    this.body = { full: 0, tilt: 0, sink: 0 };
    this.tick = (dt) => {
      const p = g.player,
        to = clamp(p.x + 250, this.stage[0] + 620, this.stage[1] - 400);
      this.x += clamp(to - this.x, -N.drift * dt, N.drift * dt);
      this.rise = damp(this.rise, 0, 4, dt);
      this.lean = damp(this.lean, 0, 4, dt);
      this.press = damp(this.press, 0, 7, dt);
      this.lift = damp(this.lift, 0, 12, dt);
    };
  }

  // too much: whatever is still open lets go at once
  *spouts() {
    const g = this.g,
      p = g.player,
      B = N.gush,
      q = this.now;
    this.halt_();
    this.move = null;
    this.woken = null;
    this.swell = -1;
    if (q && !q.done && g.tries) q.miss++; // the first time it does not count: she has not seen it yet. The others have their turn meanwhile
    this.burst = true;
    g.hintNow = ENOUGH;
    // her eyes are on the blade, not on the foot of the screen
    g.popAt(p.x, p.cy + 150, '别砍', { size: 9, color: '#ffd9cf', glow: '0 0 20px #c01808', life: 1100 });
    const G = (this.gush = { t: 0, k: 0 });
    this.body.full = 1.3;
    this.pain = 1;
    g.sfx('whale');
    this.tick = (dt) => {
      G.t += dt;
      this.pain = Math.max(this.pain, 0.8);
    };
    yield B.wind - 0.34;
    g.combat.signal(this, true, 0.34, () => [this.x, 210]);
    g.sfx('glint');
    for (const v of this.nails) if (!v.done) g.fx.glint(...this.spot(v), RED, 1.4);
    yield 0.34;
    this.full = -0.9;
    this.body.full = 0;
    g.sfx('splash');
    g.sfx('roar');
    g.shake(13);
    this.vent = { t: 0 };
    let met = 0;
    this.tick = (dt) => {
      G.k += dt;
      const r = Math.min(B.reach, 170 + G.k * B.v);
      if (G.k < 0.3 && !met && Math.abs(p.x - this.x) < r && p.y < B.top) {
        met = this.bite(this.x, B.d);
        if (met === 'hit') p.vx = sign(p.x - this.x || -1) * 760;
      }
      for (const v of this.nails)
        if (!v.done && G.k < 0.34)
          g.fx.add({
            x: v.gap.x,
            y: v.gap.y,
            vx: (v.gap.x - this.x) * 2.4 + rnd(-260, 260),
            vy: rnd(-120, 420),
            g: 1100,
            drag: 0.8,
            life: rnd(0.4, 0.8),
            size: rnd(7, 17),
            c: [0.08, 0.09, 0.13, 0.9],
            m: M.INK,
            u: rnd(9),
          });
    };
    yield 0.5;
    this.gush = null;
    this.sore = 0;
    this.tick = null;
    yield 0.4;
    g.after(3.5, () => g.hintNow === ENOUGH && (g.hintNow = null));
    this.next(B.rest);
  }

  yes(q, earned = true) {
    if (this.answered) return;
    this.answered = true;
    this.won(q, earned);
  }

  // the light of a hole, before what comes out of it
  *flash(q, T, red) {
    const g = this.g;
    yield Math.max(0.02, T - 0.34);
    const at = () => this.spot(q);
    this.shown_ = true;
    g.combat.signal(this, red, 0.34, at);
    g.sfx('glint');
    g.fx.glint(...at(), red ? RED : PALE, 1.8, true);
    yield 0.34;
  }

  // 一 音环: it comes along the ground from him to her, and shows its own light
  *huan(q) {
    const g = this.g,
      p = g.player,
      B = N.huan;
    g.sfx('whale');
    this.swell = q.i;
    this.fills(q, 0.6, -0.4);
    yield B.wind * this.k;
    this.swell = -1;
    this.lets(q);
    const dir = sign(p.x - this.x || -1),
      [a, b] = this.stage;
    let x = p.x - dir * clamp(Math.abs(p.x - this.x), B.near, B.far),
      way = dir;
    if (x < a + 20 || x > b - 20) {
      way = -dir;
      x = p.x - way * B.near;
    }
    this.hum = new Ring(this, x, 0, way, B.v / this.k, B.d);
    this.hum.onParry = function () {
      this.back = true; // here anybody may send it home
      this.t = 0;
    };
    g.haz.push(this.hum);
    this.shown_ = true; // it brings its own
    g.sfx('beng');
    this.note = { x, t: 0 };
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
    this.fills(q, 0.3, s * 0.9); // his weight goes the other way first
    this.tick = (dt) => {
      A.t += dt;
      A.x = damp(A.x, p.x + s * 40, 7, dt);
      A.y = damp(A.y, 210, 6, dt);
    };
    const point = () => [A.x, A.y];
    this.warnWhite(0.34, point);
    yield Math.max(0.02, B.wind * this.k - 0.34);
    this.shown_ = true;
    g.combat.signal(this, false, 0.34, point);
    g.sfx('glint');
    g.fx.glint(A.x, A.y, PALE, 1.8, true);
    yield 0.34;
    g.sfx('swing', 4);
    g.shake(8);
    this.lets(q, 0);
    this.body.tilt = -s * 0.8;
    let t = 0,
      met = null;
    this.f = s;
    this.tick = (dt) => {
      t += dt;
      A.y = damp(A.y, 66, 26, dt);
      A.x = damp(A.x, p.x - s * 20, 16, dt);
      if (t < 0.15 && !met) {
        this.sweeping = true;
        // near him there is no telling which side it comes from: whoever turns it has turned it
        if (Math.abs(p.x - A.x) < B.reach + 14 && Math.abs(p.cy - 88) < 116)
          met = p.hurt(B.d, Math.abs(p.x - this.x) < 210 ? -p.f : s, this, false);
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
    this.fills(q, 1.2);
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
      if (J.t < B.then * this.k - 0.36) J.x = damp(J.x, p.x, 14, dt);
    };
    yield* this.flash(q, B.then * this.k, true);
    this.lets(q);
    this.full = -1;
    g.sfx('splash');
    g.sfx('roar');
    g.shake(12);
    let met = 0;
    this.tick = (dt) => {
      J.k += dt;
      if (J.k < 0.24 && !met && Math.abs(p.x - J.x) < B.w && p.y < ny + 30) met = this.bite(J.x, B.d);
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
    yield 0.26;
    if (Math.abs(J.x - nx) < B.nose && met !== 'hit') this.yes(q);
    yield 0.16;
    this.jet = null;
    this.tick = null;
  }

  bite(x, d) {
    const p = this.g.player;
    return p.hurt(d, sign(p.x - x || 1), this, true, false, this.gush ? 'gush' : this.move);
  }

  // 四 两边来浪: one from this side, one from that. Through the one, and back through the other
  *lang(q) {
    const g = this.g,
      p = g.player,
      B = N.lang,
      [a, b] = this.stage;
    this.crests = 0;
    this.shown_ = true; // and so do these
    const hp = p.hp;
    const s = p.x < (a + b) / 2 ? 1 : -1;
    for (const [i, dir] of [
      [0, -s],
      [1, s],
    ]) {
      const x = dir > 0 ? Math.max(a + 40, p.x - 900) : Math.min(b - 40, p.x + 900);
      g.haz.push(
        new Surge(this, x, 0, dir, {
          dmg: B.d,
          v: B.v,
          wait: (i ? B.then : B.wind) * this.k,
          tint: [0.12, 0.13, 0.19, 1],
        }),
      );
      this.swell = 2 + i;
      this.fills(this.nails[2 + i], 0.3, dir); // and leans to the side it comes from
      g.after((i ? B.then : B.wind) * this.k, () => this.move === 'lang' && this.lets(this.nails[2 + i], 0));
      const w = (i ? B.then : B.wind) * this.k + Math.abs(x - p.x) / B.v + 0.16;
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
      B = N.zhao;
    if (this.marks_ >= B.deep && !(g.tries > 1)) yield* this.feels(q);
    const C = (this.claw = { x: p.x, t: 0, k: 0 });
    g.sfx('drip');
    this.fills(q, 0, 0, 1); // he bears down, and it comes up at her feet
    this.turned = false;
    this.tick = (dt) => {
      C.t += dt;
      if (C.t < B.wind * this.k - 0.3) C.x = damp(C.x, p.x, 12, dt);
      C.k = damp(C.k, 0.45, 6, dt);
    };
    const point = () => [C.x, 150];
    this.warnWhite(0.34, point);
    yield Math.max(0.02, B.wind * this.k - 0.34);
    this.shown_ = true;
    g.combat.signal(this, false, 0.34, point);
    g.sfx('glint');
    g.fx.glint(C.x, 150, PALE, 1.8, true);
    yield 0.34;
    g.sfx('splash');
    this.lets(q);
    this.sink = -0.7;
    let met = null,
      t = 0;
    this.f = sign(p.x - this.x || -1);
    this.tick = (dt) => {
      t += dt;
      C.k = damp(C.k, t < 0.3 ? 1 : 0, 20, dt);
      // it comes from under her: whichever way she looks, she can turn it
      if (t < 0.14 && !met && Math.abs(p.x - C.x) < B.reach + 14 && Math.abs(p.cy - 80) < 146)
        met = p.hurt(B.d, -p.f, this, false);
    };
    yield 0.2;
    if (this.turned) this.yes(q);
    yield 0.3;
    this.claw = null;
    this.tick = null;
  }

  // before it takes hold of her it feels about where she stood. Red: there is nothing to turn yet
  *feels(q) {
    const g = this.g,
      p = g.player,
      B = N.zhao.feel,
      T = B.wind * this.k,
      C = (this.claw = { x: p.x, t: 0, k: 0, red: 1 });
    this.fills(q, 0, 0, 0.6);
    g.sfx('drip');
    this.tick = (dt) => {
      C.t += dt;
      if (C.t < T - B.still) C.x = damp(C.x, p.x, 12, dt);
      C.k = damp(C.k, 0.3, 6, dt);
    };
    const at = () => [C.x, 120];
    yield T - 0.34;
    this.shown_ = true;
    g.combat.signal(this, true, 0.34, at);
    g.sfx('glint');
    g.fx.glint(...at(), RED, 1.8, true);
    yield 0.34;
    g.sfx('splash');
    let met = null,
      t = 0;
    this.tick = (dt) => {
      t += dt;
      C.k = damp(C.k, t < 0.2 ? 1 : 0, 18, dt);
      C.red = Math.max(0.001, C.red - dt * 4);
      if (t < 0.12 && !met && Math.abs(p.x - C.x) < B.r && p.y < 150) met = this.bite(C.x, N.zhao.d);
    };
    yield B.gap;
    this.shown_ = false;
  }

  // 六 视线: from his eye to her, and it takes its time. Whatever crosses it aslant has cut it
  *shi(q) {
    const g = this.g,
      p = g.player,
      B = N.shi,
      L = (this.look_ = { t: 0, T: B.wind * this.k, x0: 0, y0: 0, x1: p.x, y1: p.cy, k: 0 });
    const s = sign(p.x - this.x || -1);
    g.sfx('qing', 0);
    this.fills(q, 0.3, -s * 0.7); // he bends over to look at her
    this.tick = (dt) => {
      L.t += dt;
      if (L.t > L.T * B.still || L.cut) return;
      [L.x0, L.y0] = this.spot(q);
      // to her heart, and on into the ground
      const dx = p.x - L.x0,
        dy = Math.min(-60, p.cy - L.y0),
        k = Math.min(3, L.y0 / -dy);
      L.x1 = damp(L.x1, L.x0 + dx * k, 16, dt);
      L.y1 = damp(L.y1, L.y0 + dy * k, 16, dt);
    };
    yield Math.max(0.02, L.T - 0.34);
    if (!L.cut) {
      this.shown_ = true;
      g.combat.signal(this, true, 0.34, () => [lerp(L.x0, L.x1, 0.7), lerp(L.y0, L.y1, 0.7)]);
      g.sfx('glint');
      g.fx.glint(L.x0, L.y0, RED, 1.8);
    }
    for (let t = 0; t < 0.34 && !L.cut; t += 1 / 60) yield 1 / 60;
    this.lets(q);
    if (L.cut) {
      this.yes(q);
      yield 0.3;
      this.look_ = null;
      return;
    }
    g.sfx('shing');
    g.shake(8);
    this.body.tilt = s * 0.5;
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
    this.draught = B.wind * this.k + 0.7;
    this.fills(q, 1.2);
    g.sfx('wind');
    this.tick = (dt) => (this.rise = damp(this.rise, 1, 5, dt));
    yield* this.flash(q, B.wind * this.k, true);
    this.lets(q);
    this.full = -1;
    g.sfx('whale');
    g.sfx('roar');
    g.shake(14);
    this.pain = 1;
    g.fx.impact(this.x, 0, 249);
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
    this.arm = this.jet = this.look_ = this.claw = this.howl = this.gush = this.roll = this.wet = null;
    this.gas.on = 0;
    this.body = { full: 0, tilt: 0, sink: 0 };
    this.sniff = this.lift = this.press = 0;
    for (const e of this.g.foes) if (e.of === this) e.gone = true;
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

  // how he looks for it. A nail that shines has to be where it is: then he holds still
  pose(dt) {
    const G = this.gas,
      still = !!this.lit || !!this.parting || !!this.loose;
    G.x += clamp(G.to - G.x, -1500 * dt, 1500 * dt);
    G.k = damp(G.k, G.on, G.on ? 10 : 5, dt);
    for (const k of ['full', 'tilt', 'sink']) this[k] = damp(this[k], still ? 0 : this.body[k], still ? 18 : 7, dt);
    this.reelV += (-this.reel * 90 - this.reelV * 7) * dt;
    this.reel += this.reelV * dt;
    if (still) this.reel = damp(this.reel, 0, 18, dt);
  }

  update(dt) {
    const g = this.g,
      p = g.player;
    this.base(dt);
    if (this.look_?.cut) this.look_.cut += dt;
    for (const k of ['sealed', 'note', 'protrude', 'vent', 'respite'])
      if (this[k] && (this[k].t += dt) > 0.6) this[k] = null;
    this.poise = -1;
    this.maxHp = 7;
    this.syncNails();
    this.breath += dt * lerp(1.5, 0.8, this.calm) * (1 + this.pain);
    this.pain = damp(this.pain, 0.5 * clamp(this.sore / this.bears), 1.6, dt);
    if ((this.soreT -= dt) < 0 && !this.gush) this.sore = Math.max(0, this.sore - N.sore.cool * dt);
    this.drive(dt);
    this.pose(dt);
    // Keep the actual contact box with the airborne belly. A ground
    // swing below it must not cause hit stop, sparks or free qi.
    this.y = this.lift;
    this.h = N.h * (1 - this.press * 0.17);
    this.w = N.w * (1 + this.press * 0.1);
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
          x: this.x + (q.gap.x - this.x) * (this.w / N.w) + rnd(-14, 14),
          y: q.gap.y * (this.h / N.h) + this.y - 22,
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

  // The six feet stay planted while the body takes a breath. Each wing
  // has its own shoulder, phase and angle. The nails use spot(), never
  // the outline of the moving skin: their timing and hit positions stand.
  shape_(b) {
    const { x, breath: t, calm } = this,
      up = this.rise * 30;
    b.glow(x, 250, 620, [0.45, 0.74, 0.86, 1], 0.12 + 0.04 * Math.sin(t));
    for (let i = 0; i < 6; i++) {
      const u = -230 + i * 92,
        h = 126 - this.lean * u * 0.16 + up * 0.58 + Math.sin(t * 0.8 + i * 1.7) * 6;
      cutout(b, 'bronze', 'dun.foot', x + u, h * 0.5 - 1, i < 3 ? 75 : -75, h, {
        tint: i % 2 ? [0.66, 0.76, 0.86, 1] : [1, 1, 1, 1],
      });
    }
    for (let i = 0; i < 4; i++) {
      const u = -165 + i * 110,
        s = i < 2 ? -1 : 1;
      const angle = s * (0.27 + Math.sin(t * (2.2 - calm) + i * 1.3) * (0.36 - 0.24 * calm));
      const dx = 55 * s,
        dy = 61;
      cutout(
        b,
        'bronze',
        'dun.wing',
        x + u + dx * Math.cos(angle) - dy * Math.sin(angle),
        341 - Math.abs(u) * 0.14 - calm * 36 + up * 1.85 + dy * Math.cos(angle) + dx * Math.sin(angle),
        112 * s,
        124,
        { alpha: 0.92, angle },
      );
    }
    const [, , width, height] = frameOf('bronze', 'dun.body').r;
    // A quiet wash behind the painted outer membrane, a pale centre and
    // travelling ink currents. The liquid body expands against its six legs.
    const swell = Math.sin(t) * 0.021 * (1 - calm * 0.62) + this.pain * 0.017;
    b.quad(x, 183, 757, 361, 0, [0.03, 0.07, 0.12, 0.55], M.INK, 0, 6);
    stamp(
      b,
      'bronze',
      'dun.body',
      (u, v) => {
        const a = u / width - 0.5,
          f = 1 - v / height;
        const X = a * 745 * (1 + swell * (1 - f) + 0.014 * Math.sin(t * 1.3 + f * 7));
        // the breath, on its way under it
        const h = 1 + this.gas.k * 0.13 * Math.exp(-(((X - this.gas.x) / 135) ** 2));
        const Y = (362 + up * 2 - calm * 55) * f * (1 + swell) * h + 42;
        return [x + X + this.rise * (Y - 200) * 0.045, Math.max(9, Y - this.lean * X * 0.19 + Math.cos(a * 8 + t) * 4)];
      },
      { tint: [0.84, 1, 1.08, 1], e: this.pain * 0.03 },
    );
    if (this.gas.k > 0.03) {
      const k = this.gas.k,
        X = x + this.gas.x;
      b.glow(X, 232 + up, 330, [0.42, 0.84, 1, 1], 0.5 * k);
      b.glow(X, 232 + up, 150, [0.84, 0.98, 1, 1], 0.55 * k);
      for (let i = 0; i < 3; i++) {
        const u = (this.t * 0.9 + i / 3) % 1;
        b.quad(X, 232 + up, 90 + 150 * u, 74 + 120 * u, i, [0.7, 0.95, 1, 0.34 * k * (1 - u)], M.RING, 0.8, 0.3);
      }
    }
    b.glow(x - 64, 254 + up, 354, [0.3, 0.66, 0.85, 1], 0.055 + 0.035 * Math.sin(t));
    // Subsurface washes drift in opposite directions. Breathing slows as
    // the holes close and a pale curl settles over the old face.
    const flow = Math.sin(t * 0.67) * (1 - calm * 0.9),
      y = up * 1.3 - calm * 24;
    cutout(b, 'bronze', 'dun.wash', x + 82 - flow * 37, 265 + y, 388, 125, {
      angle: 0.12 - this.lean * 0.1,
      alpha: 0.43,
    });
    cutout(b, 'bronze', 'dun.current', x - 64 + flow * 47, 243 + y, -444, 121 + flow * 11, {
      angle: -0.08 - this.lean * 0.14,
      alpha: 0.31,
    });
    cutout(b, 'bronze', 'dun.current', x + flow * 23, 129 + y, 431, 94, {
      angle: 0.055 - this.lean * 0.13,
      alpha: 0.16 + 0.16 * calm,
    });
  }

  // one hole, and the nail in it
  hole(b, q) {
    const [x, y] = this.spot(q),
      k = 1 - q.heal,
      r = q.m === 'xiao' ? [49, 34] : q.i > 3 ? [41, 34] : [35, 35];
    if (k > 0.03) {
      cutout(b, 'bronze', 'dun.hole', x, y, r[0] * 2 * k, r[1] * 2 * k, {
        angle: (q.i - 3) * 0.13,
        alpha: Math.min(1, 1.6 * k),
      });
      if (q.ooze > 0.05) {
        const h = (Math.min(92, y - 4) + 6 * Math.sin(this.breath + q.i)) * q.ooze;
        cutout(b, 'bronze', 'dun.drip', x - 4, y - h * 0.5 - 4, (q.i & 1 ? 1 : -1) * 42, h, {
          alpha: q.ooze,
          tint: [0.33, 0.43, 0.64, 1],
        });
      }
    }
    if (this.gush && !q.done && !this.gush.k) b.glow(x, y, 100, RED, 0.3 + 0.5 * clamp(this.gush.t / N.gush.wind));
    if (q.i === this.swell) b.glow(x, y, 90, q.i > 1 ? RED : PALE, 0.35 + 0.2 * Math.sin(this.t * 14));
    // The fifth nail itself is visible only in the reflected pass.
    if (q.i === 4 && !q.done && !this.loose) return;
    this.nail(b, q, x, y + (q.fall || 0));
  }

  nail(b, q, x, y) {
    if (q.fall && y < -30) return;
    const s = q.m === 'xiao' ? 1.15 : 1,
      a = (q.out || 0) * 3 * (q.i & 1 ? 1 : -1),
      hot = this.loose ? 0 : q.glow;
    if (q.out) {
      cutout(b, 'bronze', 'dun.out', x, y, 92 * s, 47 * s, { angle: a });
      return;
    }
    cutout(b, 'bronze', q.done ? 'dun.cut' : 'dun.nail', x, y, 53 * s, 53 * s, { e: 0.06 + hot * 0.29 });
    if (q.cracked && !q.done && !this.loose)
      mark(b, 'crack', x, y, 52 * s, 14 * s, q.i % 2 ? -0.77 : 0.77, 0.95, 0.14);
    if (q.i === 1 && this.shell > 0 && !q.done) this.jade(b, x, y);
    if (q.done && !this.loose) {
      // her mark stays in it
      mark(b, 'foam', x, y, 119, 21, 0.02, 0.97, 0.38);
      mark(b, 'ore', x, y, 85, 12, 0.02, 0.78, 0.29);
    }
  }

  jade(b, x, y) {
    const cut = N.shell.n - this.shell;
    relic(b, 'jade', x, y, 114, 109, cut * 0.13, 0.99, 0.11);
    cutout(b, 'bronze', 'dun.nail', x, y, 63, 60, { tint: [0.41, 1.17, 1.14], e: 0.23 });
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
    // Off the ground, or flat upon it: the whole of him, nails and all.
    // Nothing shines and nothing can be gone through meanwhile, so the seams may stay where place() has them.
    // The same for how he fills, leans (more than nothing: to the left) and sinks. His feet stay down
    const lean = this.tilt + this.reel * 2.2;
    if (
      Math.abs(this.press) > 0.01 ||
      this.lift > 0.5 ||
      Math.abs(this.full) + Math.abs(this.sink) + Math.abs(lean) > 0.01
    ) {
      const wide = 1 + this.press * 0.1 + this.full * 0.035 + this.sink * 0.04,
        high = 1 - this.press * 0.17 + this.full * 0.06 - this.sink * 0.12;
      for (let i = 0, d = o.d; i < o.n * STRIDE; i += STRIDE) {
        const dx = d[i] - this.x,
          y = d[i + 1];
        d[i] = this.x + dx * wide - y * lean * 0.16;
        d[i + 1] = y * high + dx * lean * 0.1 * clamp(y / 120) + this.lift;
      }
    }
    if (b.n + o.n > b.max) return;
    b.stamped ||= o.stamped;
    b.relics ||= o.relics;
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
      wx = A.x - A.s * 50,
      [, , width, height] = frameOf('bronze', 'dun.arm').r;
    // Carry the segments on the normal to the sweep. The palm remains
    // centred on the original contact position, including when parried.
    stamp(b, 'bronze', 'dun.arm', (u, v) => {
      const t = u / width,
        a = 1 - t,
        dx = a * (kx - x0) + t * (wx - kx),
        dy = a * (ky - y0) + t * (A.y - ky),
        d = Math.hypot(dx, dy) || 1,
        h = (0.5 - v / height) * (91 - t * 21) * A.s;
      return [
        a * a * x0 + 2 * a * t * kx + t * t * wx - (h * dy) / d,
        a * a * y0 + 2 * a * t * ky + t * t * A.y + (h * dx) / d,
      ];
    });
    cutout(b, 'bronze', 'dun.fist', A.x, A.y, 139 * A.s, 103, { angle: A.stuck ? 0 : -A.s * 0.12 });
  }

  claws(b) {
    const C = this.claw,
      k = clamp(C.k);
    b.quad(C.x, 4, 300, 22, 0, [0.01, 0.01, 0.02, 0.9], M.INK, 0, 3);
    if (C.red) split(b, C.x, 0, N.zhao.feel.r * 2, clamp(C.t), C.red);
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 52,
        h = (180 - Math.abs(u) * 0.5) * k;
      if (k > 0.01)
        cutout(b, 'bronze', 'dun.claw', C.x + u * 1.09, h * 0.5, (u < 0 ? 1 : -1) * (64 + 24 * k), h + 6, {
          alpha: clamp(k * 4),
        });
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

  // under him, while the long breath runs: where it will be wet, and where a nail keeps it dry
  places(b) {
    const { L, dry, t, T } = this.wet,
      k = clamp((t / T) * 1.5),
      step = N.guan.step;
    for (const w of L) b.quad(w.x, 4, step * 1.05 * k, 20, 0, [0.02, 0.03, 0.05, 0.66 * k], M.INK, 0, w.r + 5);
    for (const r of dry) {
      const x = this.x + r * step,
        q = this.nails.find((v) => v.x === ROW[r + 3]);
      const c = [1, 0.9, 0.62, 1];
      mark(b, 'ore', x, 6, step * 1.07, 27, 0, 0.86 * k, 0.24);
      b.glow(x, 12, 68, GOLD, 0.29 * k);
      for (let i = 0; i < 4; i++) {
        // it is dry there: dust goes up from it
        const u = (hash(i * 7.3 + r) + t * (0.35 + 0.2 * hash(i + r))) % 1;
        b.glow(x + (hash(i * 3.1 + r) - 0.5) * step * 0.7, 10 + u * 130, 15, c, 0.75 * k * Math.sin(u * PI));
      }
      if (!q.done) continue;
      const [X, Y] = this.spot(q);
      const pts = Array.from({ length: 12 }, (_, i) => {
        const v = i / 11;
        return [lerp(X, x, v) + Math.sin(v * PI) * Math.sin(t * 4 + v * 6) * 9, lerp(Y - 20, 8, v)];
      });
      braid(b, pts, t, 7, 0.63 * k, true);
    }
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
        split(b, J.x, 0, N.xi.w * 2, k);
        inkPath(b, J.nx, J.ny, J.x, 8, k, true);
      } else {
        const a = clamp(1 - (J.k - 0.16) / 0.26);
        const dx = J.nx - J.x,
          len = hyp(dx, J.ny);
        mark(b, 'jet', J.x, 0, N.xi.w * 2.9, len * 1.06, -Math.atan2(dx, J.ny), a, 0.03, null, 0.5, 0.03);
        for (const dir of [-1, 1]) mark(b, 'spray', J.x, 0, dir * 114, 65, 0, a * 0.78, 0.09, null, 0.04, 0.084);
      }
    }
    if (this.gush && !this.gush.k) {
      const k = clamp(this.gush.t / N.gush.wind);
      split(b, this.x, 0, N.gush.reach * 2, k);
    }
    if (this.wet) {
      this.places(b);
      const W = this.wet;
      if (W.kept != null || W.held > 0) {
        const x = this.x + (W.kept ?? W.at) * W.step;
        mark(b, 'foam', x, 9, W.step * 0.94, 31, 0, clamp(W.held / 0.46), 0.35);
        if (W.kept != null) relic(b, 'carp', x + 8 * Math.sin(W.t * 4), 29, 76, 43, 0.18, 0.84, 0.14);
      }
    }
    if (this.respite) {
      const { x, t, q } = this.respite,
        k = clamp(t / 0.56);
      mark(b, 'ore', lerp(x, q.gap.x, k), lerp(17, q.gap.y, k) + Math.sin(k * PI) * 33, 56, 17, 0.4, 1 - k, 0.72);
    }
    if (this.sealed) {
      const { x, y, t, dir } = this.sealed;
      rupture(b, x, y, 182, t / 0.5, dir, 'jade');
    }
    if (this.protrude?.q.lit) {
      const { q, t } = this.protrude;
      const [x, y] = this.spot(q);
      for (const s of [-1, 1])
        mark(b, 'ore', x + s * 55 * t, y, s * 145, 26, 0, clamp(1 - t / 0.48), 0.67, null, 0.1, 0.5);
    }
    if (this.note) {
      const { x, t } = this.note;
      mark(b, 'chime', x, 62, 91, 116, t * 0.2, clamp(1 - t / 0.4), 0.27);
    }
    if (this.vent) {
      const u = this.vent.t;
      const reach = Math.min(N.gush.reach, 170 + u * N.gush.v);
      for (const d of [-1, 1]) {
        mark(
          b,
          'jet',
          this.x + d * (reach - 41),
          20,
          d * 172,
          284,
          -d * 0.6,
          clamp(1 - u / 0.46),
          0.12,
          [1.2, 0.28, 0.16],
          0.51,
          0.12,
        );
        mark(b, 'crack', this.x + d * reach * 0.5, 13, reach, 57, 0, clamp(1 - u / 0.54), 0.13);
      }
    }
    const R = this.roll;
    if (R && !R.k) {
      const k = clamp(R.t / R.T),
        W = N.fan.half * 2;
      b.quad(R.x, 4, W * (0.3 + 0.7 * k), 30, 0, [0.01, 0.01, 0.02, 0.25 + 0.5 * k], M.INK, 0, 5);
      split(b, R.x, 0, W, k);
    }
    const L = this.look_;
    if (L) {
      const k = clamp(L.t / L.T);
      if (L.cut) {
        const a = clamp(1 - L.cut * 3);
        const x = lerp(L.x0, L.cx, a),
          y = lerp(L.y0, L.cy, a);
        if (a > 0)
          braid(
            b,
            [
              [L.x0, L.y0],
              [(L.x0 + x) / 2, (L.y0 + y) / 2 + 23 * (1 - a)],
              [x, y],
            ],
            L.t,
            13,
            a,
          );
        rupture(b, L.cx, L.cy, 139, L.cut / 0.3, 1, 'silk');
      } else if (!L.k) {
        // Only the locked line takes a cut. The winding runs at the
        // same angle as the hit, not at the angle of the moving head.
        inkPath(b, L.x0, L.y0, L.x1, L.y1, k, true);
        if (k >= N.shi.still) {
          const P = Array.from({ length: 13 }, (_, i) => [lerp(L.x0, L.x1, i / 12), lerp(L.y0, L.y1, i / 12)]);
          braid(b, P, L.t, 12, 0.91);
          const [x, y] = P[7];
          mark(b, 'knot', x, y, 38, 38, 0.14, 0.98, 0.29);
        }
      } else {
        const points = [
          [L.x0, L.y0],
          [L.x1, L.y1],
        ];
        brush(b, 'soot', points, 153, clamp(1 - L.k / 0.34) * 0.85);
        brush(b, 'cinnabar', points, 120, clamp(1 - L.k / 0.31));
        castDown(b, L.x0, L.y0, L.x1, L.y1, L.k, 0.31, 25);
        strikeRoot(b, L.x1, L.y1, L.k, 0.31, 36);
      }
    }
    if (this.draught > 0) {
      const k = clamp(this.draught * 3),
        W = N.xiao.wide;
      for (let i = 0; i < 9; i++) {
        const u = (hash(i * 3.7) + t * (0.7 + hash(i) * 0.4)) % 1,
          x = this.x + (hash(i * 9.1) - 0.5) * 2 * W;
        mark(b, 'wind', x, u * 460, 53, 172, Math.sin(t + i) * 0.11, 0.66 * k * Math.sin(u * PI), 0.23);
      }
    }
    if (this.howl) {
      const u = this.howl.t,
        r = 160 + u * 3600;
      for (const s of [-1, 1])
        mark(b, 'surge', this.x + s * r, 0, s * 196, 102, 0, clamp(1 - u * 2.4), 0.32, [1.38, 0.42, 0.27], 0.82, 0.04);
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
