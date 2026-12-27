// 影主 · 罔两: the shadow at 子休's feet. When its master went it became the master of all the others, and for a hundred years it has bowed to the one down there.
// First 借相: ink that takes the shape of those who kept the pillars before it, one after the other. What undid them undoes it too; nobody says so.
// Then 墨蝶: it is her. Everything of 另一只 (self.js), only that his red roads are her own last three, walked once more. Across half of them before his blade is home (S or W and a side, K; L), and the scabbard is empty.
// The water shows nothing where it stands: it is a shadow already.
// 挑战 (g.challenge): every shape first does what has to be run from and goes straight on into what undoes it; and she, too, drives before she draws her roads.
import { chance, clamp, damp, hash, lerp, PI, pick, rnd, sign, TAU } from '../util.js';
import { Figure, frameOf, stamp } from '../figure.js';
import { M, STRIDE } from '../batch.js';
import { gapOf, joint } from '../gap.js';
import { floorMark } from './ge.js';
import { blot } from './blot.js';
import { Pillar } from './pillar.js';
import { cutout } from '../drawings/cutout.js';
import { roomFor, glide } from './footwork.js';
import { Self } from './self.js';
import { drawSleeve, sleeves } from './sleeve.js';

const N = {
  hp: 5000,
  need: 24,
  turn: [0.5],
  slow: [1, 1],
  rest: [0.38, 0.33],
  each: 2, // blows in one shape before it takes the next
  shown: 2, // so many times a shape may go by unbroken before the game says how
  // ---- in the shape of 伶人
  xiu: { wind: { first: 0.7, then: 0.6 }, d: 13, reach: 760 },
  pu: { wind: 1.4, d: 17, r: 140, wave: 11 },
  // ---- of 庖丁. show: how long the line in him stays
  pi: { wind: 0.65, d: 13, v: 1500 },
  zhi: { wind: 0.8, d: 18, v: 520 },
  show: 2.2,
  // ---- of 鲋鱼王. hold: how long her seam stays in him
  li: { wind: 0.95, d: 15, v: 1500 },
  wei: { wind: 0.75, d: 13 },
  hold: 3,
  broke: 130, // what it takes out of it to lose a shape
  off: 0.54, // so long it needs to pull itself together after a shape has been broken
  // ---- and her
  half: 0.55, // how often it walks her roads
  xun: { wind: 1.0, go: 0.14 },
  combo: { wind: { first: 0.75, then: 0.32, last: 0.35 } },
  moths: { n: [5, 7], wind: 0.55, d: 9, v: 470 },
  pass: { n: [[3], [3]], wind: { first: 1, then: 0.38 }, d: 11, home: [0.95, 0.95], click: 21 },
  drop: { wind: 0.34, d: 15, wave: 10 },
  behind: { gone: 0.62, wind: { first: 0.5, then: 0.34 } },
  guard: { school: '借相', answer: '识破旧招', bank: 0.14, opening: 0.13, n: 3, through: 0.32, open: 2.95, worth: 1.5 },
  guard2: { school: '红路', answer: '斜穿红路', bank: 0.1, opening: 0.075, n: 1, through: 0.3, open: 2.9, worth: 1.5 },
  slant: 0.3,
  reach: 44,
  stall: 0.3,
  // ---- 挑战. link: between the two halves of one phrase; show: how long the line in the cook stays; roads: what comes before every 循痕; mild: from so many defeats on it is as it always was
  hard: {
    moves: { ling: ['pu', 'xiu'], pao: ['zhi', 'pi'], fu: ['wei', 'li'] },
    link: 0.14,
    rest: 0.3,
    show: 1.8,
    roads: [['luo', 'lian'], ['die'], ['lian']],
    mild: 3,
  },
};
const SEEN = { k: [], big: '你见过他们' },
  HER = { k: [['S'], '或', ['W'], '加左右，再按', ['K'], '斜穿他的红路', ['L'], '归鞘'], big: '他会你会的' },
  RED = [1, 0.12, 0.05, 1],
  INK = [0.028, 0.03, 0.045, 1],
  EDGE = [0.36, 0.42, 0.62, 1],
  BRONZE = [0.44, 0.34, 0.2, 1],
  // whose shape: its painting, how wide and tall it is, what it does, and what undid the one it belongs to
  SHAPE = {
    ling: {
      cast: [
        'boss',
        'actor',
        { scale: 0.92, hip: 100, first: 'stand', names: { run: 'stand', hover: 'leap', down: 'kneel' } },
      ],
      w: 34,
      h: 206,
      moves: ['xiu', 'pu'],
      tell: { k: [['白光', ''], ['J'], '格开，袖子就裂'], big: '你见过他们' },
    },
    pao: {
      cast: [
        'carve',
        'cook',
        { scale: 0.92, hip: 100, first: 'stand', names: { run: 'stand', hover: 'rise', down: 'kneel' } },
      ],
      w: 34,
      h: 206,
      moves: ['pi', 'zhi'],
      tell: { k: [['K'], '顺着他身上的金线', ['L'], '归鞘'], big: '你见过他们' },
    },
    fu: {
      cast: ['boss', 'self', { scale: 0.98, hip: 82, first: 'hover' }],
      w: 150,
      h: 130,
      moves: ['li', 'wei'],
      tell: { k: [['K'], '迎着它穿过去', ['L'], '归鞘'], big: '你见过他们' },
    },
    die: {
      cast: [
        'mirror',
        'ying',
        {
          scale: 0.98,
          hip: 82,
          first: 'stand',
          names: { spin: 'cut', dash: 'cut', plunge: 'hover', hurt: 'wind', sh1: 'wind', sh2: 'down' },
        },
      ],
      w: 26,
      h: 178,
      moves: [],
    },
  };

const SHAPE_MOVES = Object.fromEntries(Object.entries(SHAPE).map(([k, q]) => [k, q.moves]));

export class Ying extends Self {
  static is = {
    name: '影主 · 罔两',
    ages: ['借相', '墨蝶'],
    turn: N.turn,
    moves: {
      xiu: ['连袖', '白'],
      pu: ['扑落', '地'],
      pi: ['批郤', '白'],
      zhi: ['直斩', '红'],
      li: ['犁水', '红'],
      wei: ['甩尾', '白'],
      xun: ['循痕', '红', 2],
      lian: ['连斩', '白', 2],
      luo: ['落影', '红', 2],
      die: ['墨蝶', '弹', 2],
    },
  };

  constructor(g, o) {
    super(g, { ...o, name: '影主 · 罔两' }, { ...N, guard: { ...N.guard, tell: SEEN } });
    this.hard = !!g.challenge;
    this.frayed = 0; // sleeves of the actor's that are torn already
    this.phrase = 0; // which of her ways of driving comes next
    this.figs = Object.fromEntries(Object.entries(SHAPE).map(([k, q]) => [k, new Figure(...q.cast)]));
    for (const r of Object.values(this.figs)) r.tint = [0.17, 0.18, 0.26, 1];
    this.figs.die.tint = [0.84, 0.97, 1, 1];
    this.torn_ = new Set(); // the shapes that have been seen through
    this.fails = { ling: 0, pao: 0, fu: 0 };
    this.steps = []; // her last roads
    this.did = 0;
    this.vis = 0;
    this.hook = 0;
    this.grown = 0;
    this.sink = 0;
    this.be('die');
    this.x = this.mid + 240;
  }

  // ---- what it is just now
  be(k) {
    const q = SHAPE[k];
    this.shape = k;
    this.rig = this.figs[k];
    this.rig.fresh = true;
    this.rig.stop();
    this.w = q.w;
    this.h = q.h;
    this.vis = this.hook = 0;
    this.gap_ = null;
    this.rig.update(0.001, this.x, this.y, this.f, 'stand');
  }

  // it runs together, and stands up as somebody else
  *turnTo(k) {
    if (this.shape === k) return;
    const g = this.g;
    g.sfx('wipe');
    g.fx.ink(this.x, this.y + 70, 10, 260);
    this.vx = 0;
    this.squat = 1;
    // The next stolen form steps out of the ink at its own reach.
    const step = k === 'ling' || k === 'pao';
    const to =
      step && Math.abs(g.player.x - this.x) < 220
        ? roomFor(this, k === 'ling' ? 395 : 270, 215, 110, this.lock)
        : this.x;
    yield 0.16;
    this.be(k);
    g.fx.ink(this.x, this.y + 60, 8, 220);
    if (this.x !== to) yield* glide(this, to, 0.29);
    else yield 0.22;
  }

  *enter() {
    const g = this.g,
      p = g.player,
      L = this.script.in || [];
    p.ctl = false;
    p.vx = 0;
    this.f = -1;
    g.cam.look = [this.mid, 0.6];
    this.fr = 'stand';
    yield 0.7;
    g.sfx('drip');
    g.fx.ink(this.x, 20, 12, 160);
    this.up = 1;
    yield 1.3;
    if (!g.tries) {
      yield* this.talk(L.slice(0, 4));
      yield g.fast && !g.slowTalk ? 0.02 : 0.9;
      yield* this.talk(L.slice(4));
    }
    g.ui.chapter('影主', '罔两', 2200);
    g.sfx('gong');
    yield 0.8;
    g.cam.look = null;
    p.ctl = true;
    this.st = 'fight';
    this.next(0.4);
  }

  // ---- what comes next
  *think(w) {
    const g = this.g;
    this.rig.stop();
    this.fr = null;
    const fish = this.shape === 'fu',
      want = fish ? 420 : this.shape === 'ling' ? rnd(300, 420) : rnd(210, 320);
    this.tick = (dt) => {
      const dx = g.player.x - this.x,
        d = Math.abs(dx);
      this.f = sign(dx || 1);
      const v = d > want + 40 ? this.f : d < want - 60 ? -this.f * 0.6 : 0;
      this.vx = damp(this.vx, v * (this.phase > 1 ? 650 : 505), 10, dt);
    };
    yield w;
    this.tick = null;
    if (g.player.dead) return void this.next(1);
    const m = this.force || this.choose();
    this.force = null;
    this.last2 = this.last;
    this.last = m;
    yield* this[m](1);
    this.next(!this.strict ? this.by(N.rest) : this.linked ? N.hard.link : N.hard.rest);
  }

  // 挑战, and she has not lost to it so often yet that it gives way
  get strict() {
    return this.hard && this.g.tries < N.hard.mild;
  }

  // 挑战: what undoes it can be done to it now
  get challengeWindow() {
    if (!this.hard || this.st !== 'fight') return false;
    return !!(this.gap || this.charge || this.hook > 0 || this.home || (this.shape === 'ling' && this.last === 'xiu'));
  }

  // is what comes next the second half of this
  get linked() {
    if (this.phase > 1) return this.queue?.length > 0;
    return this.did === 1 && !this.torn_.has(this.shape);
  }

  choose() {
    if (this.phase > 1 && this.strict) {
      if (!this.queue?.length) this.queue = [...N.hard.roads[this.phrase++ % N.hard.roads.length], 'xun'];
      return this.queue.shift();
    }
    if (this.phase > 1) {
      if (this.last !== 'xun' && (this.last2 !== 'xun' || rnd() < N.half)) return 'xun';
      return pick(['lian', 'luo', 'die', 'lian'].filter((m) => m !== this.last));
    }
    if (this.shape === 'die' || this.did >= N.each || this.torn_.has(this.shape)) this.other();
    return (this.strict ? N.hard.moves : SHAPE_MOVES)[this.turnsTo ?? this.shape][this.did++ % 2];
  }

  // the next of the three that has not been seen through yet
  other() {
    const L = ['ling', 'pao', 'fu'],
      free = L.filter((k) => !this.torn_.has(k));
    if (this.turnsTo && this.did >= N.each && !this.torn_.has(this.turnsTo)) this.fails[this.turnsTo]++;
    const i = L.indexOf(this.turnsTo);
    this.turnsTo = [1, 2, 3].map((n) => L[(i + n + 3) % 3]).find((k) => free.includes(k)) || L[0];
    this.did = 0;
    this.tellOf(this.turnsTo);
  }

  tellOf(k) {
    const g = this.g,
      late = this.fails[k] >= N.shown;
    if (this.toldAll && !late) return;
    if (late) this.fails[k] = 0;
    this.toldAll = 1;
    const h = (g.hintNow = late ? SHAPE[k].tell : SEEN);
    g.after(late ? 5.5 : 3.2, () => g.hintNow === h && (g.hintNow = null));
  }

  // ---- a shape has been broken the way its owner was
  shed(k) {
    if (this.phase > 1 || this.over || this.open || this.shape !== k || this.torn_.has(k)) return;
    const g = this.g;
    this.torn_.add(k);
    this.fails[k] = 0;
    this.whole = true;
    this.hurtBy(N.broke);
    this.whole = false;
    if (this.over) return;
    g.sfx('break');
    g.fx.ink(this.x, this.cy, 22, 420);
    g.fx.petals(this.x, this.cy, 20, [INK, EDGE], 520, 0.1);
    g.popAt(this.x, this.y + this.h + 60, { ling: '伶', pao: '庖', fu: '鲋' }[k], {
      size: 10,
      color: '#0b0a0c',
      life: 900,
    });
    if (this.wear(1)) return;
    this.halt();
    this.onBreak();
    this.did = N.each;
    this.fails[k] = -1;
    this.stunT = N.off;
    this.st = 'stun';
    this.off = true;
    this.be('die');
  }

  expose() {
    if (this.phase === 1) this.be('die');
    super.expose();
  }

  recover() {
    super.recover();
    this.torn_.clear();
    this.frayed = 0;
    if (this.phase === 1) this.did = N.each;
  }

  onBreak() {
    super.onBreak();
    this.spot = this.trace = this.sleeve = null;
    this.charge = 0;
    this.hook = 0;
  }

  onParry(p, fine) {
    super.onParry(p, fine);
    // 挑战: one sleeve turned is a blow kept off. It tears when the other follows, or when the first was met to the point
    if (this.last === 'xiu') !this.strict || fine || ++this.frayed > 1 ? this.shed('ling') : this.fray();
    if (this.strict && this.last === 'pi' && fine && !this.over) this.bare(); // thrown off, and the line lies open
  }

  // it has given, and still holds
  fray() {
    const g = this.g;
    g.sfx('wipe');
    g.fx.petals(this.x + this.f * 120, this.y + 112, 9, [INK, EDGE], 420, 0.1);
    this.refuse('裂', this.h + 60, 0.4);
  }

  onCut(n, lines, ins, gold, L = []) {
    if (this.parting) return super.onCut(n, lines, ins, gold, L);
    const own = this.shape === 'pao' && L.some((s) => s.gap && s.gap.src === this),
      in_ = this.shape === 'fu' && this.hook > 0,
      r = super.onCut(n, lines, ins, gold, L);
    if (!this.over && own) this.shed('pao');
    if (!this.over && in_) this.shed('fu');
    return r;
  }

  get answer() {
    return this.phase > 1 && !this.strict ? 'xun' : null;
  }

  // a seam of hers: remembered, for later; or it has gone into the fish
  crossed(s) {
    super.crossed(s);
    if (this.parting || this.over) return;
    if (!s.gap) this.steps = this.steps.concat({ a: s.a.slice(), b: s.b.slice() }).slice(-3);
    if (this.shape !== 'fu' || !(this.charge > 0)) return;
    const x = (s.a[0] + s.b[0]) / 2;
    // against the way it swims, somewhere along what it has swum
    if ((s.b[0] - s.a[0]) * this.f > 0) return;
    if (x < Math.min(this.ran, this.x) - 240 || x > Math.max(this.ran, this.x) + 240) return;
    this.hook = N.hold;
    this.g.sfx('snag');
    this.g.fx.spark(this.x, this.cy, 0, 16, [0.6, 0.95, 1, 1], 900, 1.4);
    s.t = 0;
  }

  // the line in the cook. Hers to go along
  get gap() {
    return this.parting
      ? super.gap
      : this.shape === 'pao' && this.vis > 0 && !this.over && (this.st !== 'stun' || (this.strict && this.off))
        ? this.gap_
        : null;
  }

  onThread(p) {
    if (super.onThread(p)) return true;
    this.vis = Math.max(this.vis, 1.8);
    this.g.sfx('qing', 6);
    this.rig.flash = 0.05;
  }

  bare() {
    this.vis = this.strict ? N.hard.show : N.show;
    this.gap_ = gapOf(this, this.x, this.cy, pick([0, 0, 0.5]) * -this.f, 104);
    this.g.sfx('qing', 3);
  }

  // ---- 伶人
  *xiu() {
    yield* this.turnTo('ling');
    yield* sleeves(this, N.xiu);
  }

  // up, and down again where the ring is
  *pu() {
    yield* this.turnTo('ling');
    const g = this.g,
      p = g.player,
      B = N.pu;
    this.rig.play('c', [
      [0.2, 'leap', { sy: 0.8 }, {}],
      [9, 'leap', {}, {}],
    ]);
    g.sfx('jump');
    const Q = (this.spot = { x: p.x, r: B.r, t: 0, T: B.wind }),
      y1 = 430;
    this.float = true;
    this.ground = false;
    this.vx = this.vy = 0;
    this.tick = (dt) => {
      Q.t += dt;
      if (Q.t < B.wind - 0.42) Q.x = clamp(damp(Q.x, p.x, 9, dt), this.lock[0] + 90, this.lock[1] - 90);
      this.x = damp(this.x, Q.x, 6, dt);
      const u = clamp((Q.t - B.wind + 0.12) / 0.12);
      this.y = u ? lerp(y1, 0, u * u) : damp(this.y, y1, 7, dt);
      if (u) this.fr = 'slam';
    };
    yield* this.lead(B.wind, true);
    this.tick = null;
    this.y = 0;
    this.spot = null;
    this.float = false;
    this.ground = true;
    this.rig.play('land', [[0.5, 'slam', { sy: 0.8, sx: 1.12 }, {}]]);
    this.fr = null;
    g.sfx('slam');
    g.sfx('splash');
    g.shake(13, 0, -10);
    g.fx.ring(this.x, 6, 230, RED, 1.7, 0.4, 0.25);
    this.strike([this.x, 40, B.r, 50], B.d, true);
    g.wave(this.x + 60, 0, 1, B.wave);
    g.wave(this.x - 60, 0, -1, B.wave);
    yield 0.4;
  }

  // ---- 庖丁
  *pi() {
    yield* this.turnTo('pao');
    const g = this.g,
      p = g.player,
      B = N.pi;
    yield* this.close(300);
    this.f = sign(p.x - this.x || 1);
    this.rig.play('w', [[0.7, 'side', { x: 0 }, { x: -22, r: 0.08 }]]);
    yield* this.white(B.wind);
    this.rig.play('h', [
      [0.12, 'thrust', { sx: 1.2, x: 26 }, { x: 10 }],
      [0.6, 'thrust', { x: 10 }, {}],
    ]);
    g.sfx('swing', 3);
    this.vx = this.f * B.v;
    this.arc(10, 104, 96, 240, { a0: 1.2, a1: -1, sq: 0.4 });
    yield* this.bite(0.16, 9, () => [this.x + this.f * 100, this.y + 100, 118, 52], B.d, false);
    this.vx = 0;
    this.bare();
    yield 0.77;
  }

  *zhi() {
    yield* this.turnTo('pao');
    const g = this.g,
      p = g.player,
      B = N.zhi;
    yield* this.close(230);
    this.f = sign(p.x - this.x || 1);
    this.rig.play('w', [[0.9, 'rise', { y: 0 }, { y: 6, sy: 1.05 }]]);
    yield* this.lead(B.wind, true);
    this.rig.play('h', [
      [0.1, 'crush', { sy: 0.9, x: 20 }, { x: 8 }],
      [0.7, 'crush', { x: 8 }, {}],
    ]);
    this.vx = this.f * B.v;
    g.sfx('swing', 4);
    g.sfx('slam');
    g.shake(12, 0, -9);
    this.arc(20, 90, 120, 280, { a0: 2.2, a1: -1.1, c: [1, 0.24, 0.14, 1] });
    yield* this.bite(0.14, 7, () => [this.x + this.f * 128, this.y + 110, 128, 110], B.d, true);
    this.vx = 0;
    if (this.strict) return void (yield 0.16); // on, before anybody can look for the line
    this.bare();
    yield 0.8;
  }

  *bite(T, k, box, d, red) {
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      this.vx = damp(this.vx, 0, k, dt);
      if (t < T && !done && this.strike(box(), d, red)) done = 1;
    };
    yield 0.32;
    this.tick = null;
  }

  // ---- 鲋鱼王
  *li() {
    yield* this.plough();
    // 挑战: from the wall it comes back once more, unless a seam of hers holds it
    if (this.strict && !this.hook && !this.g.player.dead) yield* this.plough();
  }

  *plough() {
    yield* this.turnTo('fu');
    const g = this.g,
      p = g.player,
      B = N.li,
      [a, b] = this.lock;
    this.f = sign(p.x - this.x || 1);
    this.vx = 0;
    // it needs a run at her: back first
    this.tick = (dt) => (this.vx = damp(this.vx, -this.f * (Math.abs(p.x - this.x) < 460 ? 560 : 90), 6, dt));
    this.rear = 1;
    yield* this.lead(B.wind, true);
    this.rear = 0;
    g.sfx('splash');
    g.sfx('dash', 1);
    this.charge = 1;
    this.ran = this.x;
    let hit = 0,
      t = 0;
    this.tick = (dt) => {
      t += dt;
      const end = this.f > 0 ? this.x > b - 190 : this.x < a + 190;
      if (end) t = 9;
      this.vx = end ? 0 : this.f * B.v;
      if (chance(dt * 60))
        g.fx.add({
          x: this.x + this.f * rnd(60, 200),
          y: rnd(0, 20),
          vx: rnd(-200, 200),
          vy: rnd(200, 620),
          g: 1500,
          drag: 0.3,
          life: 0.7,
          size: rnd(5, 11),
          c: [0.7, 0.88, 1, 1],
          m: M.DISC,
          e: 0.4,
        });
      if (!hit && Math.abs(p.x - this.x) < 176 && p.cy < this.y + 170) {
        hit = 1;
        p.hurt(B.d, this.f, this, true);
      }
    };
    while (t < 0.85) yield 0.03;
    this.tick = (dt) => (this.vx = damp(this.vx, 0, 7, dt));
    yield 0.12;
    this.charge = 0;
    yield 0.38;
  }

  *wei() {
    yield* this.turnTo('fu');
    const g = this.g,
      p = g.player,
      B = N.wei;
    yield* this.close(250);
    this.f = sign(p.x - this.x || 1);
    this.lash = -1;
    yield* this.white(B.wind);
    this.lash = 1;
    g.sfx('swing', 4);
    g.sfx('splash');
    this.arc(60, 70, 150, 300, { a0: 2.6, a1: -0.7, sq: 0.6 });
    yield* this.bite(0.14, 8, () => [this.x + this.f * 170, this.y + 84, 170, 60], B.d, false);
    this.lash = 0;
    yield 0.6;
  }

  // ---- and her
  *lian(k) {
    yield* this.turnTo('die');
    yield* this.combo(k);
  }

  *luo(k) {
    yield* this.turnTo('die');
    yield* this.drop(k);
  }

  *die(k) {
    yield* this.turnTo('die');
    yield* this.moths(k);
  }

  // where she has gone; and if she has not gone anywhere, straight at where she stands
  roadsOf() {
    const p = this.g.player,
      [a, b] = this.lock,
      in_ = ([x, y]) => [clamp(x, a + 40, b - 40), clamp(y, 60, 560)],
      L = this.steps
        .map((s) => ({ a: in_(s.a), b: in_(s.b) }))
        .filter((s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) > 110);
    for (let i = 0; L.length < 2 && i < 2; i++) {
      const s = i ? -1 : sign(p.x - this.x || 1);
      L.push({ a: in_([p.x - s * 260, p.cy + i * 90]), b: in_([p.x + s * 260, p.cy - i * 20]) });
    }
    return L;
  }

  // 循痕: her last three, once more. First all of them light up, then it goes along them, and then its blade goes home
  *xun(k) {
    yield* this.turnTo('die');
    const g = this.g,
      p = g.player,
      L = this.roadsOf();
    this.torn = 0;
    this.trace = { L, t: 0, T: N.xun.wind };
    this.vx = this.vy = 0;
    this.float = true;
    this.f = sign(L[0].a[0] - this.x || 1);
    this.rig.play('w', [
      [0.14, 'wind', { sy: 0.96 }, { sy: 0.88, sx: 1.05, x: -8 }],
      [2, 'wind', { sy: 0.88, sx: 1.05, x: -8 }, { sy: 0.84, sx: 1.07, x: -18 }],
    ]);
    // Draw up to the start of the stolen path as it appears, rather
    // than snapping to a remote point at the instant the dash begins.
    const x0 = this.x,
      y0 = this.y;
    this.tick = (dt) => {
      const u = clamp((this.trace.t += dt) / (N.xun.wind - 0.34));
      const t = u * u * (3 - 2 * u);
      this.x = lerp(x0, L[0].a[0], t);
      this.y = lerp(y0, Math.max(0, L[0].a[1] - this.h / 2), t);
    };
    yield* this.lead(N.xun.wind, true);
    this.trace = null;
    for (let i = 0; i < L.length; i++) {
      const { a, b } = L[i],
        an = Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0]));
      this.scatter();
      this.f = sign(b[0] - a[0] || 1);
      this.rig.fresh = true;
      this.rig.play('dash', [
        [0.06, 'dash', { sx: 1.3, sy: 0.8, r: an }, { r: an }],
        [1, 'dash', { r: an }, { r: an }],
      ]);
      g.sfx('dash', 2);
      let t = 0,
        hit = 0;
      this.tick = (dt) => {
        t += dt;
        const u = clamp(t / N.xun.go);
        this.x = lerp(a[0], b[0], u);
        this.y = Math.max(0, lerp(a[1], b[1], u) - this.h / 2);
        this.gt = (this.gt || 0) - dt;
        if (this.gt <= 0) {
          this.gt = 0.022;
          this.snapG = 1;
        }
        if (!hit && Math.hypot(p.x - this.x, (p.cy - this.cy) * 0.6) < 42) {
          hit = 1;
          p.hurt(N.pass.d, this.f, this, true);
        }
      };
      yield N.xun.go + 0.02;
      this.tick = null;
      this.roads.push({ a, b, t: 0, sd: rnd(9) });
      g.sfx('seam', i + 1);
      yield 0.04;
    }
    yield* this.shut(L.length, k);
  }

  scatter() {
    const g = this.g;
    g.sfx('flap');
    for (let i = 0; i < 9; i++)
      g.fx.fly(this.x + rnd(-22, 22), this.y + rnd(10, 140), {
        c: [0.2, 0.22, 0.34, 1],
        size: rnd(10, 19),
        life: rnd(0.5, 1.2),
      });
  }

  // half of it is gone: now it is her
  ages(ph) {
    this.phase = ph;
    this.G = { ...N.guard2, tell: HER };
    this.left = this.kept = 1;
    this.opened = 0;
    this.halt();
    this.onBreak();
    this.torn_.clear();
    this.run(this.becomes());
  }

  *becomes() {
    const g = this.g;
    yield* this.turnTo('die');
    this.vx = 0;
    this.fr = 'stand';
    this.scatter();
    this.scatter();
    g.sfx('gong');
    this.bark(this.script.p2);
    const h = (g.hintNow = HER);
    g.after(6, () => g.hintNow === h && (g.hintNow = null));
    yield 1.1;
    this.force = this.strict ? null : 'xun';
    this.queue = null;
    this.next(0.2);
  }

  // ---- the end of it. It is not killed: it steps back, and sits down in the water
  finish() {
    if (this.over) return;
    this.g.hintNow = null;
    this.g.waves = [];
    this.be('die');
    super.finish();
    this.hp = 0;
  }

  *last_() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    this.vx = 0;
    this.fr = 'down';
    g.cam.look = [(this.x + p.x) / 2, 0.7];
    yield 1.3;
    const C = (this.pillar = new Glass(this.lock[1] - 230, 0));
    C.up = 1;
    g.cam.look = [C.x - 180, 0.75];
    g.sfx('whale');
    yield 1.2;
    yield* this.part(
      170,
      [C.x - 220, 0.35],
      (q) => {
        q.x = C.x;
        q.y = 82;
      },
      { k: [['K'], '穿过铜镜上的金缝'] },
    );
  }

  *apart() {
    const g = this.g,
      p = g.player,
      L = this.script.out || [];
    p.ctl = false;
    this.broken();
    g.slow = 1.2;
    g.sfx('beng');
    g.sfx('break');
    g.shake(24);
    this.pillar.fall(g, 82);
    yield 1.5;
    // the lake shows what she is: all of it is butterflies
    this.swarm = 0.001;
    this.y = 0;
    this.f = sign(p.x - this.x || 1);
    p.f = -this.f;
    g.cam.look = [(this.x + p.x) / 2, 0.7];
    this.fr = 'stand';
    const to = clamp(this.x - this.f * 130, this.lock[0] + 80, this.lock[1] - 80);
    this.tick = (dt) => {
      this.x = damp(this.x, to, 1.6, dt);
    };
    yield 1.8;
    yield* this.talk(L.slice(0, 4));
    yield g.fast && !g.slowTalk ? 0.02 : 1.1;
    this.tick = null;
    this.fr = 'down';
    this.sink = 1;
    g.sfx('drip');
    g.fx.ring(this.x, 0, 90, [0.8, 0.94, 1, 1], 0.9, 0.7, 0.22);
    yield 0.7;
    yield* this.talk(L.slice(4));
    yield 0.4;
    g.cam.look = null;
    this.rig.still = true;
    p.ctl = true;
    g.stage.cleared('walk');
  }

  update(dt) {
    super.update(dt);
    if (!this.figs) return;
    this.grown = damp(this.grown, this.up || this.st !== 'intro' ? 1 : 0, 4, dt);
    this.squat = damp(this.squat || 0, 0, 7, dt);
    this.lashK = damp(this.lashK || 0, this.lash || 0, this.lash > 0 ? 30 : 8, dt);
    this.rearK = damp(this.rearK || 0, this.rear || 0, 6, dt);
    if (this.pillar) this.pillar.step(dt);
    if (this.swarm) this.swarm = Math.min(1, this.swarm + dt * 0.5);
    this.vis = Math.max(0, this.vis - dt);
    this.hook = Math.max(0, this.hook - dt);
    if (this.gap_) {
      this.gap_.x = this.x;
      this.gap_.y = this.cy;
    }
    // it drips
    if (!this.over && !this.vanish && chance(dt * 9))
      this.g.fx.add({
        x: this.x + rnd(-this.w, this.w),
        y: this.y + rnd(20, this.h * 0.8),
        vx: 0,
        vy: -20,
        g: 700,
        life: 0.7,
        size: rnd(4, 8),
        c: INK,
        m: M.DISC,
        e: 0,
      });
  }

  // ---- how it looks
  behind(k, b) {
    if (this.pillar) this.pillar.draw(b || k);
  }

  draw(b) {
    if (this.grown < 0.02) return;
    if (this.vanish) return;
    const o = this.own,
      { x, y } = this,
      s = this.grown * (1 - 0.55 * this.squat);
    o.reset();
    // a cold light behind it, or black on black is nothing
    if (!this.over) o.glow(x, this.cy, 170 + this.w, EDGE, 0.34);
    const n0 = o.n;
    if (this.shape === 'fu') this.fish(o);
    else this.rig.draw(o);
    if (s < 0.98)
      for (let i = n0; i < o.n; i++) {
        const j = i * STRIDE;
        o.d[j + 1] = y + (o.d[j + 1] - y) * s;
        o.d[j] = x + (o.d[j] - x) * (1 + (1 - s) * 0.5);
      }
    const n1 = o.n;
    // the puddle it stands in
    o.quad(x, y + 3, 90 + this.w * 1.6, 15, 0, INK, M.DISC, 0);
    drawSleeve(o, this, [0.2, 0.21, 0.32, 1]);
    const n = o.n * STRIDE;
    if (this.snapG) {
      this.snapG = 0;
      this.g.fx.ghost(o.d.slice(n0 * STRIDE, n1 * STRIDE), [1, 0.15, 0.08], 0.24); // itself, not the light behind it
    }
    b.d.set(o.d.subarray(0, n), b.n * STRIDE);
    b.n += o.n;
  }

  // a fish out of ink: thick behind the head, a tail like a torn banner
  fish(o) {
    const { f, t } = this,
      up = this.rearK,
      at = (u, v) => {
        const w = Math.sin(t * 5 - u * 0.014) * 9 * clamp((160 - u) / 260),
          lift = up * Math.max(0, u) * 0.36 + this.lashK * clamp((-u - 40) / 180) * 70;
        return [this.x + f * u, this.y + 74 + v + w + lift];
      },
      [, , w, h] = frameOf('delta', 'carp.closed').r;
    // The same broken scales are visible through the ink. Keep the old
    // sockets for the charge telegraph and the reflected tail-sweep.
    stamp(
      o,
      'delta',
      'carp.closed',
      (px, py) => {
        const u = (px / w - 0.5) * 448,
          v = (0.53 - py / h) * 154;
        const fan = clamp((-u - 112) / 85) * (Math.sin(t * 5 + 2.4) * 16 - this.lashK * 70);
        return at(u, v + fan);
      },
      { tint: [0.065, 0.12, 0.28, 1] },
    );
    o.glow(...at(171, 7), 18, [0.57, 0.79, 1, 1], 0.75);
    // where its blows shine
    this.rig.j.tip = this.lash ? at(-190, 40) : at(214, 0);
    this.rig.j.head = at(150, 20);
  }

  overlay(b) {
    const g = this.g,
      t = g.t;
    if (this.parting) this.pillar.line(b, this.road, this.went, this.t, g.env ? g.env.ink : 0);
    super.overlay(b);
    if (this.over) return;
    if (this.gap)
      joint(
        b,
        this.gap,
        1,
        clamp(this.vis),
        g.player.seams.some((s) => s.gap === this.gap_),
        t,
        g.env ? g.env.ink : 0,
      );
    if (this.spot) floorMark(b, this.spot, 0);
    if (this.hook > 0)
      b.seam(
        this.x - 170,
        this.cy + 8,
        this.x + 170,
        this.cy - 8,
        11 * clamp(this.hook),
        [0.4, 0.95, 1, 0.95],
        M.SEAM,
        0.9,
        1,
        4,
      );
    // her roads, before it walks them
    if (this.trace) {
      const k = clamp(this.trace.t / this.trace.T);
      this.trace.L.forEach((s, i) => {
        const u = clamp(k * 3.4 - i * 0.7);
        if (u <= 0) return;
        const X = lerp(s.a[0], s.b[0], u),
          Y = lerp(s.a[1], s.b[1], u);
        b.seam(...s.a, X, Y, 5 + 7 * k, [1, 0.12, 0.05, 0.5 + 0.45 * k], M.SEAM, 0.5 + k, 1, i + 2);
        g.fx.butterfly(b, X, Y + 6, 12, t * 5 + i, 0.4, RED, 1);
      });
    }
  }

  pips(b, ...a) {
    if (this.grown > 0.9) super.pips(b, ...a);
  }

  flashTip(red, lead) {
    if (red) blot(this.g, ...this.rig.j.tip);
    super.flashTip(red, lead);
  }

  // nothing. And when the mirrors have gone: everything that she is
  mirror(m, t) {
    if (this.pillar && !this.pillar.down) this.pillar.put(m, this.pillar.k * 0.8);
    if (!this.swarm) return;
    const X = this.g.cam.x;
    for (let i = 0; i < 90; i++) {
      const x = X - 900 + ((hash(i * 3.7) * 1800 + t * (14 + 30 * hash(i))) % 1800),
        y = 20 + hash(i * 7.1) * 230 + Math.sin(t * 1.3 + i) * 12,
        a = clamp(this.swarm * 3 - hash(i * 1.9) * 2);
      if (a > 0)
        this.g.fx.butterfly(
          m,
          x,
          y,
          9 + hash(i * 5.3) * 13,
          t * (3 + hash(i)) + i,
          0.3 * Math.sin(i),
          [0.5, 0.9, 1, a],
          1,
        );
    }
  }
}

// a pillar of bronze mirrors, standing in the lake
class Glass extends Pillar {
  constructor(x, y) {
    super(x, y, 760);
  }

  put(b, alpha) {
    const { x, y, h } = this,
      c = (q, k = 1) => [q[0] * k, q[1] * k, q[2] * k, alpha];
    b.quad(x, y + h / 2 - 10, 30, h + 20, 0, c(BRONZE, 0.42), M.PAPER, 0.02);
    for (const e of [-1, 1]) b.quad(x + e * 13, y + h / 2 - 10, 4, h + 20, 0, c(BRONZE, 0.9), M.PAPER, 0.08);
    for (let i = 0; i < 6; i++) {
      const Y = y + 82 + i * 124,
        r = 66 - (i % 3) * 8,
        w = [1, 0.72, 0.9, 0.6, 1, 0.8][i];
      cutout(b, 'mirror', 'mirror.ring', x, Y, 2 * r * w, 2 * r, { alpha });
      b.tube(
        [
          [x - (r - 30) * w, Y + r * 0.2],
          [x + (r - 40) * w * 0.4, Y + r * 0.56],
        ],
        [2.4, 0.8],
        c([1, 1, 1], 1),
        M.GLOW,
        0.5,
        0,
      );
    }
  }
}
