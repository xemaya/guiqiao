// 守阙双剑: two swords that kept the hall door so long that they came to life. They thought it a pity, somebody without eyes or ears, and chiselled him a hole a day, seven days long. 飞光 is still pleased with it.
// One rope round both their waists. What it asks: do not stare at one of them. Get them into one line, one road through both (K along the rope), and sheathe: they run into each other, and stand there.
// Counter white or pass through red to pull their last knot tight, then cross them again.
// 挑战 (g.challenge): first they stand on both sides of her and the rope hangs loose between them: a road through both does nothing. Then they close up, the rope draws tight and lights, and it is as it always was, until they part again.
// Their lights never come closer together than SPACE; nobody ever has to turn the one and go through the other at the same moment.
import { clamp, damp, E, lerp, PI, segBox, sign, pick } from '../util.js';
import { braid } from '../drawings/kite-silk.js';
import { rupture } from '../drawings/relics.js';
import { mark, satin } from '../drawings/strikes.js';
import { Figure } from '../figure.js';
import { STRIDE } from '../batch.js';
import { bladeCut, bladeHit } from '../combat/blade.js';
import { Foe } from '../foes/foe.js';
import { Burst } from '../hazards.js';
import { Mid } from './mid.js';

const N = {
  name: '飞光 · 沉岳',
  sub: '守阙双剑',
  hp: 3300,
  need: 1e9,
  w: 22,
  h: 168,
  cast: 'bronze',
  as: 'fei',
  fig: {
    hip: 82,
    lamp: 0,
    first: 'stand',
    names: { sleep: 'stand', walk0: 'stand', walk1: 'stand', run: 'wind', hurt: 'wind', dash: 'cut', down: 'wind' },
  },
  guard: {
    school: '连索',
    rally: 0.54, // first pull apart where both swords are visible
    answer: '一穿双剑',
    punishLimit: 0.292,
    bank: 0.023,
    opening: 0.016,
    n: 3,
    through: 0.4,
    hand: 0.52,
    open: 3,
    worth: 1.5,
  },
  rest: [0.38, 0.29], // before half of it is gone, and after
  off: 0.68, // so long a collision takes that was not the last
  slack: 2.16, // and so long after it the rope hangs loose
  rope: 520,
  dian: { wind: 0.55, d: 12, reach: 210, v: 1500 },
  fan: { wind: [0.6, 0.5], d: 11 },
  pi: { wind: 1.1, d: 21, reach: 330 },
  zhen: { wind: 1.0, d: 14, step: 165, w: 62, h: 230 },
  jiao: { wind: [0.7, 0.7], d: [12, 19] },
  // ---- 挑战. apart: what they do from both sides of her, by turns; close: and what when they stand together; hold: how far off the slow one waits meanwhile; mild: from so many defeats on one blow from both sides is enough
  hard: {
    apart: [
      ['fan', 'zhen'],
      ['dian', 'pi'],
    ],
    close: ['jiao', 'pi'],
    hold: 330,
    mild: 3,
  },
};
const BIG = {
  w: 44,
  h: 236,
  as: 'chen',
  fig: {
    hip: 100,
    lamp: 0,
    scale: 1.04,
    names: {
      sleep: 'stand',
      idle: 'stand',
      walk0: 'stand',
      walk1: 'stand',
      side: 'over',
      sweep: 'crush',
      hurt: 'crush',
      kneel: 'crush',
    },
  },
  tint: [0.87, 0.93, 1, 1],
};
const TELL = { k: [['K'], '顺着红绳穿', ['L'], '归鞘'], big: '一刀两个' },
  KNOT = {
    k: [['白光', ''], ['guard'], '单按格开，或迎着', ['红光', ''], ['K'], '穿过'],
    big: '最后一扣，先让他们扯紧绳子',
  },
  DRAWN = { k: [['K'], '一道痕穿过两人，再按', ['L']], big: '绳紧了' },
  RED = [1, 0.12, 0.05, 1],
  PALE = [1, 0.93, 0.78, 1],
  CORD = [0.86, 0.09, 0.05, 1],
  GOLD = [1, 0.8, 0.4, 1];
const touchedByWing = (s, e) => segBox(s.a[0], s.a[1], s.b[0], s.b[1], e.x - e.w, e.y, e.x + e.w, e.y + e.h);

export class Shuang extends Mid {
  static is = {
    name: '守阙双剑',
    moves: {
      dian: ['电刺', '白'],
      fan: ['折返两刺', '白'],
      pi: ['重劈', '红'],
      zhen: ['震阶', '地'],
      jiao: ['交错', '白'],
    },
  };

  constructor(g, o) {
    super(g, o, { ...N, guard: { ...N.guard, tell: TELL } });
    this.quickSilver = true;
    this.fr = 'stand';
    this.n = 0;
    this.big = new Big(g, { x: o.x + 190, y: o.y || 0, of: this });
    g.foes.push(this.big);
    if (g.beats) g.beats.who.chen = this.big; // the slow one has a voice of his own
    this.drawn = false;
    this.taut = 0; // the rope, when it is the line to go along
    this.hard = !!g.challenge;
    this.phrase = 0; // which of the two ways to drive her
    this.droop = 0; // how far the rope hangs down meanwhile
    this.part();
  }

  // 挑战: from both sides again, so many times
  part(n = this.g.tries >= N.hard.mild ? 1 : 2) {
    this.pincer = this.hard ? n : 0;
    this.closed = 0; // what they have done since they closed up
    this.begun = false;
  }

  // the rope is no line to go along yet
  get slack() {
    return this.hard && this.pincer > 0 && !this.drawn && !this.open;
  }

  get guardCue() {
    if (!this.knotted && !this.slack && this.both(this.g.player.seams)) return '按 L 归鞘';
    if (this.slack) return '先避夹击';
    if (this.knotted) return '格白或迎红';
    return this.loose ? '等绳紧' : this.G.answer;
  }

  get challengeWindow() {
    return this.hard && this.st === 'fight' && !this.loose && !this.knotted && this.lined;
  }

  // from both sides, or side by side? -> what comes next
  drill() {
    // One begun is one done: a blow she turns must not make them start over
    if (this.begun) this.pincer ? this.pincer-- : this.closed++;
    if (!this.pincer && this.closed >= N.hard.close.length) this.part(1);
    this.begun = false;
    if (this.pincer) return N.hard.apart[this.phrase % 2][2 - this.pincer];
    if (!this.closed) {
      this.phrase++;
      this.loose = 0;
      this.g.sfx('shing');
      this.g.fx.spark((this.x + this.big.x) / 2, this.y + 92, 0, 9, CORD, 520, 1.4);
      if (!this.seen_) {
        this.seen_ = 1;
        const g = this.g,
          h = this.G.tell;
        if (!g.hintNow) g.hintNow = h;
        g.after(4, () => g.hintNow === h && h !== KNOT && h !== DRAWN && (g.hintNow = null));
      }
    }
    return N.hard.close[this.closed];
  }

  get late() {
    return this.hp < this.maxHp / 2 ? 1 : 0;
  }

  // both of them on one side of her, and near enough for one road
  get lined() {
    const p = this.g.player,
      a = this.x - p.x,
      b = this.big.x - p.x;
    return a * b > 0 && Math.max(Math.abs(a), Math.abs(b)) < 400 && Math.abs(a - b) < 260;
  }

  *wakes() {
    this.to_('stand', null, 8);
    this.g.sfx('shing');
    yield 0.5;
  }

  // ---- what comes next
  *think(w) {
    const g = this.g,
      p = g.player,
      B = this.big;
    this.to_('walk');
    B.to_('walk');
    // Let the light sword go first. Its brother keeps the far end of the cord
    // until they have traded places. A renewed cord always leaves a way through both.
    const s = sign(B.x - p.x),
      set = this.hard && this.drill(),
      beside = this.hard ? !this.pincer : this.n % 3 === 1 && !this.apart_,
      split = this.hard ? this.pincer > 0 : this.n === 0 || this.apart_;
    this.apart_ = 0;
    this.tick = (dt) => {
      const [a, b] = this.stage,
        d = Math.abs(B.x - p.x);
      const hold = split ? (this.hard ? N.hard.hold : 450) : 240;
      B.vx = damp(B.vx, d > hold + 65 ? -s * 300 : d < hold - 45 ? s * 290 : 0, 7, dt);
      B.f = sign(p.x - B.x || 1);
      const to = clamp(beside ? B.x - s * 120 : p.x - s * 250, a + 70, b - 70),
        dx = to - this.x;
      this.vx = damp(this.vx, clamp(dx * 7, -880, 880), 11, dt);
      this.f = Math.abs(this.vx) > 200 ? sign(this.vx) : sign(p.x - this.x || 1);
    };
    yield w;
    // Coming out of a collision they separate, then cover one another.
    // The lift of the heavy sword and the turn of the light one never share a flash.
    const rally = this.loose > 0 && !beside;
    const m = this.force || set || this.answerTo(p, rally);
    this.force = null;
    this.begun = this.hard;
    this.n++;
    this.move = this.last = m;
    yield* this[m]();
    this.move = null;
    this.next(p.dead ? 1 : N.rest[this.late]);
  }

  answerTo(p, rally) {
    if (!this.n) return 'fan';
    // Cover the wrist taking repeated blows, only between exchanges.
    if (this.protect && !this.knotted && !this.loose) {
      const target = this.protect;
      this.protect = this.struck = null;
      return target === this.big ? 'fan' : 'pi';
    }
    // If she chased through the loose rope, strike from either end.
    // On a cornered target lift the heavy sword instead of retreating.
    const flanked = (this.x - p.x) * (this.big.x - p.x) < 0,
      [l, r] = this.stage,
      near = Math.abs(this.big.x - p.x) < 340;
    if (rally && !this.knotted) return flanked ? 'zhen' : 'fan';
    if (this.knotted && this.last !== 'jiao') return 'jiao';
    if (flanked && this.last !== 'fan') return 'fan';
    if (near && Math.min(p.x - l, r - p.x) < 160 && this.last !== 'pi') return 'pi';
    const set = this.late ? ['fan', 'jiao', 'pi', 'jiao', 'zhen'] : ['dian', 'pi', 'jiao', 'fan', 'zhen'];
    return pick(set.filter((m) => m !== this.last && (m !== 'pi' || near)));
  }

  wait_() {
    this.vx = 0;
    this.big.vx = 0;
  }

  // ---- the fast one
  // he is in front of her, on side s, and has gone in by the time the light has come and gone
  *stab(T, d, past = 0) {
    const g = this.g,
      p = g.player;
    this.rig.play('w', [
      [T * 0.5, 'wind', { x: 0 }, { x: -14, r: 0.05 }],
      [T * 0.5, 'wind', { x: -14, r: 0.05 }, { x: -26, r: 0.1 }],
    ]);
    this.tick = (dt) => {
      const s = sign(this.x - p.x);
      this.f = -s;
      this.vx = damp(this.vx, clamp((p.x + s * 200 - this.x) * 6, -900, 900), 12, dt);
      this.big.idle(dt);
    };
    this.warnWhite();
    yield T - 0.34;
    const f = this.f;
    const to = clamp(p.x + f * (past || -96), this.stage[0] + 70, this.stage[1] - 70);
    this.tick = null;
    this.wait_();
    this.flashTip(false);
    yield 0.34;
    g.sfx('swing', 1);
    g.sfx('dash', 1);
    this.rig.play('h', [
      [0.1, 'dash', { sx: 1.3, sy: 0.86 }, { sx: 1.1 }],
      [0.4, 'cut', { x: 12 }, {}],
    ]);

    this.arc(10, 96, 60, N.dian.reach, { a0: 0.5, a1: -0.4, sq: 0.4, life: 0.18, c: GOLD });
    let t = 0,
      met = 0;
    this.tick = (dt) => {
      t += dt;
      const x = this.x;
      this.vx = 0;
      this.x = f > 0 ? Math.min(to, x + N.dian.v * dt) : Math.max(to, x - N.dian.v * dt);
      if (f * (to - x) < 0) this.x = x;
      if (t < 0.13 && !met && this.strike([this.x + f * 60, this.y + 92, 120, 40], d, false)) met = 1;
      this.big.idle(dt);
    };
    yield 0.2;
  }

  *dian() {
    yield* this.stab(N.dian.wind, N.dian.d);
    yield 0.27;
  }

  *fan() {
    const [a, b] = N.fan.wind;
    yield* this.stab(a, N.fan.d, 210);
    this.f = sign(this.g.player.x - this.x || 1);
    yield* this.stab(b, N.fan.d);
    yield 0.27;
  }

  // ---- the slow one. The other stands by him meanwhile
  *beside() {
    const B = this.big,
      p = this.g.player;
    this.to_('walk');
    this.tick = (dt) => {
      const s = sign(B.x - p.x),
        to = this.slack ? p.x - s * 250 : B.x + s * 110; // from both sides: he keeps the other one
      this.vx = damp(this.vx, clamp((to - this.x) * 5, -700, 700), 9, dt);
      this.f = sign(p.x - this.x || 1);
      B.vx = damp(B.vx, 0, 8, dt);
    };
  }

  *pi() {
    const g = this.g,
      p = g.player,
      B = this.big,
      T = N.pi.wind;
    // he does not lift it for somebody he cannot reach
    for (let t = 0; t < 1.4 && Math.abs(p.x - B.x) > 300; t += 0.03) {
      B.look();
      B.vx = B.f * 475;
      yield 0.03;
    }
    yield* this.beside();
    B.look();
    B.rig.play('w', [
      [T * 0.4, 'over', { y: 0 }, { x: -10, r: 0.05 }],
      [T * 0.6, 'over', { x: -10, r: 0.05 }, { x: -20, r: 0.12, sy: 1.05 }],
    ]);
    yield T - 0.34;
    B.look();
    B.flashTip(true);
    yield 0.34;
    B.rig.play('h', [
      [0.07, 'over', { r: 0 }, { r: -0.4, x: 34 }, E.in],
      [0.1, 'crush', { sy: 0.8, sx: 1.16, x: 30 }, { x: 16 }],
      [0.7, 'crush', { x: 16 }, { x: 10 }],
    ]);
    g.sfx('swing', 4);
    B.vx = B.f * clamp(Math.abs(p.x - B.x) * 2.4, 200, 760);
    yield 0.07;
    g.sfx('slam');
    g.shake(18, 0, -14);
    B.arc(20, 130, 130, N.pi.reach);
    const x = B.x + B.f * 170;
    g.fx.impact(x, B.y, 260, B.f);
    g.fx.dust(x, B.y, 18, 0);
    let met = 0,
      t = 0;
    this.tick = (dt) => {
      t += dt;
      B.vx = damp(B.vx, 0, 10, dt);
      if (t < 0.13 && !met && B.strike([B.x + B.f * 150, B.y + 90, 170, 96], N.pi.d, true)) met = 1;
      this.vx = damp(this.vx, 0, 8, dt);
    };
    yield 0.4;
  }

  // the ground says where, a second before
  *zhen() {
    const g = this.g,
      p = g.player,
      B = this.big,
      { wind: T, d, step, w, h } = N.zhen;
    yield* this.beside();
    B.look();
    const [a, b] = this.stage;
    // The center breaks first, then its neighbours. The delayed
    // strokes cannot follow her across the stage.
    for (const i of [-1, 0, 1]) {
      const x = p.x + i * step;
      if (x > a + 30 && x < b - 30)
        g.haz.push(new Burst(x, B.y, d, h, w, T + (i && this.late && !this.relief ? 0.27 : 0), this.move));
    }
    B.rig.play('w', [
      [T * 0.5, 'over', { y: 0 }, { y: 6, sy: 1.04 }],
      [T * 0.5, 'over', { y: 6, sy: 1.04 }, { y: 14, sy: 1.08 }],
    ]);
    yield T - 0.34;
    B.flashTip(true);
    yield 0.34;
    B.rig.play('h', [
      [0.09, 'crush', { sy: 0.74, sx: 1.2 }, {}],
      [0.6, 'crush', {}, {}],
    ]);
    g.sfx('slam');
    g.shake(15, 0, -12);
    yield 0.7;
  }

  // one white, one red: and at the moment of the red they stand one behind the other
  *jiao() {
    const g = this.g,
      p = g.player,
      B = this.big,
      [t0, t1] = N.jiao.wind,
      [d0, d1] = N.jiao.d;
    const s = sign(B.x - p.x);
    if (sign(this.x - p.x) !== s) {
      // first to his brother's side
      this.to_('walk');
      let t = 0;
      this.tick = (dt) => {
        t += dt;
        this.vx = damp(this.vx, clamp((p.x + s * 190 - this.x) * 7, -1100, 1100), 14, dt);
        this.f = sign(this.vx || 1);
      };
      for (; t < 0.7 && (this.x - p.x) * s < 90; ) yield 0.02;
    }
    yield* this.stab(t0, d0);
    this.to_('stand', { x: -6 }, 9);
    this.f = -s;
    B.look();
    B.rig.play('w', [
      [t1 * 0.5, 'side', { x: 0 }, { x: -14, r: 0.04 }],
      [t1 * 0.5, 'side', { x: -14, r: 0.04 }, { x: -24, r: 0.08 }],
    ]);
    this.tick = (dt) => {
      this.vx = 0;
      B.vx = damp(B.vx, clamp((p.x + s * 235 - B.x) * 5, -520, 520), 10, dt);
    };
    yield t1 - 0.34;
    this.tick = null;
    this.wait_();
    B.look();
    B.flashTip(true);
    this.taut = 1;
    yield 0.34;
    B.rig.play('h', [
      [0.1, 'sweep', { sx: 1.2, x: 30 }, { x: 12 }],
      [0.6, 'sweep', { x: 12 }, {}],
    ]);
    g.sfx('swing', 4);
    g.shake(7);
    B.arc(0, 118, 130, N.pi.reach, { a0: 2.8, a1: -0.8, sq: 0.34, life: 0.26 });
    let t = 0,
      met = 0;
    this.tick = (dt) => {
      t += dt;
      B.vx = damp(B.vx, 0, 10, dt);
      if (t < 0.13 && !met && B.strike([B.x + B.f * 150, B.y + 96, 190, 60], d1, true)) met = 1;
    };
    yield 0.51;
  }

  // ---- what is done to them
  // A fresh counter tightens the last knot. Miss the pass and the cord
  // slackens again. Do not take a counter back mid-sheath.
  get knotted() {
    return this.left === 1 && !this.drawn && !this.open && !this.over;
  }

  cordHint(h) {
    const g = this.g;
    if (!g.hintNow || [KNOT, DRAWN, TELL].includes(g.hintNow)) g.hintNow = h;
    this.G.tell = h;
    this.G.answer = h === KNOT ? '格白或迎红' : h === DRAWN ? '穿双剑归鞘' : N.guard.answer;
  }

  drawTight() {
    if (!this.knotted) return;
    if (!this.tugged) {
      this.tugged = true;
      this.advance(this.maxHp * 0.026);
    }
    this.drawn = true;
    this.knotTurn = (this.knotTurn || 0) + 1;
    this.tightLeft = (this.g.challenge ? 3.1 : 4.1) + Math.min(3, this.g.tries) * 0.42;
    this.loose = this.pincer = this.closed = 0;
    this.begun = false;
    this.cordHint(DRAWN);
    const m = (this.x + this.big.x) / 2;
    this.g.fx.spark(m, this.y + 92, 0, 11, GOLD, 560, 1.5);
    this.g.sfx('shing');
  }

  onParry(p, fine) {
    const fresh = fine || p.fine || this.g.tries >= 2;
    super.onParry(p, fine);
    if (this.off && fine && !this.knotted) this.stunT = Math.min(this.stunT, 0.58);
    if (fresh) this.drawTight();
  }

  onFoiled() {
    this.drawTight();
  }

  recover() {
    super.recover();
    this.tugged = this.switched = this.lastBlade = null;
    // Each clash takes out a binding. A second bout starts with
    // fewer loops, but the brothers first have to close the trap.
    if (!this.g.challenge) {
      this.left = 2;
      this.hard = this.g.tries < 2;
    }
    this.drawn = false;
    this.part(this.g.challenge ? undefined : 1);
    this.G.answer = N.guard.answer;
    this.G.tell = TELL;
  }

  crossed(s) {
    super.crossed(s);
    if (s.free || !s.hits.has(this) || !s.hits.has(this.big)) return;
    // The ordinary dash catches sleeves just beyond either endpoint.
    // The rope needs one through-cut from the outside, not two grazes.
    // Record the alignment now so moving during L cannot change the result.
    const l = Math.min(s.a[0], s.b[0]) - 10,
      r = Math.max(s.a[0], s.b[0]) + 10;
    s.grazedPair = this.x < l || this.x > r || this.big.x < l || this.big.x > r;
    s.slackPair = !!(this.slack || this.knotted || this.loose > 0);
    if (this.drawn && !s.grazedPair && !s.slackPair) {
      s.knotTurn = this.knotTurn;
      this.tightLeft = Math.max(this.tightLeft, 0.92);
    }
  }

  // one road through both of them, and the blade home
  both(L = []) {
    // Crossing is recorded while K is travelling. One of them stepping
    // onto yesterday's trail while L is playing cannot retroactively count.
    return L.some(
      (s) =>
        !s.grazedPair &&
        !s.slackPair &&
        (s.knotTurn === undefined || (this.drawn && s.knotTurn === this.knotTurn)) &&
        (!s.free || s.gap) &&
        s.hits.has(this) &&
        s.hits.has(this.big),
    );
  }

  clash() {
    const g = this.g,
      s = g.seq || g.t;
    if (this.slack && !this.over) {
      this.refuse('松', this.h + 90, 1);
      return;
    }
    if (this.met_ === s || this.over || this.open || this.loose > 0) return;
    if (this.knotted) {
      this.cordHint(KNOT);
      return;
    }
    this.met_ = s;
    const m = (this.x + this.big.x) / 2;
    g.sfx('clang');
    g.sfx('gong');
    g.shake(16);
    g.stop(0.1);
    this.bell = { x: m, y: this.y + 102, t: 0 };
    this.protect = this.struck = null;
    for (const a of [0, PI]) g.fx.spark(m, this.y + 104, a, 16, GOLD, 1000, 0.6);
    g.popAt(m, this.y + 290, '撞', { size: 9, color: '#ffe9b8', glow: '0 0 20px #a02a08', life: 760 });
    this.jolt = 1;
    this.whole = true;
    // Three successful collisions and a fully used opening take one third
    // together. A clean third round should not lead to a near-empty fourth.
    this.hurtBy(g.challenge ? this.maxHp / (12 * N.guard.n) : 60);
    this.whole = false;
    const crossedBlades = this.switched === this.left;
    if (this.over || this.wear(1)) return;
    if (this.knotted) this.cordHint(KNOT);
    // not the last one: they are only thrown together
    this.halt();
    this.onBreak();
    this.st = 'stun';
    this.off = true;
    // A pull from both ends tangles the brothers when they collide.
    // Their white / red wind-ups and the final knot are unchanged.
    this.stunT = N.off + (crossedBlades ? 0.24 : 0);
    this.loose = this.stunT + N.slack;
    this.apart_ = 1; // and the next thing they do is get away from each other
    this.part();
  }

  onCut(n, lines, ins, gold, L) {
    if (this.over || (this.g.seq && this.met_ === this.g.seq)) return false;
    if (this.both(L)) {
      this.marks.length = this.big.marks.length = 0;
      const was = this.open;
      if (!was) this.clash();
      if (!was) return this.over;
    }
    return super.onCut(n, lines, ins, gold, L);
  }

  // the same life, and another place
  cover(q, a) {
    // Switching targets on a different stroke pulls the two ends of
    // the same binding. A single wide cut through both is not a switch.
    if (!this.over && this.st === 'fight' && a?.from === this.g.player && !a.reflected) {
      const edge = a.from.atk || a,
        previous = this.lastBlade;
      if (previous?.edge !== edge) {
        if (previous && previous.q !== q && this.t - previous.t < 1.45 && this.switched !== this.left) {
          this.switched = this.left;
          if (this.advance(this.maxHp * 0.018)) {
            this.pull = { t: 0, reverse: q === this };
            this.g.sfx('shing');
          }
        }
        this.lastBlade = { edge, q, t: this.t };
      }
    }
    if (this.hard || this.relief || this.st !== 'fight' || this.open || this.over) return;
    const last = this.struck;
    this.struck = { t: this.t, q, n: last?.q === q && this.t - last.t < 0.69 ? last.n + 1 : 1 };
    if (this.struck.n >= 3) this.protect = q;
  }

  onHit(a) {
    this.cover(this, a);
    return super.onHit(a);
  }

  hitOther(q, a) {
    this.cover(q, a);
    const g = this.g;
    if (this.over) return false;
    if (!this.open && this.st !== 'stun') this.spent(0.34);
    this.plain = true;
    bladeHit(this, a);
    this.plain = false;
    q.crack(a.heavy ? 2 : 1);
    q.rig.flash = 0.05;
    q.rig.squash(0.8);
    g.sfx(a.heavy ? 'hitBig' : 'hit');
    g.fx.spark(q.x - a.dir * 14, q.cy + 20, a.dir > 0 ? 0.3 : PI - 0.3, a.heavy ? 16 : 9);
    g.fx.burst(q.x, q.cy, 84, [1, 0.62, 0.3, 1], 0.55, 0.11);
    return true;
  }

  cutOther(q, n, ins, gold, L) {
    if (this.over) return false;
    q.marks.length = 0;
    // Disarming the pair and collecting their opening are two distinct
    // actions, whichever body is encountered first in this click.
    if (this.g.seq && this.met_ === this.g.seq) return false;
    if (!this.open && this.both(L)) {
      this.marks.length = 0;
      this.clash();
      return this.over;
    }
    if (!this.open) this.spent(1);
    bladeCut(this, n, ins, gold, q.spend(), L);
    q.rig.flash = 0.1;
    return this.over;
  }

  // The world is held during the three passes. They must share a line too.
  onButterfly(power, trails = []) {
    const both = trails.some((s) => touchedByWing(s, this) && touchedByWing(s, this.big));
    const r = super.onButterfly(power);
    if (r && both && !this.over && !this.open) this.clash();
    return r;
  }

  onBreak() {
    super.onBreak();
    this.taut = 0;
    if (!this.big) return;
    this.big.vx = 0;
    this.big.rig.stop();
    this.big.to_('hurt', null, 26);
  }

  up() {
    this.big.to_('walk');
    super.up();
  }

  finish() {
    if (this.over) return;
    super.finish();
    if (this.g.hintNow === KNOT || this.g.hintNow === DRAWN) this.g.hintNow = null;
    this.snapped = 0.001;
    this.g.sfx('snip');
  }

  *leaves() {
    this.big.to_('walk', null, 6);
    this.to_('stand', null, 6);
    yield 0.8;
  }

  update(dt) {
    const p = this.g.player,
      B = this.big;
    super.update(dt);
    if (this.bell && (this.bell.t += dt) > 0.59) this.bell = null;
    if (this.pull && (this.pull.t += dt) > 0.32) this.pull = null;
    if (this.protect && this.t - this.struck.t > 1.7) this.protect = this.struck = null;
    if (this.snapped) this.snapped += dt;
    if (
      this.drawn &&
      !this.open &&
      !this.over &&
      !this.g.seq &&
      this.st === 'fight' &&
      this.g.tries < 3 &&
      (this.tightLeft -= dt) <= 0
    ) {
      this.drawn = false;
      this.cordHint(KNOT);
    }
    this.loose = Math.max(this.slack ? 0.05 : 0, (this.loose || 0) - dt);
    this.taut = damp(this.taut, this.lined && !this.loose && !this.over && this.st !== 'intro' ? 1 : 0, 6, dt);
    this.droop = damp(this.droop, this.slack && !this.over && this.st !== 'intro' ? 1 : 0, 7, dt);
    if (this.jolt) {
      // thrown against each other
      this.jolt = Math.max(0, this.jolt - dt * 4);
      const m = (this.x + B.x) / 2,
        s = sign(B.x - this.x);
      this.x = damp(this.x, m - s * 44, 16, dt);
      B.x = damp(B.x, m + s * 44, 16, dt);
    }
    // so far and no further apart
    const d = B.x - this.x;
    if (Math.abs(d) > N.rope && !this.over) B.x = this.x + sign(d) * N.rope;
    if (this.st === 'intro' || this.over) {
      B.f = this.f;
      if (this.over) B.f = sign(p.x - B.x || 1);
    }
  }

  glow() {}

  // the rope hangs between them; when it is the line to go along it is taut, and shines
  overlay(b) {
    super.overlay(b);
    if (this.st === 'gone' && !this.snapped) return;
    const B = this.big,
      a = [this.x, this.y + 78],
      z = [B.x, B.y + 100],
      golden = this.drawn && this.left === 1,
      k = golden ? 1 : clamp(this.taut) * (this.knotted ? 0.12 : 1),
      sag = Math.max((1 - k) * clamp(1 - Math.abs(z[0] - a[0]) / N.rope) * 66 + 6, 104 * this.droop),
      P = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      if (this.snapped && Math.abs(u - 0.5) < 0.06) continue;
      const fall = this.snapped ? clamp(this.snapped * 1.6) * (0.5 - Math.abs(u - 0.5)) * 190 : 0;
      P.push([
        lerp(a[0], z[0], u),
        Math.max(6, lerp(a[1], z[1], u) - sag * Math.sin(u * PI) - fall + Math.sin(this.t * 3 + u * 5) * 1.4 * (1 - k)),
      ]);
    }
    const draw = (L) => {
      if (L.length < 2) return;
      braid(b, L, this.t, 8 + 5 * k, 0.98 - 0.48 * this.droop);
      // The gold stays on the rope even while it swings. Do not draw a
      // straight chord through a loose or already severed link.
      if (golden || k > 0.28)
        satin(b, golden ? 'ore' : 'scarlet', L, 13 + 8 * k, golden ? 1 : 0.73 * k, golden ? 0.6 : 0.17);
    };
    if (this.snapped) {
      draw(P.slice(0, P.length / 2));
      draw(P.slice(P.length / 2));
    } else {
      draw(P);
      if (this.pull) {
        const u = clamp(this.pull.t / 0.32);
        const z = (this.pull.reverse ? 1 - u : u) * (P.length - 1);
        const i = Math.min(P.length - 2, Math.floor(z)),
          a = P[i],
          c = P[i + 1];
        mark(
          b,
          'ore',
          lerp(a[0], c[0], z - i),
          lerp(a[1], c[1], z - i),
          90,
          23,
          Math.atan2(c[1] - a[1], c[0] - a[0]),
          Math.sin(PI * u),
          0.27,
        );
      }
      const [x, y] = P[5];
      mark(
        b,
        'knot',
        x,
        y,
        36 + 14 * k,
        35 + 14 * k,
        0.18 * Math.sin(this.t * 4),
        0.62 + 0.35 * k,
        golden ? 0.53 : 0.12,
      );
      if (golden) mark(b, 'ore', x, y, 114, 25, 0.12, 1, 0.65);
    }
    if (this.bell) {
      const { x, y, t } = this.bell;
      rupture(b, x, y, 208, t / 0.55, this.f, 'silk');
      for (const d of [-1, 1]) mark(b, 'clang', x, y, d * (163 + 126 * t), 51, d * 0.72, clamp(1 - t / 0.44), 0.55);
    }
  }
}

// 沉岳: as wide as a wall, and never in a hurry
class Big extends Foe {
  constructor(g, o) {
    super(g, { w: BIG.w, h: BIG.h, hp: 1, big: true, ...o });
    this.awake = this.boss = this.mate = true;
    this.kind = 'shuang';
    this.rig = new Figure('bronze', BIG.as, BIG.fig);
    this.rig.tint = BIG.tint;
    this.fr = 'sleep';
    this.mod = null;
    this.pk = 9;
    this.walk = 0;
    this.arc = o.of.arc;
    this.gap = undefined;
  }

  // what is done to him is done to both
  get st() {
    return this.of ? this.of.st : 'calm';
  }

  set st(v) {}

  get over() {
    return !!this.of && this.of.over;
  }

  to_(fr, mod, k = 12) {
    this.rig.stop();
    this.fr = fr;
    this.mod = mod;
    this.pk = k;
  }

  look() {
    this.f = sign(this.g.player.x - this.x || 1);
  }

  idle(dt) {
    this.vx = damp(this.vx, 0, 6, dt);
    this.look();
  }

  flashTip(red) {
    const [x, y] = this.rig.j.tip;
    this.g.combat.signal(this, red, 0.34);
    this.g.sfx('glint');
    this.g.fx.glint(x, y, red ? RED : PALE, 1.7, true);
  }

  onHit(a) {
    return this.of.hitOther(this, a);
  }

  onCut(n, lines, ins, gold, L) {
    return this.of.cutOther(this, n, ins, gold, L);
  }

  onParry(p, fine) {
    this.of.onParry(p, fine);
  }

  onFoiled() {
    this.of.drawTight();
  }

  onPass(p, a) {
    super.onPass(p, a);
    this.of.bladeDamage(4, false);
    return true;
  }

  onButterfly() {
    return false;
  }

  update(dt) {
    const o = this.of,
      r = this.rig;
    this.base(dt);
    const [a, b] = o.stage;
    if (o.st === 'stun') {
      this.vx = 0;
      if (!r.move) this.to_('hurt', { r: Math.sin(this.t * 7) * 0.015 }, 20);
    }
    this.x = clamp(this.x + this.vx * dt, a + 70, b - 70);
    if (r.move && r.done) r.stop();
    r.heat = o.rig.heat;
    const s = clamp(Math.abs(this.vx) / 170, 0, 1.3);
    let fr = this.fr,
      m = this.mod;
    if (fr === 'walk') {
      this.walk += dt * 2.6 * s;
      fr = s > 0.15 ? 'walk' + (Math.floor(this.walk) & 1) : 'walk0';
      m = { y: Math.sin((this.walk % 1) * PI) * 6 * Math.min(1, s * 2) };
    }
    r.update(dt, this.x, this.y, this.f, fr, m, this.pk);
  }

  draw(b) {
    this.own.reset();
    this.rig.draw(this.own);
    b.d.set(this.own.d.subarray(0, this.own.n * STRIDE), b.n * STRIDE);
    b.n += this.own.n;
  }

  overlay(b) {
    this.ring(b);
  }
}
