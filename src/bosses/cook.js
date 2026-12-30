// 庖丁. The jade rule rests plain in his hand. Its loose silk follows the tip only during a stroke.
import { fighter, paint } from '../foes/gesture.js';
import { clamp, lerp, damp, hyp, PI, E, rnd, sign, chance, pick, segDist } from '../util.js';
import { stamp, frameOf } from '../figure.js';
import { Batch, M } from '../batch.js';
import { shatter, centre } from '../slice.js';
import { braid } from '../drawings/kite-silk.js';
import { inkPath, brush, rupture } from '../drawings/relics.js';
import { mark } from '../drawings/strikes.js';
import { Keeper } from './pillar.js';
import { chord, gapOf, hanging, joint, line } from '../gap.js';
import { Stones } from '../rules/stones.js';
import { rubble } from '../rubble.js';

const PALE = [1, 0.93, 0.78, 1],
  GOLD = [1, 0.76, 0.34, 1],
  STEEL = [0.86, 0.95, 1, 1],
  INK = [0.012, 0.012, 0.018, 1];
const OXW = 1500;
const N = {
  hp: 5000,
  need: 18,
  turn: [0.68, 0.34],
  slow: [1, 0.94, 0.88],
  rest: [0.42, 0.34, 0.29],
  // one that stands twice comes twice as often
  moves: [
    ['zou', 'pi', 'zu', 'dao', 'zou'],
    ['pi', 'zu', 'dao', 'lian', 'lian', 'you'],
    ['pi', 'dao', 'lian', 'sang', 'zu', 'you'],
  ],
  far: [380, ['pi', 'zou', 'zu', 'sang']],
  low: ['zu', 'dao'],
  zou: { wind: 0.7, d: 14 },
  pi: { wind: { first: 0.62, then: 0.68 }, d: { first: 12, then: 15 }, v: 1150 },
  // and the stone that stands up: how high, how thick, where its joint is, how long it stays
  zu: { wind: 1.02, d: 19, wave: 13, stone: { h: 520, w: 84, gap: 106, stay: 9 } },
  dao: { wind: 0.76, d: 17, v: 2150 },
  // chance: that he takes the road if a seam is left hanging, from the second phase on
  you: { chance: 0.5, wind: 0.5, d: 13 },
  // step: between two curtains; give: what going through one takes out of him
  lian: { n: [1, 1, 2], v: [500, 520, 540], d: 13, step: 0.95, give: 2 },
  // Five beats share the same recovery as his other closing strokes.
  sang: {
    wind: [0.66, 0.4, 0.4, 0.4, 0.72],
    blow: ['down', 'up', 'round', 'up', 'down'],
    d: { then: 10, last: 17 },
  },
  crushed: { hp: 230, poise: 5 }, // a stone on his head
  own: 170, // her sheath through his own line
  jointShare: 0.045, // in challenge, two true threads plus a full opening cover a 34% act
  // 有间: he is put together like everything else in the hall. After every blow he settles, and the line between his joints shows, each time at another slant.
  // A dash along it and the sheath take one; so does a stone on his head. Across it her blade finds nothing but bone
  guard: {
    school: '骨节',
    answer: '顺隙穿刀',
    bank: 0.024,
    opening: 0.018,
    n: 2,
    through: 0.44,
    open: 2.82,
    worth: 1.7,
    tell: { k: [['K'], '顺着他身上的金线', ['L'], '归鞘'], big: '砍不进去，就顺着来' },
  },
  // show: how long the line stays; slant: which way it may lie, for each phase. 1 rises away from her (up and forward), 0 is level, -1 comes down toward her
  show: 1.48,
  slant: [
    [1, 0, 1],
    [1, 1, 0, -1],
    [1, -1, 1, 0],
  ],
};
const SLOPE = 0.72;
// Set the line of attack first, then finish the pair before wiping the blade.
const PAIRS = [
  null,
  ['dao', 'pi', 'zu', 'zou'],
  ['lian', 'pi', 'dao', 'you'],
  ['dao', 'sang', 'zu', 'you', 'lian', 'pi'],
];

export class Cook extends Keeper {
  static is = {
    name: '庖丁',
    ages: ['奏刀', '有间', '五拍'],
    turn: N.turn,
    moves: {
      zou: ['奏刀', '白'],
      pi: ['批郤', '白'],
      zu: ['立石', '红'],
      dao: ['直斩', '红'],
      lian: ['刀网', '红', 2],
      you: ['循痕', '白', 2],
      sang: ['五拍', '白', 3],
    },
  };

  constructor(g, o) {
    super(g, { name: '庖丁', hp: N.hp, w: 42, h: 246, need: N.need, ...o }, N.guard);
    this.turns = N.turn;
    this.rig = fighter(this, 'carve', 'cook', { scale: 1.14, hip: 108, first: 'stand', lamp: 0.001 });
    this.rig.clean = true;
    this.silk = [];
    this.f = -1;
    this.stage = [o.lock[0], o.lock[1]];
    this.mid = (o.lock[0] + o.lock[1]) / 2;
    this.st = 'intro';
    this.fr = 'wipe';
    this.season = 1;
    this.snap = false;
    this.last1 = '';
    this.oxA = 0;
    this.vis = 0;
    this.paintedBreak = true;
    this.rig.update(0.001, this.x, this.y, -1, 'wipe');
    this.run(this.enter());
  }

  *enter() {
    const g = this.g;
    g.player.ctl = false;
    g.cam.look = [this.mid, 0.62];
    g.sfx('wipe');
    yield 0.9;
    if (!g.tries) {
      yield* this.talk(this.script.in);
      this.to_('stand', null, 8);
      yield 0.3;
    }
    g.sfx('gong');
    g.ui.chapter('庖丁', '十九年，一把刀', 2600);
    this.rig.play('e', [
      [0.5, 'dance', { sy: 0.96 }, { r: 0.04 }],
      [0.16, 'cut', { sx: 1.16, x: 20 }, {}],
      [0.9, 'cut', {}, {}],
    ]);
    yield 0.5;
    g.sfx('swing', 4);
    g.fx.petals(this.x, this.y + 130, 20, [[0.95, 0.93, 0.85, 1], GOLD], 500, 0.3);
    yield 1.1;
    this.to_('stand');
    yield 0.3;
    g.cam.look = null;
    g.player.ctl = true;
    this.st = 'fight';
    this.next(0.5);
  }

  next(w = 0.6) {
    this.halt();
    this.st = 'fight';
    this.run(this.think(w));
  }

  get challengeWindow() {
    return !this.over && !this.parting && !this.open && this.vis > 0;
  }

  get guardDisplay() {
    if (this.challengeWindow && this.showTime) return { time: this.vis / this.showTime };
  }

  get guardCue() {
    return this.challengeCue || '等收招';
  }

  get challengeCue() {
    if (this.own_ && this.g.player.seams.some((s) => s.gap === this.own_)) return '按 L 归鞘';
    if (this.challengeWindow) return Math.abs(this.gapA) >= SLOPE ? '顺斜缝穿' : '顺横缝穿';
    if (this.thread?.crossed) return '从背后入隙';
    if (this.thread?.locked && (this.thread.past || 0) <= 0.15) return '穿到尺后';
  }

  *think(w) {
    const g = this.g,
      slow = this.by(N.slow);
    this.to_('stand');
    if (this.vis > 0) {
      // The hand follows the hanging thread back onto the ruler.
      this.rig.play('fold', [
        [w * 0.56, 'wipe', { x: 9, r: -0.06 }, { x: 1, r: 0.035 }],
        [w * 0.44, 'home', { x: 0, r: 0.035 }, { x: -5, r: 0 }],
      ]);
    }
    const want = rnd(220, 306);
    this.tick = (dt) => {
      const p = g.player,
        dx = p.x - this.x,
        d = Math.abs(dx);
      this.f = sign(dx || 1);
      this.vx = damp(this.vx, d > want + 50 ? this.f * 530 : d < want - 65 ? -this.f * 410 : 0, 9, dt);
    };
    yield w * slow;
    this.tick = null;
    this.vx = 0;
    if (g.player.dead) {
      this.next(1);
      return;
    }
    const p = g.player,
      d = Math.abs(p.x - this.x),
      air = p.y > 150,
      S = hanging(p);
    if (g.challenge) {
      const order = PAIRS[this.phase],
        i = this.stroke || 0;
      let m = this.force || order[i];
      this.force = null;
      if (m === 'you' && !S.length) m = 'zou';
      if (m === 'zu' && g.rule(Stones).list.some((q) => q.temp && !q.open)) m = 'dao';
      this.stroke = (i + 1) % order.length;
      this.last1 = m;
      this.closing = i % 2 === 1;
      yield* this[m](slow);
      if (this.closing && this.left > 0) {
        this.closing = false;
        this.vx = 0;
        this.to_('wipe', null, 9);
        this.settle();
        while (this.vis > 0) yield 0.02;
      }
      this.next(this.by(N.rest));
      return;
    }
    let set = this.by(N.moves).filter((m) => m !== this.last1 && m !== this.last2);
    if (g.rule(Stones).list.some((q) => q.temp && !q.open)) set = set.filter((m) => m !== 'zu');
    if (S.length < 1) set = set.filter((m) => m !== 'you');
    else if (this.phase > 1 && this.last1 !== 'you' && chance(N.you.chance)) set = ['you'];
    if (d > N.far[0]) set = set.filter((m) => !N.far[1].includes(m));
    if (air) set = set.filter((m) => !N.low.includes(m));
    const m = this.force || pick(set) || (this.phase > 1 ? 'lian' : 'dao');
    this.force = null;
    this.last2 = this.last1;
    this.last1 = m;
    // The opening joint teaches the angle. Thereafter a quick stroke
    // leads into the next one. Long combinations already contain the lead.
    this.closing = !this.sets || this.followThrough || m==='sang' || m==='lian' || m==='zu' || m==='you' || g.tries>=2;
    this.followThrough = !this.closing;
    yield* this[m](slow);
    if(this.left>0 && this.closing) {
      this.vx=0;
      this.tick=null;
      this.to_('wipe',null,9);
      this.settle();
      while(this.vis>0) yield .02;
    }
    this.closing=false;
    this.next(this.followThrough?.16:this.by(N.rest));
  }

  // Once one joint is undone the next line always slants. Repeating
  // a horizontal dash can teach the first seam, but can't solve both.
  slant(a) {
    if (this.left === this.G.n || Math.abs(a) >= SLOPE) return a;
    return SLOPE * (Math.sign(a) || sign(this.x - this.g.player.x || 1));
  }

  // the blow is over and his joints come to rest: there is the line
  settle() {
    this.own_ = null;
    this.vis = (this.g.challenge ? 1.12 : N.show) + Math.min(this.g.tries, 5) * 0.15;
    this.sets = (this.sets || 0) + 1;
    const L = this.by(N.slant);
    const escaped = this.thread?.crossed;
    this.gapA = this.slant((escaped ? 0 : L[this.sets % L.length]) * SLOPE * sign(this.x - this.g.player.x || 1));
    // Slipping through the gap in the advancing blades carries their
    // pull back to the ruler. There is still one real joint to cut.
    if (escaped || this.followSilk) {
      this.followSilk = false;
      this.vis += 0.26;
      this.g.sfx('wipe');
    }
    this.showTime = this.vis;
    this.thread = null;
    this.g.sfx('qing', 3);
    if (this.left === 1 && !this.toldSlant) {
      const g = this.g;
      if (!g.hintNow || g.hintNow === this.G.tell) {
        this.toldSlant = true;
        const h = (g.hintNow = { k: [['W', 'A/D', 'K'], '斜穿，再按', ['L']], big: '顺着斜缝走' });
        g.after(4, () => {
          if (g.hintNow === h) g.hintNow = null;
        });
      }
    }
  }

  face() {
    this.f = sign(this.g.player.x - this.x || 1);
  }

  blade(o = {}) {
    this.arc(o.x || 20, o.y || 120, o.rin || 120, o.rout || 270, {
      a0: o.a0,
      a1: o.a1,
      sq: o.sq,
      c: o.red ? [1, 0.25, 0.1, 1] : [1, 0.9, 0.72, 1],
      life: o.life || 0.22,
    });
  }

  swingAt(red, dmg, box, T = 0.14, drag = 9) {
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      this.vx = damp(this.vx, 0, drag, dt);
      if (t >= T || done) return;
      done = this.strike([this.x + this.f * box[0], this.y + box[1], box[2], box[3]], dmg, red);
      const g = this.g;
      if (done === 'hit' && this.thread && !this.toldThread && !g.hintNow) {
        this.toldThread = true;
        const h = (this.threadHint = g.hintNow = { big: '等悬丝绷直', k: ['白光一起，按', ['K'], '穿到尺后'] });
        g.after(3.1, () => g.hintNow === h && (g.hintNow = null));
      }
    };
  }

  // Close an overlong reach before the silver flash, then commit to
  // the cut. The defender can still cross the ruler after the flash.
  measure(wind) {
    const d = Math.abs(this.g.player.x - this.x),
      T = wind - 0.34;
    const distance = d > 285 ? d - 240 : d < 135 ? d - 166 : 0;
    const v = clamp(distance / T, -260, 530);
    const line = (this.thread = { x: this.x + this.f * clamp(d, 85, 198), f: this.f, t: 0, wind });
    this.tick = (dt) => {
      line.t += dt;
      line.locked = line.t >= T;
      this.vx = line.locked ? 0 : this.f * v;
      if (!line.locked) line.x = this.x + this.f * clamp(Math.abs(this.g.player.x - this.x), 85, 198);
    };
  }

  // The same suspended filament is sampled for the drawing and a dash.
  // When she passes through it during the white flash, he has committed
  // the return stroke to the empty side. L still needs the exposed joint.
  plumb(line) {
    const [x, y] = this.rig.j.tip,
      slack = clamp(1 - line.t / (line.wind - 0.34));
    return Array.from({ length: 17 }, (_, i) => {
      const u = i / 16,
        sag = Math.sin(u * PI);
      return [lerp(x, line.x, u) - line.f * sag * (18 + 52 * slack), lerp(y, this.y + 10, u) - sag * (12 + 24 * slack)];
    });
  }

  crossed(s) {
    super.crossed(s);
    const q = this.thread;
    if (!q || this.parting || this.st !== 'fight' || s.free || s.gap || !q.locked || q.crossed || q.past > 0.15) return;
    if ((s.a[0] - this.x) * q.f < 0 || (s.b[0] - this.x) * q.f > 0 || !s.hits.has(this)) return;
    const P = q.commit || this.plumb(q);
    const i = P.findIndex((pt) => segDist(...pt, ...s.a, ...s.b) < 24);
    if (i === -1) return;
    q.crossed = true;
    this.loosen();
    this.clearThreadHint();
    this.partSilk(P, i);
    this.g.sfx('snip');
  }

  clearThreadHint() {
    if (this.threadHint && this.g.hintNow === this.threadHint) this.g.hintNow = null;
    this.threadHint = null;
  }

  liftThread() {
    const q = this.thread;
    if (!q || q.past) return;
    q.commit = this.plumb(q);
    q.past = 0.001;
  }

  partSilk(P, i) {
    this.fray = { P, i, t: 0 };
  }

  splitJoint() {
    const a = this.gapA || 0;
    const c = Math.cos(a),
      s = Math.sin(a);
    // Loosen both halves along the angle of the cut, not the next stance.
    const P = Array.from({ length: 25 }, (_, i) => {
      const d = (i - 12) * 12;
      return [this.x + d * c, this.y + 128 + d * s];
    });
    this.partSilk(P, 12);
    this.fray.joint = true;
  }

  drawThread(b) {
    const line = this.thread;
    const lay = (P, strength) => {
      if (P.length < 2 || strength < 0.01) return;
      if (line && !line.crossed) brush(b, 'celadon', P, 25, 0.61 * strength, 0.17);
      braid(b, P, this.t, 8, strength, true);
    };
    if (line && !line.crossed)
      lay(line.commit || this.plumb(line), line.past ? clamp(1 - line.past / 0.16) : clamp(line.t * 10));
    if (!this.fray) return;
    const { P, i, t } = this.fray;
    for (const end of [-1, 1]) {
      const part = end < 0 ? P.slice(0, i + 1) : P.slice(i);
      const spread = this.fray.joint ? 3 : 1;
      for (let j = 0; j < spread; j++) {
        lay(
          part.map(([x, y], n) => {
            const u = (end < 0 ? n : part.length - n - 1) / Math.max(1, part.length - 1);
            const wave = u * Math.sin(t * 14 + u * 2 + j * 0.66);
            return [
              x + end * (wave * 62 + (spread - 1) * t * 114),
              y - end * u * 215 * t - 460 * t * t + (spread - 1) * wave * 22 + j * t * 38,
            ];
          }),
          clamp(1 - t / 0.5),
        );
      }
    }
  }

  // 奏刀: one cut, straight, with all the time in the world before it
  *zou(sl) {
    this.face();
    this.rig.play('w', [
      [0.3, 'wind', { x: 0 }, { x: -12, r: 0.03 }],
      [0.8, 'wind', { x: -12, r: 0.03 }, { x: -20, r: 0.06 }],
    ]);
    this.measure(N.zou.wind * sl);
    yield* this.white(N.zou.wind * sl);
    this.down(N.zou.d);
    yield 0.42;
    this.tick = null;
  }

  down(dmg, sp = 900) {
    const g = this.g;
    this.liftThread();
    this.rig.play('s', [
      [0.1, 'cut', { sx: 1.2, sy: 0.92, x: 34 }, { x: 12 }],
      [0.9, 'cut', { x: 12 }, { x: 4 }],
    ]);
    g.sfx('swing', 4);
    this.vx = this.f * sp;
    this.blade({ a0: 2.2, a1: -1.1 });
    g.fx.dust(this.x, this.y, 5, -this.f);
    this.swingAt(false, dmg, [120, 96, 126, 74]);
  }

  up(dmg, sp = 760) {
    const g = this.g;
    this.liftThread();
    this.rig.play('s', [
      [0.1, 'rise', { sx: 0.94, sy: 1.1, x: 24 }, { x: 8 }],
      [0.9, 'rise', { x: 8 }, {}],
    ]);
    g.sfx('swing', 3);
    this.vx = this.f * sp;
    this.blade({ a0: -1.6, a1: 1.7, y: 130 });
    this.swingAt(false, dmg, [110, 120, 118, 96]);
  }

  round(dmg, sp = 620) {
    const g = this.g;
    this.rig.play('s', [
      [0.12, 'dance', { sx: 1.1, x: 10 }, { sx: -0.4 }, E.lin],
      [0.1, 'side', { sx: -1 }, { sx: -1 }],
      [0.7, 'stand', {}, {}],
    ]);
    g.sfx('swing', 3);
    this.vx = this.f * sp;
    this.blade({ a0: 3.2, a1: -0.7, sq: 0.36, rout: 250 });
    this.swingAt(false, dmg, [70, 104, 170, 60]);
  }

  // 批郤: up through the gap; and just when it seems to be over, down again
  *pi(sl) {
    this.face();
    this.rig.play('w', [
      [0.3, 'side', { x: 0 }, { x: -10, r: 0.03 }],
      [0.6, 'side', { x: -10, r: 0.03 }, { x: -18, r: 0.05 }],
    ]);
    this.measure(N.pi.wind.first * sl);
    yield* this.white(N.pi.wind.first * sl);
    this.up(N.pi.d.first);
    yield 0.3;
    this.tick = null;
    if (!this.thread?.crossed) this.face();
    this.rig.play('w', [
      [0.14, 'rise', { x: 8, r: 0.04 }, { x: -8, r: -0.065 }],
      [0.66, 'wind', { x: -8, r: -0.065 }, { x: -22, r: 0.07 }],
    ]);
    if (!this.thread?.crossed) this.measure(N.pi.wind.then * sl);
    yield* this.white(N.pi.wind.then * sl);
    this.down(N.pi.d.then, N.pi.v);
    yield 0.44;
    this.tick = null;
  }

  // 族节: where things knot together he stops, and goes slowly; and the knot stands up out of the floor
  *zu(sl) {
    const g = this.g;
    this.face();
    this.rig.play('w', [
      [0.5, 'wind', { x: 0, sy: 1 }, { x: -20, r: 0.08, sy: 1.04 }],
      [1, 'wind', { x: -20, r: 0.08, sy: 1.04 }, { x: -24, r: 0.1, sy: 1.05 }],
    ]);
    yield* this.lead(N.zu.wind * sl, true);
    this.rig.play('s', [
      [0.07, 'wind', { r: 0 }, { r: -0.3, x: 26 }, E.in],
      [0.1, 'crush', { sy: 0.8, sx: 1.14, x: 22 }, { x: 10 }],
      [1.2, 'crush', { x: 10 }, { x: 8 }],
    ]);
    this.vx = this.f * 380;
    g.sfx('swing', 4);
    yield 0.07;
    const x = this.x + this.f * 128;
    this.blade({ red: 1, a0: 2.4, a1: -1, rin: 130, rout: 290 });
    g.shake(19, 0, -15);
    g.sfx('slam');
    g.fx.dust(x, this.y, 18, 0);
    g.fx.impact(x, this.y, 260, this.f);
    this.swingAt(true, N.zu.d, [120, 70, 120, 96], 0.12);
    g.wave(x, this.y, 1, N.zu.wave);
    g.wave(x, this.y, -1, N.zu.wave);
    yield 0.26;
    this.tick = null;
    const px = clamp(x + this.f * 230, this.stage[0] + 170, this.stage[1] - 170);
    if (Math.abs(px - this.x) > 170) {
      g.sfx('beng');
      g.shake(9, 0, 10);
      g.fx.dust(px, this.y, 14, 0);
      const S = N.zu.stone,
        q = g
          .rule(Stones)
          .raise({ k: 'wall', n: 'pier', x: px, y: this.y - 20, w: S.w, h: S.h, gap: [0, S.gap, 0], temp: S.stay });
      q.up = 0;
      const p = g.player;
      if (Math.abs(p.x - px) < 64) p.x = px + (p.x < px ? -66 : 66);
      if (!this.toldStone) {
        this.toldStone = 1;
        g.hintNow = { k: [['K'], '穿过它', ['L'], '砸回去'] };
        g.after(4.6, () => (g.hintNow = null));
      } else if (this.toldStone === 1) {
        this.toldStone = 2;
        g.hintNow = { k: [['S', 'J'], '按住，压满，朝他推倒'], ps5: [['heavy'], '单按，朝他推倒'], big: '重的推得动石头' };
        g.after(4.6, () => (g.hintNow = null));
      }
    }
    yield 0.44;
  }

  // 导窾: into the empty place. It looks like a thrust; it is him, following the blade
  *dao(sl) {
    const g = this.g;
    this.face();
    this.rig.play('w', [
      [0.4, 'side', { x: 0 }, { x: -16, r: 0.05, sy: 0.96 }],
      [0.6, 'side', { x: -16, r: 0.05, sy: 0.96 }, { x: -26, r: 0.07, sy: 0.93 }],
    ]);
    const L = (this.line = { t: 0, T: N.dao.wind * sl });
    this.tick = (dt) => {
      L.t += dt;
    };
    yield* this.lead(L.T, true);
    this.line = null;
    this.rig.play('s', [
      [0.1, 'thrust', { sx: 1.24, sy: 0.9, x: 50 }, { x: 20 }],
      [0.9, 'thrust', { x: 20 }, { x: 6 }],
    ]);
    g.sfx('dash', 1);
    g.sfx('swing', 4);
    this.vx = this.f * N.dao.v;
    this.swingAt(true, N.dao.d, [120, 92, 130, 46], 0.3, 4.2);
    g.fx.dust(this.x, this.y, 9, -this.f);
    yield 0.42;
    this.tick = null;
    this.vx = 0;
    yield 0.21;
  }

  // 游刃: a seam left hanging is a road, and he takes it
  *you(sl) {
    const g = this.g,
      p = g.player,
      S = hanging(p);
    const s = S[S.length - 1];
    if (!s) {
      yield* this.zou(sl);
      return;
    }
    this.to_('dance', { sy: 0.96 }, 20);
    g.sfx('glint');
    g.fx.glint(s.a[0], s.a[1], PALE, 1);
    yield 0.26;
    if (!p.seams.includes(s)) return;
    const near = hyp(s.a[0] - this.x, s.a[1] - 120) < hyp(s.b[0] - this.x, s.b[1] - 120),
      A = near ? s.a : s.b,
      B = near ? s.b : s.a;
    this.rig.play('y', [[1, 'thrust', { sx: 1.2, sy: 0.9 }, { sx: 1.2, sy: 0.9 }]]);
    this.ghost = 1;
    const x0 = this.x,
      y0 = this.y;
    let t = 0;
    this.float = 1;
    this.f = sign(B[0] - A[0] || this.f);
    g.sfx('dash', 3);
    this.tick = (dt) => {
      t += dt;
      const u = clamp(t / 0.1),
        v = clamp((t - 0.1) / 0.16);
      this.x = u < 1 ? lerp(x0, A[0], u) : lerp(A[0], B[0], v);
      this.y = Math.max(0, u < 1 ? lerp(y0, A[1] - 120, u) : lerp(A[1] - 120, B[1] - 120, v));
      if (chance(dt * 90)) g.fx.spark(this.x, this.y + 120, rnd(6), 2, STEEL, 300);
    };
    yield 0.27;
    this.tick = null;
    this.ghost = 0;
    this.float = 0;
    this.ground = this.y <= 2;
    this.vy = 0;
    if (p.seams.includes(s)) {
      p.seams.splice(p.seams.indexOf(s), 1);
      p.release(s);
      g.sfx('snip');
    }
    this.face();
    this.rig.play('w', [[0.7, 'side', { x: 0 }, { x: -16, r: 0.05 }]]);
    yield* this.white(N.you.wind * sl);
    this.round(N.you.d, 700);
    yield 0.4;
    this.tick = null;
  }

  // 帘: a curtain of hanging blades walks across the hall. There is one place in it where nothing hangs
  *lian(sl) {
    const g = this.g,
      n = this.by(N.lian.n),
      side = this.x > this.mid ? 1 : -1;
    this.to_('stand', { r: -0.03 }, 12);
    this.f = -side;
    g.sfx('glint');
    yield 0.2;
    this.to_('wind', { x: -8 }, 12);
    yield 0.3;
    this.rig.play('s', [
      [0.12, 'cut', { sx: 1.16, x: 20 }, { x: 6 }],
      [0.9, 'cut', { x: 6 }, {}],
    ]);
    g.sfx('swing', 4);
    for (let i = 0; i < n; i++) {
      const c = new Curtain(
        g,
        this,
        side > 0 ? this.stage[1] - 30 : this.stage[0] + 30,
        -side,
        this.by(N.lian.v),
        i ? pick([92, 236]) : pick([92, 92, 210]),
        pick([0, 0.3, -0.3]),
      );
      g.haz.push(c);
      g.sfx('shing');
      if (i < n - 1) yield N.lian.step;
    }
    if (!this.toldNet) {
      this.toldNet = 1;
      g.hintNow = { k: [['K'], '从金线里过去'] };
      g.after(3.6, () => (g.hintNow = null));
    }
    this.to_('stand');
    yield 0.95;
    this.face();
    yield 0.5;
  }

  // 桑林: five beats, and the last one waits
  *sang(sl) {
    const T = N.sang.wind,
      K = N.sang.blow;
    for (let i = 0; i < 5; i++) {
      this.face();
      const w = { down: 'wind', up: 'side', round: 'dance' }[K[i]];
      this.rig.play('w', [[0.7, w, { x: 0 }, { x: -20, r: 0.06 }]]);
      yield* this.white(T[i] * lerp(1, sl, 0.5));
      this[K[i]](i === 4 ? N.sang.d.last : N.sang.d.then, i === 4 ? 1300 : 620);
      yield i === 4 ? 0.3 : 0.12;
      this.tick = null;
    }
    this.vx = 0;
    this.to_('wipe', null, 9);
  }

  get gap() {
    return this.parting
      ? super.gap
      : this.vis > 0 && !this.over && !this.open
        ? this.own_ || (this.own_ = gapOf(this, 0, 0, 0, 100))
        : null;
  }

  // A torn thread or a perfect last parry unsettles the measuring hand.
  // Missing the joint and waiting for it again cannot pay twice.
  loosen() {
    if (this.slipped === this.left || this.open || this.over) return;
    this.slipped = this.left;
    this.advance(this.maxHp * 0.021);
  }

  recover() {
    super.recover();
    this.slipped = null;
    this.measured = null;
    // One extra slant if she missed the follow-up. A new act has a fresh pair.
    if (this.g.challenge && this.brokenPhase === this.phase) this.left = 1;
  }

  onParry(p, fine) {
    const finish = this.st === 'fight' && fine && (this.closing || (!this.g.challenge && !!this.thread));
    super.onParry(p, fine);
    if (finish && this.off && !this.over) {
      this.loosen();
      // Turning his finishing stroke replaces its recovery with the same
      // visible joint. The parry itself has not broken a layer.
      this.settle();
      this.stunT = this.vis;
    }
  }

  onThread(p, gap) {
    if (super.onThread(p)) return true;
    this.vis=Math.max(this.vis,.86);
    if(this.off) this.stunT=Math.max(this.stunT,this.vis);
    this.clearThreadHint();
    const q = this.own_;
    if (q) {
      // Follow the actual slant of this joint. L will still have to
      // release it; a second crossing of the same joint is only a retry.
      if (q === gap && this.measured !== this.left) {
        this.measured = this.left;
        this.advance(this.maxHp * (Math.abs(q.a) >= SLOPE ? 0.04 : 0.022));
      }
      const c = Math.cos(q.a),
        s = Math.sin(q.a);
      this.partSilk(
        Array.from({ length: 17 }, (_, i) => {
          const d = (i / 16 - 0.5) * q.len;
          return [q.x + d * c, q.y + d * s];
        }),
        8,
      );
    }
    this.g.sfx('qing', 6);
    this.rig.flash = 0.05;
  }

  crush(src) {
    // Debris from the previous hall can arrive during the wipe. The
    // turn owns the camera and her controls until the cut finishes.
    if (this.st === 'intro' || this.st === 'turn' || this.over) return;
    const g = this.g;
    // The first falling stone can unseat the first joint. A second
    // exposes the slanted seam instead of doing the player's work.
    const needsCut = !this.open && this.left === 1 && !this.relief;
    g.stop(0.12);
    g.shake(18);
    this.rig.flash = 0.1;
    if (!needsCut) this.hurtBy(N.crushed.hp);
    g.sfx('hitBig');
    // A stone landing on a broken guard still does damage. Replacing the
    // opening with a recoil would skip recover() and leave zero joints.
    if (this.over || this.open) return;
    this.poise += N.crushed.poise;
    if (!g.challenge) this.vis = Math.max(this.vis, 1.6);
    if (!needsCut && this.wear(1)) return;
    if (needsCut) {
      this.vis = this.showTime = Math.max(this.vis, 1.55);
      if (!this.g.player.seams.some((s) => s.gap === this.own_)) this.own_ = null;
      const hint = { big: '骨节已松', k: [['W', 'A/D', 'K'], '斜穿，再按', ['L']] };
      if (!this.quiet) {
        g.hintNow = hint;
        g.after(1.75, () => {
          if (g.hintNow === hint) g.hintNow = null;
        });
      }
    }
    this.gapA = this.slant(this.gapA || 0);
    this.halt();
    this.onBreak();
    this.stunT = 1.2;
    this.st = 'stun';
    this.off = true;
  }

  // on his knees he cannot be brought to his knees
  onCut(n, lines, ins, gold, L = []) {
    if (this.parting) return super.onCut(n, lines, ins, gold, L);
    // The physical cut may land on the very last tick. Keep the identity
    // for that crossing until the next joint opens; never reuse it twice.
    if (!this.open && this.own_ && L.some((s) => s.gap === this.own_)) {
      this.whole = !this.open;
      // A perfect parry puts him briefly in 'stun'. Pay the same joint
      // reward there as in a natural recovery, before the actual breach.
      this.hurtBy(this.g.challenge ? (this.maxHp * N.jointShare) / (this.st === 'stun' ? 1.35 : 1) : N.own);
      this.whole = false;
      this.vis = 0;
      this.own_ = null;
      this.g.sfx('jie', 5);
      this.splitJoint();
      rubble(this.g, this.x, this.y + 130, 2);
      // A joint that already took him into the next act must not offer
      // a zero-damage opening against the phase floor.
      if (this.over || (this.g.challenge && this.due(N.turn) > this.phase) || this.wear(1)) return false;
    }
    const down = this.st === 'stun',
      k = this.poise;
    if (down) this.poise = -1e3;
    const r = super.onCut(n, lines, ins, gold, L);
    if (down) this.poise = k;
    return r;
  }

  onBreak() {
    this.clearThreadHint();
    this.thread = null;
    this.followSilk = false;
    if (this.over) this.fray = null;
    else if (this.open && !this.fray?.joint) this.splitJoint();
    this.closing = false;
    if (this.open || this.over) {
      if(this.open)this.brokenPhase=this.phase;
      this.stroke=this.vis=0;
      this.followThrough=false;
      this.own_=null;
    }
    this.line = null;
    this.ghost = 0;
    this.float = 0;
    this.ground = this.y <= 2;
    this.rig.stop();
  }

  // everything goes at once: colour, mist, moss, stone. The same hall, the same step, and nothing in it but where things meet
  *turn(ph) {
    const g = this.g,
      p = g.player;
    g.haz = g.haz.filter((h) => !h.curtain);
    this.recover();
    this.stroke = this.vis = 0;
    this.own_ = null;
    this.followThrough=false;
    if (ph === 2) {
      this.st='turn';
      p.ctl = false;
      p.vx = 0;
      g.cam.look = [this.mid, 0.5];
      this.to_('stand', null, 10);
      this.bark(this.script.p2);
      yield 1.0;
      this.to_('wipe', null, 10);
      g.sfx('wipe');
      yield 0.7;
      this.rig.play('h', [
        [0.1, 'cut', { sx: 1.2, x: 20 }, { x: 6 }],
        [1, 'cut', { x: 6 }, {}],
      ]);
      this.season = 2;
      this.snap = true;
      g.v.flash = 1;
      g.stop(0.16);
      g.shake(12);
      g.sfx('click', 3);
      g.sfx('gong');
      yield 1.15;
      g.cam.look = null;
      p.ctl = true;
      if (!g.challenge) this.force = 'lian';
    } else {
      this.to_('dance', null, 14);
      g.sfx('gong');
      g.v.flash = 0.6;
      yield 0.5;
      this.bark(this.script.p3);
      if (!g.challenge) this.force = 'sang';
      yield 0.5;
    }
    this.next(0.35);
  }

  finish() {
    if (this.over) return;
    const g = this.g;
    this.over = true;
    this.halt();
    this.onBreak();
    this.st = 'end';
    this.hp = 0;
    for (const h of g.haz) h.gone = 1;
    g.haz = [];
    g.waves = [];
    for (const q of g.rule(Stones).list) if (q.temp && !q.open) q.part(1, 0.05);
    g.slow = 1.3;
    g.stop(0.22);
    g.shake(18);
    g.sfx('gong');
    this.vx = 0;
    this.season = 2;
    this.snap = true;
    this.run(this.lastRoad());
  }

  // the last line runs through all of it: him, the hall, and what the hall turns out to be
  *lastRoad() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    this.to_('kneel', null, 9);
    yield 1.3;
    this.to_('stand', null, 6);
    g.cam.look = [this.mid, 0.75];
    this.wide = true;
    yield 0.7;
    this.to_('home', null, 7);
    this.f = sign(p.x - this.x || 1);
    // this one lies in front of her wherever she stands: it goes through all of it
    yield* this.part(900, [this.mid, 0.6], (q, p) => {
      const room = (d) => (d > 0 ? this.stage[1] - p.x : p.x - this.stage[0]),
        d = room(p.f) > 420 ? p.f : -p.f;
      q.len = clamp(room(d) - 220, 160, 1050);
      q.x = p.x + d * (q.len / 2 + 70);
      q.y = p.y + 82;
    });
  }

  *apart() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    this.broke = 1;
    this.broken();
    g.slow = 1.4;
    g.sfx('beng');
    g.sfx('slam');
    g.sfx('jie', 0);
    g.shake(24);
    const v = this.oxV(),
      S = this.oxBox(),
      y = p.y + 82,
      L = [[this.mid, y + 60, 0.02]];
    for (let i = 1; i < 11; i++) L.push([lerp(S[0], S[2], i / 11), lerp(S[1], S[3], 0.5), PI / 2 + rnd(-0.22, 0.22)]);
    L.push([this.mid, lerp(S[1], S[3], 0.72), 0.04]);
    const P = shatter(v, L, 34);
    P.forEach((q) => {
      const [ox, oy] = centre(q.v),
        far = Math.abs(ox - p.x);
      g.fx.shed(q.v, {
        ox,
        oy,
        half: 20,
        wait: 0.12 + far * 0.0007,
        hold: 0.5,
        slide: [rnd(-14, 14), oy > y ? 20 : -14],
        vx: rnd(-40, 40),
        vy: rnd(-20, 60),
        vr: rnd(-0.6, 0.6),
        life: 3.4,
        g: 900,
        fc: [1, 0.86, 0.55, 1],
      });
    });
    for (let i = 0; i < 7; i++)
      g.after(0.3 + i * 0.13, () => {
        g.sfx('jie', i);
        g.shake(8);
        rubble(g, this.mid + (i - 3) * 190, 560, 4);
      });
    yield 0.75;
    g.ui.pop(0.5, 0.24, '如土委地', { size: 13, color: '#0b0a0c', life: 1900, ls: '.4em' });
    yield 1.5;
    this.snap = false;
    this.season = 0;
    g.wind = 1;
    g.fx.petals(
      this.mid,
      300,
      50,
      [
        [0.95, 0.95, 0.88, 1],
        [0.8, 0.9, 0.5, 1],
      ],
      700,
      0.2,
    );
    this.wide = false;
    yield 1.9;
    this.f = sign(p.x - this.x || 1);
    p.f = -this.f;
    this.to_('stand', null, 6);
    g.cam.look = [(this.x + p.x) / 2, 0.7];
    yield 0.4;
    yield* this.talk(this.script.out);
    this.to_('wipe', null, 6);
    g.sfx('wipe');
    yield 1.3;
    this.to_('home', null, 6);
    yield 0.7;
    g.sfx('sheathSoft');
    g.thin = true;
    g.fx.ring(p.x, p.y + 6, 120, [0.2, 0.2, 0.2, 1], 0.6, 0.8, 0.2);
    yield 1.1;
    g.cam.look = null;
    p.ctl = true;
    g.stage.cleared('walk');
  }

  get zoom() {
    return this.wide ? 0.82 : 0;
  }

  // ---- the ox: nobody sees it while walking through it
  oxBox() {
    const h = (OXW * 874) / 1752;
    return [this.mid - OXW / 2, -20, this.mid + OXW / 2, -20 + h];
  }

  oxV() {
    const B = new Batch(8000),
      f = frameOf('ding', 'ox'),
      S = this.oxBox();
    stamp(B, 'ding', 'ox', (x, y) => [lerp(S[0], S[2], x / f.r[2]), lerp(S[3], S[1], y / f.r[3])], { solid: INK });
    return B.copy(0, B.n);
  }

  behind(k) {
    if (this.oxA < 0.02 || this.broke) return;
    if (!this.oxC) this.oxC = this.oxV();
    const a = this.oxA;
    for (let n = this.over ? 2 : 1; n--; )
      k.put(this.oxC, 0, 0, 0, 0, 0, (d, i) => {
        d[i + 9] *= a;
      });
  }

  update(dt) {
    const r = this.rig;
    this.base(dt);
    r.heat = 0;
    r.air = !this.ground;
    if(this.vis>0) this.vis-=dt;
    if (this.fray && (this.fray.t += dt) > 0.5) this.fray = null;
    if (this.thread?.past) this.thread.past += dt;
    if (this.st === 'stun') {
      this.stunT -= dt;
      this.vx = damp(this.vx, 0, 8, dt);
      const slip = this.open && this.fray?.joint ? clamp(1 - this.fray.t / 0.35) : 0;
      this.to_(
        this.off || slip > 0.65 ? 'hurt' : 'kneel',
        { r: Math.sin(this.t * 9) * 0.012 + slip * 0.14, x: -13 * slip, sy: 1 - 0.15 * Math.sin(slip * PI) },
        26,
      );
      if (this.stunT <= 0) {
        if (!this.off) this.recover();
        this.next(0.3);
      }
    } else this.drive(dt);
    if (r.move && r.done) r.stop();
    const ph = this.st === 'fight' && !this.float && this.rise(N.turn);
    if (ph) {
      this.phase = ph;
      this.halt();
      this.onBreak();
      this.poise = 0;
      this.run(this.turn(ph));
    }
    this.oxA = damp(this.oxA, this.season === 2 ? (this.over ? 0.95 : this.phase === 3 ? 0.4 : 0.22) : 0, 1.6, dt);
    if (this.parting) this.rdT += dt;
    this.x = clamp(this.x, this.stage[0] + 40, this.stage[1] - 40);
    if (!this.float) this.fallTo(dt, this.ground ? 0 : 2400);
    const v = clamp(this.vx / 260, -1, 1) * this.f;
    let m = this.mod;
    if (this.fr === 'stand') m = { r: -0.05 * v, k: 0.04 * v, y: Math.abs(Math.sin(this.t * 4.4)) * 6 * Math.abs(v) };
    if (this.fr === 'wipe') m = { r: Math.sin(this.t * 2) * 0.008 };
    r.update(dt, this.x, this.y, this.f, this.fr, m, this.pk);
    this.traceSilk(dt);
    const q = this.parting ? null : this.gap; // asked for here, so that it is there to be seen before she tries it
    if (q) {
      const [x, y, l] = chord(this.x, this.y + 128, this.gapA || 0, this.x - 62, this.y + 4, this.x + 62, this.y + 250);
      Object.assign(q, { x, y, a: this.gapA || 0, len: l });
    }
  }

  traceSilk(dt) {
    const L = this.silk,
      r = this.rig;
    for (const p of L) p.age += dt;
    while (L.length && L[0].age > 0.23) L.shift();
    if (this.over || this.st === 'stun') {
      L.length = 0;
      return;
    }
    const [x, y] = r.j.tip,
      prev = this.lastTip;
    this.lastTip = { x, y, f: this.f };
    if (!prev || !r.move || r.mt > 0.28 || !['cut', 'rise', 'thrust', 'crush', 'dance'].includes(r.fr)) return;
    if (prev.f !== this.f || Math.abs(x - prev.x) > 420) {
      L.length = 0;
      return;
    }
    if (!L.length) L.push({ ...prev, age: dt });
    if (hyp(x - L.at(-1).x, y - L.at(-1).y) > 1) L.push({ x, y, age: 0 });
  }

  // A rolled edge of silk has its own weight, quite separate from the
  // horizontal gold joint the player can cut.
  drawSilk(b) {
    const L = this.silk;
    if (L.length < 2) return;
    const a = clamp(1 - L.at(-1).age / 0.23);
    const points = [],
      radii = [];
    for (let i = 1; i < L.length; i++) {
      const q = L[i - 1],
        r = L[i],
        d = hyp(q.x - r.x, q.y - r.y);
      for (let j = 0; j < 4; j++) {
        const t = j / 4,
          age = lerp(q.age, r.age, t);
        points.push([
          lerp(q.x, r.x, t),
          lerp(q.y, r.y, t) - age * age * 195 - Math.min(23, d * 0.16) * Math.sin(t * PI),
        ]);
        radii.push(0.18 + 1.05 * clamp(1 - age / 0.24));
      }
    }
    const last = L.at(-1);
    points.push([last.x, last.y]);
    radii.push(0.9);
    b.tube(
      points,
      radii.map((v) => v * 3.1),
      [0.22, 0.65, 0.62, 0.28 * a],
      M.SILK,
      0.12,
    );
    b.tube(points, radii, [0.86, 1, 0.94, 0.88 * a], M.GLOW, 0.55, 0);
  }

  draw(b) {
    this.drawSilk(b);
    this.drawThread(b);
    const o = this.own;
    o.reset();
    this.rig.tint = this.g.env && this.g.env.ink > 0.5 ? [0.96, 0.97, 1, 1] : [0.94, 0.95, 0.96, 1];
    paint(this, o, this.ghost ? 0.35 : 1);
    this.paint(b);
  }

  overlay(b) {
    if (!this.over) this.ring(b);
    this.pips(b);
    const L = this.line;
    if (L) {
      const k = clamp(L.t / L.T);
      inkPath(b, this.x, this.y + 92, this.x + this.f * 741, this.y + 92, k, true);
    }
    if (this.fray?.joint) rupture(b, this.x, this.y + 128, 158, this.fray.t / 0.46, this.f, 'jade');
    if (this.vis > 0 && this.own_ && !this.over)
      joint(
        b,
        this.own_,
        1,
        1,
        this.g.player.seams.some((s) => s.gap === this.own_),
        this.t,
        this.g.env.ink,
      );
    if (this.parting) {
      const q = this.road,
        k = clamp(this.rdT * 0.9),
        w = this.stage[1] - this.stage[0] + 400,
        y = q.y,
        held = this.went;
      b.seam(
        this.mid - (w / 2) * k,
        y,
        this.mid + (w / 2) * k,
        y,
        held ? 15 : 9 + Math.sin(this.t * 4) * 2,
        [1, 0.74, 0.3, 1],
        M.SEAM,
        1,
        1,
        3,
      );
      line(b, this.mid - (w / 2) * k, y, this.mid + (w / 2) * k, y, held ? 6 : 3.6 + Math.sin(this.t * 4), 1);
    }
  }
}

// ---- the curtain
class Curtain {
  constructor(g, o, x, dir, v, y, a) {
    Object.assign(this, { o, x, dir, v, t: 0, curtain: 1, past: 0, sway: rnd(6) });
    const l = 96;
    this.gap = gapOf(this, x, y, a, l);
    this.q = this.gap;
  }

  onThread(p) {
    this.past = 1;
    this.o.poise += N.lian.give;
    if (this.o.vis > 0 && !this.o.open) {
      this.o.vis = Math.min(this.o.showTime, this.o.vis + 0.36);
    } else if (this.o.st === 'fight' && this.o.last1 === 'lian') this.o.followSilk = true;
    this.g_ = 1;
  }

  step(dt, g) {
    this.t += dt;
    if (this.gone) return false;
    if (this.t > 0.5) this.x += this.dir * this.v * clamp((this.t - 0.5) * 3) * dt;
    this.gap && (this.gap.x = this.x);
    const p = g.player,
      [a, b] = g.bounds();
    if (this.past) {
      this.fade = (this.fade || 0) + dt;
      this.gap = null;
      if (this.fade > 0.5) return false;
      if (this.g_) {
        this.g_ = 0;
        g.fx.petals(this.x, this.q.y, 14, [STEEL, GOLD], 500, 0.5);
        g.sfx('jie', 4);
      }
    }
    if (!this.past && !this.hit && this.t > 0.5 && Math.abs(p.x - this.x) < 26 && !(p.path && p.path.q === this.gap)) {
      this.hit = 1;
      if (p.st === 'dash') {
        p.path = null;
        p.endDash();
      }
      p.outT = 0;
      p.perfectT = 0;
      if (p.st !== 'sheath' && !p.dead) {
        p.inv = 0;
        p.hurt(N.lian.d, this.dir, null, true, false, 'lian');
      }
      this.gap = null;
    }
    if (chance(dt * 30)) g.fx.spark(this.x, rnd(20, 560), rnd(6), 1, STEEL, 200);
    return this.x > a - 60 && this.x < b + 60;
  }

  draw(b, g) {
    const k = clamp(this.t * 2.2) * (1 - clamp((this.fade || 0) * 2)),
      q = this.q,
      ink = g.env && g.env.ink > 0.5;
    if (k < 0.02) return;
    for (const i of [-1, 1]) {
      const dx = i * 23,
        x = this.x + dx + Math.sin(this.t * 4 + i) * 2,
        m = q.y + Math.tan(q.a) * dx;
      const strand = (high, low) => {
        const points = [];
        for (let n = 0; n <= 12; n++) {
          const s = n / 12;
          points.push([x + Math.sin(s * PI) * Math.sin(this.t * 4.2 + s * 9 + i) * 3, lerp(low, high, s)]);
        }
        braid(b, points, this.t + i, 8, 0.96 * k);
      };
      strand(812, m + 48);
      if (m > 130) strand(m - 48, 4);
      mark(b, 'chime', x, m + 61, 24, 31, 0.14 * i, k, 0.1);
      for (let j = -3; j < 9; j++) {
        const y = q.y + (j + (i > 0 ? 0.5 : 0)) * 124,
          d = y - m;
        if (Math.abs(d) < 88 || y < 26) continue;
        const r = Math.sin(this.t * 3.4 + j * 1.7 + i) * 0.07 - 0.52,
          c = Math.cos(r),
          z = Math.sin(r),
          fall = (1 - k) * 90,
          f = this.dir;
        stamp(
          b,
          'ding',
          'cleaver',
          (u, v) => {
            const X = (u - 28) * 0.62 * f,
              Y = -(v - 12) * 0.62;
            return [x + X * c - Y * z * f, y + 48 + fall + X * z * f + Y * c];
          },
          { alpha: k, tint: ink ? [1.15, 1.2, 1.3, 1] : [1.5, 1.55, 1.65, 1] },
        );
      }
    }
    if (!this.past) {
      joint(b, q, 1, 1, false, this.t, g.env.ink);
      b.glow(this.x, q.y, 90, GOLD, 0.4 * k);
    }
  }
}
