// 鲁侯: a sea bird came down outside his city, and he had it brought into the temple, had music played for it and an ox and a sheep killed. On the third day it was dead. He has not understood, and is still keeping birds.
// Every eight seconds the cage grows narrower. Follow either hinge and sheathe.
// The last pair tilts up like a bird taking flight.
// Three of them, and the roof comes down on his own head.
// 挑战 (g.challenge): he feasts and seats her before he shuts anything, and a cage comes down with its hinges tight. His own throne, driven into the bars, is what knocks them open, for a while.

import { inkPath, rupture } from '../drawings/relics.js';
import { mark, split } from '../drawings/strikes.js';
import { chance, clamp, damp, E, hash, hex, lerp, PI, rnd, sign, TAU } from '../util.js';
import { cutout } from '../drawings/cutout.js';
import { M } from '../batch.js';
import { gapOf, joint } from '../gap.js';
import { Sent } from '../hazards.js';
import { Rule } from '../rules/rule.js';
import { roomFor, glide } from './footwork.js';
import { Mid } from './mid.js';

const N = {
  name: '鲁侯',
  sub: '海鸟止于鲁郊',
  hp: 2000,
  need: 1e9,
  w: 46,
  h: 230,
  cast: 'sky',
  as: 'niao',
  fig: {
    scale: 0.79,
    names: {
      sleep: 'stand',
      walk0: 'stand',
      walk1: 'stand',
      side: 'stand',
      dance: 'stand',
      thrust: 'cut',
      hurt: 'kneel',
      crush: 'kneel',
    },
  },
  guard: {
    school: '金笼',
    rally: 0.56, // the bearers lift him back into place before the next decree
    answer: '穿栏断笼',
    punishLimit: 0.295,
    bank: 0.022,
    opening: 0.016,
    n: 3,
    through: 0.4,
    hand: 0.5,
    open: 3.48,
    worth: 1.7,
  },
  rest: 0.36,
  seat: 78, // how high they carry him
  yan: { wind: 0.7, d: 11, v: 640, up: 330, g: 900 },
  zuo: { wind: 1.0, d: 16, v: 980, w: 52, h: 128 },
  fu: { wind: 0.65, d: 13, reach: 250 },
  long: { wind: 1.5, d: 15, every: 6.7, soon: 2.32 }, // every: from one cage to the next; soon: when the last one has been cut
  wide: [660, 430, 262], // half as wide as the three of them are: the last leaves 520
  // ---- 挑战. before: so many moves before the first cage, and before each of the others; every: from one cage to the next, narrower one; show: so long the hinges stay open; mild: from so many defeats on they never shut
  hard: { before: [2, 1], every: 9.5, show: 3.6, mild: 3 },
};
const TELL = { k: [['K'], '顺着栏杆上的金缝', ['L'], '归鞘'], big: '笼子在收' },
  FIRST = { ...TELL }, // the same words, but these stay from the first cage on until one has been cut
  FLIGHT = { k: ['同时按', ['W', 'A/D', 'K'], '斜穿金缝，再按', ['L']], big: '最后一道，往上飞' },
  GILT = hex(0xe8b84c),
  DEEP = hex(0x8a5a1c),
  RED = [1, 0.13, 0.05, 1],
  LACQ = hex(0x8c2018),
  PLUME = [
    [0.96, 0.97, 1, 1],
    [0.7, 0.82, 0.92, 1],
  ];

export class Niao extends Mid {
  static is = {
    name: '养鸟鲁侯 · 金笼',
    moves: { yan: ['赐宴', '弹'], zuo: ['赐座', '红'], fu: ['拂尘', '白'], long: ['合笼', '地'] },
  };

  constructor(g, o) {
    super(g, o, { ...N, guard: { ...N.guard, tell: TELL } });
    this.fr = 'stand';
    this.seat = N.seat;
    // he sits on what they carry
    const rig = this.rig,
      up = rig.update;
    rig.update = (dt, x, y, ...r) => up.call(rig, dt, x, y + this.seat, ...r);
    this.n = 0;
    this.shut = 0; // how many cages since he last had to begin again
    this.clock = N.long.soon;
    this.cage = g.rule(Cage);
    this.cage.of(this);
    this.steps = 0;
    this.roof = 0;
    this.lid = null;
    this.hard = !!g.challenge;
    this.did = 0; // moves since the last cage was cut
  }

  // 挑战: the hinges of the cage she is in have sprung
  get guardDisplay() {
    if (this.shuts && this.cage.loose) return { time: this.cage.left / this.cage.span };
  }

  get guardCue() {
    if (this.cage.sheath(this.g.player.seams)) return '按 L 归鞘';
    if (this.chair && this.cage.w && !this.cage.loose) return '迎着宝座穿';
    if (!this.shuts) return this.G.answer;
    if (!this.cage.w) return '先避连招';
    return this.cage.loose ? this.G.answer : '等宝座撞栏杆';
  }

  get challengeWindow() {
    return this.hard && this.st === 'fight' && this.cage.loose;
  }

  *wakes() {
    this.lit = 1;
    this.g.sfx('bird');
    this.g.sfx('qin', { k: 2, v: 1 });
    this.to_('stand', null, 8);
    yield 0.6;
  }

  // ---- what comes next
  *think(w) {
    const g = this.g,
      p = g.player;
    const room = this.cage.room();
    // Bearers carry him away from a rush or forward behind a flying seat.
    // The gap belongs to the cage and stays where the player first saw it.
    const far = this.last === 'fu' || this.last === 'yan',
      goal = roomFor(this, far ? 470 : 285, 190, 140, room);
    this.to_('stand');
    yield* glide(this, this.x + clamp(goal - this.x, -335, 335), w);
    const m = this.force || this.choose();
    this.force = null;
    this.still();
    this.f = sign(p.x - this.x || 1);
    this.move = this.last = m;
    yield* this[m]();
    this.move = null;
    this.next(p.dead ? 1 : N.rest);
  }

  choose() {
    const d = Math.abs(this.g.player.x - this.x);
    if (this.hard || (this.cage.w && this.shuts && !this.cage.loose)) return this.hunts(d);
    if (this.clock <= 0) return 'long';
    if (d < 230 && this.last !== 'fu') return 'fu';
    return ['yan', 'zuo', 'yan', 'zuo'][this.n++ % 4];
  }

  // 挑战. In the open he drives her first; round a shut cage the throne goes, again and again, until the hinges have sprung
  hunts(d) {
    const c = this.cage,
      near = d < 230 && this.last !== 'fu';
    if (!c.w) {
      if (this.did >= N.hard.before[this.shut ? 1 : 0]) return 'long';
      this.did++;
      return near ? 'fu' : this.last === 'zuo' ? 'yan' : ['yan', 'zuo'][this.n++ % 2];
    }
    if (this.clock <= 0 && (!this.shuts || (c.sprung && !c.loose))) return 'long';
    if (!c.loose && this.last !== 'zuo') return 'zuo';
    return near ? 'fu' : 'yan';
  }

  // 赐宴: three gold dishes, one after the other, and in every one of them a whole ox
  *yan() {
    const g = this.g,
      p = g.player,
      B = N.yan;
    this.rig.play('w', [[0.7, 'rise', { y: 0 }, { y: 8, sy: 1.04 }]]);
    yield* this.lead(B.wind, false);
    this.rig.play('h', [
      [0.12, 'cut', { sx: 1.1, x: 12 }, { x: 4 }],
      [0.8, 'cut', { x: 4 }, {}],
    ]);
    // A quick return spoils the rest of this feast, never a later one.
    const feast = {};
    for (let i = 0; i < 3 && !feast.stopped; i++) {
      this.f = sign(p.x - this.x || 1);
      const x = this.x + this.f * 60,
        y = this.y + 190,
        T = clamp(Math.abs(p.x - x) / B.v, 0.45, 1.1),
        vy = (p.cy - y + 0.5 * B.g * T * T) / T;
      g.sfx('swing', i);
      g.haz.push(
        new Sent(this, x, y, (p.x + p.vx * 0.2 - x) / T, vy, B.d, {
          life: 2.6,
          r: 50,
          g: B.g,
          paint: dish,
          feast,
          single: !this.relief,
        }),
      );
      yield 0.26;
    }
    yield 0.28;
  }

  gotBack(q) {
    const g = this.g;
    if (this.over || q?.feast?.stopped) return;
    if (q?.feast) {
      q.feast.stopped = true;
      this.advance(this.maxHp * 0.023);
    }
    this.rig.flash = 0.06;
    g.sfx('clang');
    // The overturned dish can spoil the feast, not cash the opening.
    this.bladeDamage(this.open ? 24 : 34, false);
  }

  // 赐座: a throne, for her to sit down on
  *zuo() {
    const g = this.g,
      p = g.player,
      B = N.zuo;
    this.f = sign(p.x - this.x || 1);
    this.rig.play('w', [
      [0.5, 'side', { x: 0 }, { x: -10, r: 0.04 }],
      [0.6, 'side', { x: -10, r: 0.04 }, { x: -18, r: 0.08 }],
    ]);
    const q = new Seat(this, this.x + this.f * 110, this.y, this.f, B);
    g.haz.push(q);
    this.chair = q;
    yield* this.lead(B.wind, true);
    this.rig.play('h', [
      [0.1, 'thrust', { sx: 1.12, x: 18 }, { x: 6 }],
      [0.6, 'thrust', { x: 6 }, {}],
    ]);
    q.go = 1;
    this.chair = null;
    g.sfx('wood');
    g.sfx('dash', 1);
    yield 0.38;
  }

  // 拂尘
  *fu() {
    const g = this.g,
      B = N.fu;
    this.rig.play('w', [
      [0.3, 'side', { x: 0 }, { x: -10, r: 0.06 }],
      [0.4, 'side', { x: -10, r: 0.06 }, { x: -20, r: 0.1 }],
    ]);
    yield* this.white(B.wind);
    const f = this.f;
    this.rig.play('h', [
      [0.12, 'cut', { sx: 1.16, x: 20 }, { x: 8 }],
      [0.5, 'cut', { x: 8 }, {}],
    ]);
    g.sfx('silk');
    g.sfx('swing', 4);
    this.arc(0, 130, 110, B.reach, { a0: 2.3, a1: -1.2, sq: 0.7 });
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      if (t < 0.13 && !done && this.strike([this.x + f * 130, this.y + 92, 146, 74], B.d, false)) done = 1;
    };
    yield 0.34;
    this.still();
  }

  // 合笼: where it is going to stand shows first
  *long() {
    const g = this.g,
      B = N.long;
    this.clock = this.hard ? N.hard.every : B.every;
    const w = N.wide[Math.min(this.shut++, 2)];
    this.rig.play('w', [[1.6, 'dance', { y: 0 }, { y: 4 }]]);
    g.sfx('bird');
    this.cage.mark(
      clamp(this.mid + (g.player.x - this.mid) * 0.35, this.stage[0] + w + 40, this.stage[1] - w - 40),
      w,
      B.wind,
    );
    // Walk into the marked cage before it comes down. Clamping only
    // on impact used to pop the whole litter across the floor in one frame.
    const center = this.cage.next.x;
    const inside = [center - w, center + w];
    const to = roomFor(this, 430, 215, 165, inside);
    yield* glide(this, to, B.wind - 0.34);
    g.sfx('glint');
    for (const s of [-1, 1]) g.fx.glint(this.cage.next.x + s * w, this.y + 60, RED, 1.5);
    yield 0.34;
    this.rig.play('h', [[0.5, 'crush', { sy: 0.92 }, {}]]);
    this.cage.close(B.d);
    // First ordinary cage: time to see and try the hinge unaided.
    // A missed cycle and every subsequent cage need a seat impact.
    if (!g.challenge && !this.opened && this.shut === 1 && this.shuts) this.cage.spring();
    if (this.cage.raised) {
      this.G.tell = FLIGHT;
      this.G.answer = '斜上穿笼';
      if (!this.shuts && (!g.hintNow || g.hintNow === TELL)) g.hintNow = FLIGHT;
    } else if (!this.shuts && !this.taught && (!g.hintNow || g.hintNow === TELL)) g.hintNow = FIRST;
    yield this.taught ? 0.26 : 0.44;
  }

  // 挑战: do his cages come down tight
  get shuts() {
    return this.g.tries < N.hard.mild;
  }

  // his throne has gone into the bars
  sprung() {
    const g = this.g,
      h = this.cage.raised ? FLIGHT : FIRST;
    // the wide ones reach beyond the picture: the word stands at its edge, on the nearer side
    const [q] = this.cage.sides
      .map((v) => v.gap)
      .sort((a, b) => Math.abs(a.x - g.player.x) - Math.abs(b.x - g.player.x));
    g.popAt(q.x, q.y + 120, '松', { size: 7, color: '#ffe9b8', glow: '0 0 18px #7a4300', life: 800 });
    if ((h === FLIGHT || !this.taught) && (!g.hintNow || g.hintNow === TELL)) g.hintNow = h;
  }

  // one of them has been cut through
  cagecut() {
    const g = this.g;
    this.taught = true;
    this.did = 0;
    if (g.hintNow === FIRST || g.hintNow === FLIGHT || g.hintNow === TELL) g.hintNow = null;
    this.clock = Math.min(this.clock, N.long.soon);
    this.whole = true;
    this.hurtBy(60);
    this.whole = false;
    if (this.over) return;
    g.popAt(this.x, this.y + this.h + 70, '笼开', { size: 7, color: '#ffe9b8', glow: '0 0 18px #7a4300', life: 700 });
    this.wear(1);
  }

  expose() {
    super.expose();
    // the roof is all that is left of it
    this.cage.off();
    this.lid = { y: 760, v: 0 };
    this.g.sfx('break');
  }

  recover() {
    super.recover();
    this.shut = this.did = 0;
    if (!this.g.challenge) {
      // The first cage teaches the cut. The second time the throne
      // must hit the bars before a joint is accessible.
      this.left = 2;
      this.hard = this.g.tries < 2;
    }
    this.G.tell = TELL;
    this.G.answer = N.guard.answer;
    this.clock = N.long.soon;
    if (this.lid) this.g.fx.petals(this.x, this.y + 200, 14, [GILT, DEEP], 420, 0);
    this.lid = null;
  }

  onBreak() {
    super.onBreak();
    if (this.chair) this.chair.gone = 1;
    this.chair = null;
    this.cage.next = null;
  }

  finish() {
    if (this.over) return;
    super.finish();
    this.cage.off(true);
    if ([FLIGHT, FIRST, TELL].includes(this.g.hintNow)) this.g.hintNow = null;
    this.lid = null;
  }

  // the door is open. He climbs down and picks up the feathers, one by one
  *leaves() {
    const g = this.g;
    this.cage.strewn = this.x;
    const y0 = this.seat;
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      this.seat = y0 * (1 - E.io(clamp(t / 0.7)));
    };
    this.to_('kneel', null, 7);
    g.sfx('wood');
    yield 1;
    this.tick = null;
  }

  // he only climbs down when the first word is out: he still thinks they are asleep
  *leave() {
    const g = this.g,
      p = g.player,
      L = this.script.out || [];
    p.ctl = false;
    this.to_('hurt', null, 12);
    g.cam.look = [(this.x + p.x) / 2, 0.6];
    yield 1.2;
    this.f = sign(p.x - this.x || 1);
    p.f = -this.f;
    this.to_('stand', null, 7);
    yield 0.6;
    yield* this.leaves();
    yield* this.talk(L);
    g.cam.look = null;
    p.ctl = true;
    this.st = 'gone';
    g.stage.passed(this);
  }

  update(dt) {
    const x0 = this.x;
    super.update(dt);
    if (this.st === 'fight' && this.clock !== undefined && !this.open) this.clock -= dt;
    if (!this.cage) return;
    if (this.shuts && !this.cage.loose && [TELL, FIRST, FLIGHT].includes(this.g.hintNow)) this.g.hintNow = null;
    const [a, b] = this.cage.room();
    if (this.st !== 'gone') this.x = clamp(this.x, a + 70, b - 70);
    this.steps += Math.abs(this.x - x0) * 0.022 + dt * (Math.abs(this.vx) > 20 ? 0.4 : 0);
    const L = this.lid;
    if (L && !L.on) {
      L.v -= 3600 * dt;
      L.y += L.v * dt;
      if (L.y <= 0) {
        L.y = 0;
        L.on = 1;
        this.g.sfx('gong');
        this.g.sfx('slam');
        this.g.shake(14, 0, -10);
        this.rig.squash(-6);
        this.g.fx.dust(this.x, this.y, 20, 0);
      }
    }
  }

  // two puppets under two poles; the one in front has a mouth organ, the one behind a drum
  back(o) {
    const { x, y, f, t } = this,
      h = this.seat;
    if (h < 6) return void litter(o, x + f * 150, y, f, 0.24);
    for (const [s, k] of [
      [-1, 1],
      [1, 0],
    ])
      puppet(o, x + s * f * 96, y, f, this.steps + k * PI, t, k);
    litter(o, x, y + h - 14, f, 1);
  }

  glow() {}

  overlay(b) {
    super.overlay(b);
    const L = this.lid;
    if (!L || this.over) return;
    lidOf(b, this.x, this.y + L.y + 236, 118);
  }
}

// ---- the cage: bars on both sides, and one can only leave it along the line
class Cage extends Rule {
  constructor(g, level) {
    super(g, level);
    this.t = 0;
    this.w = 0; // half as wide as it is; 0: there is none
    this.k = 0;
    this.sides = [-1, 1].map((s) => ({ s, gap: Object.assign(gapOf(this, 0, 0, 0, 128), { side: s }) }));
    this.feathers = Array.from({ length: 46 }, (_, i) => [
      (hash(i) - 0.5) * 900,
      hash(i * 3) * 10,
      hash(i * 7) * 6,
      i & 1,
    ]);
  }

  of(boss) {
    this.boss = boss;
    this.threadedLayer = null;
    this.y = boss.y;
    this.stage = boss.stage.slice();
    this.x = boss.mid;
    this.w = 0;
    this.next = this.strewn = this.collision = null;
    this.rushed = false;
    this.left = 0;
    this.sprung = false;
  }

  // is there a gold line in the bars now. left: how much longer, where they do not always stand open (挑战)
  get loose() {
    return !!this.w && !this.from && (!this.boss?.shuts || this.left > 0);
  }

  // the throne has gone into them
  spring() {
    if (!this.w || !this.boss?.shuts || this.left > 0) return;
    const g = this.g;
    this.left = this.span = this.g.challenge ? N.hard.show : N.hard.show + 0.45;
    this.sprung = true;
    if (this.rushed) {
      this.boss.advance(this.boss.maxHp * 0.024);
      this.left += 0.72;
      this.span = this.left;
      this.rushed = false;
    }
    this.shook = 1;
    g.sfx('perfect');
    for (const q of this.sides) g.fx.spark(q.gap.x, q.gap.y, q.s > 0 ? PI : 0, 12, GILT, 620, 1.1);
    this.boss.sprung();
  }

  // between which two bars
  room() {
    return this.w ? [this.x - this.w, this.x + this.w] : this.stage || [-1e9, 1e9];
  }

  mark(x, w, T) {
    this.next = { x, w, t: 0, T };
  }

  close(d) {
    const g = this.g,
      p = g.player,
      q = this.next;
    if (!q) return;
    this.next = null;
    for (const s of [-1, 1])
      if (Math.abs(p.x - (q.x + s * q.w)) < 46 && p.y < this.y + 420) {
        p.hurt(d, -s, this.boss, true);
        break;
      }
    if (this.w) {
      this.from = { x: this.x, w: this.w, k: 0 };
    } else {
      this.k = 0;
      this.from = null;
    }
    this.inside = Math.abs(p.x - (this.w ? this.x : q.x)) < (this.w || 1e9);
    this.x = q.x;
    this.w = q.w;
    this.left = 0;
    this.sprung = false;
    // The last two hinges sit higher. Both slant up and out so she can
    // leave by either hand. If already outside, the nearer one leads in.
    this.raised = this.boss?.left === 1;
    for (const side of this.sides) {
      const fromOutside = !this.inside && Math.sign(p.x - this.x) === side.s;
      const a = this.raised ? 0.72 * side.s * (fromOutside ? -1 : 1) : 0;
      side.gap = { ...side.gap, a };
    }
    if (!this.from && this.inside) p.x = clamp(p.x, q.x - q.w + 40, q.x + q.w - 40);
    g.sfx('clang');
    g.sfx('slam');
    g.shake(10, 0, -8);
    for (const s of [-1, 1]) g.fx.dust(q.x + s * q.w, this.y, 9, 0);
  }

  // where the bars are at this moment: a new cage pushes the old one in front of it
  bar(s) {
    const F = this.from,
      u = F ? E.io(F.k) : 1;
    return F ? lerp(F.x + s * F.w, this.x + s * this.w, u) : this.x + s * this.w;
  }

  off(all) {
    if (this.w) this.scatter();
    this.w = 0;
    this.from = null;
    if (all) this.next = null;
  }

  scatter() {
    const g = this.g;
    for (const s of [-1, 1])
      for (let i = 0; i < 12; i++)
        g.fx.add({
          x: this.bar(s) + rnd(-12, 12),
          y: this.y + 20 + i * 34,
          vx: s * rnd(60, 420),
          vy: rnd(-40, 360),
          g: 1500,
          drag: 0.5,
          vr: rnd(-8, 8),
          life: rnd(0.8, 1.4),
          size: rnd(14, 30),
          c: GILT,
          m: M.PETAL,
          e: 0.3,
        });
  }

  gaps(list) {
    if (this.loose && this.boss && !this.boss.over) for (const q of this.sides) list.push(q.gap);
  }

  onThread(p, gap) {
    if (!this.loose || !this.sides.some((q) => q.gap === gap)) return;
    // One hinge on either side of the cage. Repeated passages still
    // leave a seam but cannot pay again until the cage is actually cut.
    if (this.threadedLayer !== this.boss.left) {
      this.threadedLayer = this.boss.left;
      this.boss.advance(this.boss.maxHp * (this.raised ? 0.027 : 0.018));
      this.shook = 1;
    }
    this.g.sfx('perfect');
  }

  onBonk() {
    this.shook = 1;
  }

  block(ox, x, y, w) {
    if (!this.w || y > this.y + 430) return null;
    const r = 9 + w;
    for (const s of [-1, 1]) {
      const X = this.bar(s);
      if (ox <= X - r + 1 && x > X - r && ox < X) return { x: X - r, by: this };
      if (ox >= X + r - 1 && x < X + r && ox > X) return { x: X + r, by: this };
    }
    return null;
  }

  sheath(S) {
    return this.loose && S.some((s) => this.sides.some((q) => q.gap === s.gap)) ? true : null;
  }

  click(seq, mine) {
    if (!mine || !this.w) return;
    const g = this.g;
    g.sfx('break');
    g.sfx('beng');
    g.shake(9);
    this.threadedLayer = null;
    this.off();
    if (this.boss) this.boss.cagecut();
  }

  step(dt) {
    this.t += dt;
    this.shook = damp(this.shook || 0, 0, 6, dt);
    if (this.collision && (this.collision.t += dt) > 0.62) this.collision = null;
    this.k = damp(this.k, this.w ? 1 : 0, 7, dt);
    // held open while a seam of hers lies in one of them
    if (this.left > 0 && !this.sheath(this.g.player.seams)) {
      this.left = Math.max(0, this.left - dt);
      if (!this.left && [TELL, FIRST, FLIGHT].includes(this.g.hintNow)) this.g.hintNow = null;
    }
    if (this.next) this.next.t += dt;
    const p = this.g.player,
      F = this.from;
    if (F) {
      F.k = Math.min(1, F.k + dt / 0.5);
      if (F.k >= 1) this.from = null;
    }
    if (this.w && this.inside && !p.path && F) p.x = clamp(p.x, this.bar(-1) + 34, this.bar(1) - 34);
    for (const q of this.sides) {
      q.gap.x = this.bar(q.s);
      q.gap.y = this.y + (this.raised ? 160 : 92);
    }
  }

  draw(b, x, hw) {
    if (this.strewn != null)
      for (const [u, v, a, i] of this.feathers)
        b.quad(this.strewn + u, this.y + 4 + v, 34, 9, a * 0.12, PLUME[i], M.PETAL, 0.12);
    if (!this.w && this.k < 0.03) return;
    if (!this.w) return;
    const top = 430,
      l = this.bar(-1),
      r = this.bar(1);
    // the far bars and the hoops: a drawn cage, it lets everything be seen
    for (let i = 1; i < 12; i++) {
      const X = lerp(l, r, i / 12),
        u = Math.abs(i / 6 - 1);
      b.tube(
        [
          [X, this.y],
          [X, this.y + top + (1 - u * u) * 60],
        ],
        [1.6, 1.2],
        [DEEP[0], DEEP[1], DEEP[2], 0.42],
        M.BODY,
        0.04,
        0,
      );
    }
    for (const h of [0.5, 1])
      b.tube(
        Array.from({ length: 13 }, (_, i) => {
          const u = i / 6 - 1;
          return [lerp(l, r, i / 12), this.y + top * h + (h === 1 ? (1 - u * u) * 60 : (1 - u * u) * 14)];
        }),
        Array(13).fill(h === 1 ? 4 : 2),
        [GILT[0], GILT[1], GILT[2], h === 1 ? 0.8 : 0.45],
        M.BODY,
        0.1,
        0,
      );
  }

  overlay(b, x, hw) {
    const { t } = this,
      p = this.g.player,
      q = this.next,
      ink = this.g.env ? this.g.env.ink : 0;
    if (q) {
      const k = clamp(q.t / q.T);
      for (const s of [-1, 1]) {
        const X = q.x + s * q.w;
        split(b, X, this.y, 96, k);
        inkPath(b, X, this.y + 60 + 380 * k, X, this.y, k, true);
      }
    }
    if (this.collision) {
      const { x, y, t, dir, turned } = this.collision;
      rupture(b, x, y, turned ? 251 : 177, t / 0.55, dir, turned ? 'jade' : 'silk');
      mark(b, 'sparks', x, y, -dir * 222, 143, dir * 0.11, clamp(1 - t / 0.43), 0.42);
    }
    if (!this.w) return;
    for (const s of this.sides) {
      const X = this.bar(s.s),
        sh = Math.sin(t * 60) * 3 * this.shook,
        near = clamp(1 - Math.abs(p.x - X) / 460),
        held = p.seams.some((u) => u.gap === s.gap);
      cutout(b, 'sky', 'court.rail', X + sh, this.y + 214, 49, 436);
      if (!this.from && (this.loose || held)) {
        const pulse = clamp(1 - (this.span - this.left) * 2.5);
        mark(b, 'ore', X, s.gap.y, 191, 35, s.gap.a, 0.6 + 0.4 * pulse, 0.35);
        joint(b, s.gap, near, this.left ? 0.48 + 0.41 * clamp(this.left / 0.7) : 0.7, held, t, ink);
      }
    }
  }
}

// a chair pushed across the floor at her. Go through it, against the way it comes
class Seat {
  constructor(from, x, y, dir, B) {
    Object.assign(this, { from, x, y, dir, w: B.w, h: B.h, v: B.v, dmg: B.d, t: 0, go: 0, reflectable: false });
  }

  step(dt, g) {
    this.t += dt;
    if (this.gone) return false;
    if (!this.go) {
      this.x = this.from.x + this.dir * 110;
      return true;
    }
    const p = g.player,
      [a, b] = g.bounds();
    this.x += this.dir * this.v * dt;
    if (chance(dt * 40)) g.fx.dust(this.x - this.dir * 40, this.y, 1, -this.dir);
    if (!this.spent && Math.abs(p.x - this.x) < this.w && p.y < this.y + this.h) {
      const q = p.hurt(this.dmg, this.dir, this.from, true, false, 'zuo');
      if (q === 'hit' || q === 'pass') this.spent = 1;
      if (q === 'pass' && p.dashing && p.d?.[0] * this.dir < -0.25) {
        this.turned = true;
        g.sfx('snip');
      }
    }
    const c = this.from.cage,
      wall = c && c.w ? c.bar(this.dir) : this.dir > 0 ? b : a;
    if ((this.x - wall) * this.dir > -30) {
      g.sfx('break');
      g.shake(6);
      g.fx.petals(this.x, this.y + 60, 14, [GILT, LACQ], 460, 0);
      if (c && c.w) {
        c.collision = { x: wall, y: this.y + 89, t: 0, dir: this.dir, turned: this.turned };
        if (c.left <= 0) {
          c.rushed = !!this.turned;
          c.spring();
        }
      }
      return false;
    }
    return this.t < 5;
  }

  draw(b) {
    const { x, y, dir: f } = this,
      k = clamp(this.t / 0.3),
      r = this.go ? Math.sin(this.t * 30) * 0.05 : 0;
    cutout(b, 'sky', 'court.seat', x, y + 76 * k, 102 * k * f, 154 * k, { angle: r });
    if (!this.go) {
      b.glow(x, y + 80, 90, RED, 0.35 + 0.2 * Math.sin(this.t * 14));
      const c = this.from.cage;
      if (c?.w && !c.loose) {
        const target = c.bar(f);
        inkPath(b, x, y + 34, target, y + 34, clamp(this.t / N.zuo.wind), true);
        mark(b, 'danger', target, y + 78, 91, 36, PI * 0.5, k, 0.16);
      }
    } else mark(b, this.turned ? 'ore' : 'scarlet', x, y + 34, f * 202, 46, 0.03 * f, 0.85, 0.24, null, 0.91, 0.5);
  }
}

// a dish with a whole ox on it
function dish(b, q) {
  const angle = Math.sin(q.t * 6) * 0.16;
  b.glow(q.x, q.y, 68, q.back ? [0.32, 0.94, 1, 1] : [1, 0.78, 0.34, 1], 0.44);
  cutout(b, 'sky', 'dish.ox', q.x, q.y + 10, q.vx > 0 ? -94 : 94, 61, {
    angle,
    tint: q.back ? [0.6, 1.45, 1.68, 1] : [1, 1, 1, 1],
    e: q.back ? 0.64 : 0.09,
  });
}

function puppet(b, x, y, f, st, t, drum) {
  const lift = Math.max(0, Math.sin(st)) * 5;
  cutout(b, 'sky', drum ? 'court.drum' : 'court.pipe', x, y + 49 + lift, 46 * f, 100, {
    angle: f * (Math.sin(st) * 0.055 + Math.sin(t * 5) * 0.012),
  });
}
function litter(b, x, y, f, tall) {
  cutout(b, 'sky', 'court.litter', x, y + 2 * tall, 315 * f, 66 * tall);
}
function lidOf(b, x, y, r) {
  for (let i = -3; i <= 3; i++) cutout(b, 'sky', 'court.rail', x + (i * r) / 3, y - 151, 20, 159, { alpha: 0.79 });
  cutout(b, 'sky', 'court.dome', x, y - 12, 2 * r + 24, 174);
}
