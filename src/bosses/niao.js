// 鲁侯: a sea bird came down outside his city, and he had it brought into the temple, had music played for it and an ox and a sheep killed. On the third day it was dead. He has not understood, and is still keeping birds.
// What he asks: do not back away to the edge. Every eight seconds the cage grows narrower. In its bars there is a gold line on either side: go along it (K) and sheathe, and that cage falls apart.
// Three of them, and the roof comes down on his own head.
import { chance, clamp, damp, E, hash, hex, lerp, PI, rnd, sign, TAU } from '../util.js';
import { M } from '../batch.js';
import { gapOf, joint } from '../gap.js';
import { Sent } from '../hazards.js';
import { Rule } from '../rules/rule.js';
import { Mid } from './mid.js';

const N = {
  name: '鲁侯',
  sub: '海鸟止于鲁郊',
  hp: 2000,
  need: 1e9,
  w: 46,
  h: 230,
  cast: 'ding',
  as: 'cook',
  fig: { scale: 0.76 },
  tint: [1.24, 1.02, 0.5, 1],
  guard: { n: 3, through: 0.4, hand: 0.5, open: 3, worth: 1.7 },
  rest: 0.6,
  seat: 78, // how high they carry him
  yan: { wind: 0.7, d: 11, v: 640, up: 330, g: 900 },
  zuo: { wind: 1.0, d: 16, v: 980, w: 52, h: 128 },
  fu: { wind: 0.65, d: 13, reach: 250 },
  long: { wind: 1.5, d: 15, every: 8, soon: 2.6 }, // every: from one cage to the next; soon: when the last one has been cut
  wide: [660, 430, 262], // half as wide as the three of them are: the last leaves 520
};
const TELL = { k: [['K'], '顺着栏杆上的金缝', ['L'], '归鞘'], big: '笼子在收' },
  GILT = hex(0xe8b84c),
  DEEP = hex(0x8a5a1c),
  SHADE = hex(0x4c2f12),
  RED = [1, 0.13, 0.05, 1],
  LACQ = hex(0x8c2018),
  SKIN = hex(0xd9b48c),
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
  }

  *wakes() {
    this.lit = 1;
    this.g.sfx('bird');
    this.g.sfx('qin', 2);
    this.to_('stand', null, 8);
    yield 0.6;
  }

  // ---- what comes next
  *think(w) {
    const g = this.g,
      p = g.player;
    this.pace(250, 380, 190);
    for (let t = 0; t < w; t += 0.03) yield 0.03;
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
    if (this.clock <= 0) return 'long';
    if (d < 230 && this.last !== 'fu') return 'fu';
    return ['yan', 'zuo', 'yan', 'zuo'][this.n++ % 4];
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
    for (let i = 0; i < 3; i++) {
      this.f = sign(p.x - this.x || 1);
      const x = this.x + this.f * 60,
        y = this.y + 190,
        T = clamp(Math.abs(p.x - x) / B.v, 0.45, 1.1),
        vy = (p.cy - y + 0.5 * B.g * T * T) / T;
      g.sfx('swing', i);
      g.haz.push(new Sent(this, x, y, (p.x + p.vx * 0.2 - x) / T, vy, B.d, { life: 2.6, r: 50, g: B.g, paint: dish }));
      yield 0.26;
    }
    yield 0.4;
  }

  gotBack() {
    const g = this.g;
    if (this.over) return;
    this.rig.flash = 0.06;
    g.sfx('clang');
    this.whole = true;
    this.hurtBy(this.open ? 24 : 34);
    this.whole = false;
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
    yield 0.7;
  }

  // 拂尘
  *fu() {
    const g = this.g,
      B = N.fu;
    this.rig.play('w', [
      [0.3, 'side', { x: 0 }, { x: -10, r: 0.06 }],
      [0.4, 'side', { x: -10, r: 0.06 }, { x: -20, r: 0.1 }],
    ]);
    yield* this.lead(B.wind, false);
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
    yield 0.5;
    this.still();
  }

  // 合笼: where it is going to stand shows first
  *long() {
    const g = this.g,
      B = N.long;
    this.clock = B.every;
    const w = N.wide[Math.min(this.shut++, 2)];
    this.rig.play('w', [[1.6, 'dance', { y: 0 }, { y: 4 }]]);
    g.sfx('bird');
    this.cage.mark(
      clamp(this.mid + (g.player.x - this.mid) * 0.35, this.stage[0] + w + 40, this.stage[1] - w - 40),
      w,
      B.wind,
    );
    yield Math.max(0.02, B.wind - 0.34);
    g.sfx('glint');
    for (const s of [-1, 1]) g.fx.glint(this.cage.next.x + s * w, this.y + 60, RED, 1.5);
    yield 0.34;
    this.rig.play('h', [[0.5, 'crush', { sy: 0.92 }, {}]]);
    this.cage.close(B.d);
    yield 0.5;
  }

  // one of them has been cut through
  cagecut() {
    const g = this.g;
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
    this.shut = 0;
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
    // feathers stuck all along his collar
    for (let i = 0; i < 9; i++) {
      const a = PI * (0.1 + (0.8 * i) / 8);
      o.quad(
        x + Math.cos(a) * 46,
        y + h + 96 + Math.sin(a) * 58,
        12,
        40,
        a - PI / 2 + Math.sin(t * 2 + i) * 0.05,
        PLUME[i & 1],
        M.PETAL,
        0.1,
      );
    }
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
    this.y = boss.y;
    this.stage = boss.stage.slice();
    this.x = boss.mid;
    this.w = 0;
    this.next = this.strewn = null;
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
    if (this.w && !this.from && this.boss && !this.boss.over) for (const q of this.sides) list.push(q.gap);
  }

  onThread() {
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
    return this.w && S.some((s) => s.gap && s.gap.src === this) ? true : null;
  }

  click(seq, mine) {
    if (!mine || !this.w) return;
    const g = this.g;
    g.sfx('break');
    g.sfx('beng');
    g.shake(9);
    this.off();
    if (this.boss) this.boss.cagecut();
  }

  step(dt) {
    this.t += dt;
    this.shook = damp(this.shook || 0, 0, 6, dt);
    this.k = damp(this.k, this.w ? 1 : 0, 7, dt);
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
      q.gap.y = this.y + 92;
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
        b.quad(X, this.y + 4, 96, 22, 0, RED, M.RING, 0.8 + k, 0.3);
        b.seam(X, this.y, X, this.y + 60 + 380 * k, 3 + 5 * k, [1, 0.13, 0.05, 0.25 + 0.6 * k], M.SEAM, 0.4 + 0.5 * k);
      }
    }
    if (!this.w) return;
    for (const s of this.sides) {
      const X = this.bar(s.s),
        sh = Math.sin(t * 60) * 3 * this.shook,
        near = clamp(1 - Math.abs(p.x - X) / 460),
        held = p.seams.some((u) => u.gap === s.gap);
      for (let i = -1; i <= 1; i++) {
        const c = i ? DEEP : GILT;
        b.tube(
          [
            [X + i * 9 + sh, this.y - 6],
            [X + i * 9 + sh, this.y + 220],
            [X + i * 7 + sh, this.y + 432],
          ],
          [i ? 3.4 : 5, i ? 3 : 4.4, i ? 2.4 : 3.6],
          c,
          M.BODY,
          0.08,
          0,
        );
      }
      for (const v of [6, 214, 430]) b.quad(X + sh, this.y + v, 40, 9, 0, GILT, M.BODY, 0.12);
      if (!this.from) joint(b, s.gap, near, 0.35, held, t, ink);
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
      const q = p.hurt(this.dmg, this.dir, this.from, true);
      if (q === 'hit' || q === 'pass') this.spent = 1;
    }
    const c = this.from.cage,
      wall = c && c.w ? c.bar(this.dir) : this.dir > 0 ? b : a;
    if ((this.x - wall) * this.dir > -30) {
      g.sfx('break');
      g.shake(6);
      g.fx.petals(this.x, this.y + 60, 14, [GILT, LACQ], 460, 0);
      return false;
    }
    return this.t < 5;
  }

  draw(b) {
    const { x, y, dir: f } = this,
      k = clamp(this.t / 0.3),
      r = this.go ? Math.sin(this.t * 30) * 0.05 : 0,
      at = (u, v) => [x + (u * f + v * r) * k, y + (v + u * r) * k];
    b.shape([at(-44, 0), at(-34, 0), at(-30, 58), at(-42, 58)], SHADE, M.BODY, 0.03, 3);
    b.shape([at(32, 0), at(42, 0), at(42, 58), at(30, 58)], SHADE, M.BODY, 0.03, 3);
    b.shape([at(-48, 50), at(48, 50), at(48, 66), at(-48, 66)], GILT, M.BODY, 0.1, 4);
    // its back is the side away from her
    b.shape([at(-50, 62), at(-32, 62), at(-36, 150), at(-46, 164), at(-58, 150)], LACQ, M.BODY, 0.06, 5);
    b.tube([at(-34, 96), at(20, 92), at(40, 92)], [3, 4, 5], GILT, M.BODY, 0.1);
    b.tube([at(38, 66), at(38, 92)], [3, 3], GILT, M.BODY, 0.1);
    if (!this.go) b.glow(x, y + 80, 90, RED, 0.35 + 0.2 * Math.sin(this.t * 14));
  }
}

// a dish with a whole ox on it
function dish(b, q) {
  const a = Math.sin(q.t * 6) * 0.2,
    c = Math.cos(a),
    s = Math.sin(a),
    at = (u, v) => [q.x + u * c - v * s, q.y + u * s + v * c],
    G = q.back ? [0.5, 0.95, 1, 1] : GILT,
    HIDE = hex(0x8a4a2a);
  b.glow(q.x, q.y, 70, q.back ? [0.4, 0.95, 1, 1] : [1, 0.86, 0.5, 1], 0.5);
  b.shape([at(-26, 8), at(22, 8), at(26, 20), at(18, 32), at(-20, 32), at(-28, 22)], HIDE, M.BODY, 0.06, 7);
  b.shape([at(20, 18), at(38, 16), at(40, 26), at(24, 32)], HIDE, M.BODY, 0.06, 4);
  b.tube([at(28, 32), at(34, 42), at(42, 40)], [2.4, 2, 0.8], [0.95, 0.9, 0.8, 1], M.BODY, 0.1);
  b.shape([at(-46, 8), at(46, 8), at(30, -6), at(-30, -6)], G, M.BODY, 0.24, 5);
  b.quad(q.x, q.y + 8, 96, 14, a, [1, 0.92, 0.66, 0.9], M.RING, 0.7, 0.3);
}

function puppet(b, x, y, f, st, t, drum) {
  const s = Math.sin(st) * 13,
    at = (u, v) => [x + u * f, y + v];
  for (const e of [-1, 1])
    b.tube([at(e * 6, 48), at(e * 6 + s * e * 0.5, 26), at(e * 5 + s * e, 0)], [6, 5, 4.6], LACQ, M.BODY, 0.04);
  b.shape([at(-17, 44), at(17, 44), at(14, 92), at(-14, 92)], drum ? hex(0x2e5a5c) : hex(0x7a4a22), M.BODY, 0.05, 5);
  b.disc(...at(1, 106), 14, SKIN, M.BODY, 0.08, 16);
  b.shape([at(-15, 110), at(15, 110), at(9, 126), at(-8, 128)], SHADE, M.BODY, 0.03, 4);
  b.disc(...at(7, 107), 1.8, [0.05, 0.02, 0.02, 1], M.GLOW, 0, 8);
  // one hand is on the pole
  b.tube([at(-10, 86), at(-22, 96), at(-14, 78)], [4, 4, 3], LACQ, M.BODY, 0.04);
  if (drum) {
    b.disc(...at(24, 66), 17, SHADE, M.BODY, 0.04, 18);
    b.disc(...at(26, 66), 13, [0.93, 0.84, 0.66, 1], M.BODY, 0.1, 18);
    b.tube([at(8, 84), at(24, 92), at(30, 70 + Math.abs(Math.sin(t * 5)) * 20)], [3.4, 3, 2.6], SKIN, M.BODY, 0.06);
  } else {
    for (let i = 0; i < 6; i++)
      b.tube(
        [at(18 + i * 3.4, 88), at(17 + i * 3.8, 116 + Math.sin((i / 5) * PI) * 16)],
        [1.7, 1.5],
        hex(0xc9a463),
        M.BODY,
        0.1,
      );
    b.quad(...at(27, 88), 24, 12, 0, SHADE, M.BODY, 0.04);
  }
}

function litter(b, x, y, f, tall) {
  const at = (u, v) => [x + u * f, y + v * tall];
  for (const v of [0, 9]) b.tube([at(-150, v + 2), at(0, v), at(150, v + 2)], [3.4, 4.4, 3.4], SHADE, M.BODY, 0.04, 0);
  b.shape([at(-62, 4), at(62, 4), at(56, 22), at(-56, 22)], LACQ, M.BODY, 0.06, 5);
  b.shape([at(-58, 20), at(-40, 20), at(-44, 128), at(-66, 134)], LACQ, M.BODY, 0.06, 6);
  b.tube([at(-66, 134), at(-52, 146), at(-38, 126)], [4, 5, 3], GILT, M.BODY, 0.14);
  b.tube([at(-46, 60), at(16, 56), at(40, 56)], [4, 4, 5], GILT, M.BODY, 0.1);
}

// the roof of a cage, with its ring on top
function lidOf(b, x, y, r) {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    b.tube(
      [
        [x + u * r, y - 230],
        [x + u * r, y - 40],
        [x + u * r * 0.6, y + 16],
        [x, y + 34],
      ],
      [2, 2.6, 2.6, 3],
      [GILT[0], GILT[1], GILT[2], 0.86],
      M.BODY,
      0.14,
    );
  }
  for (const v of [-230, -40]) b.quad(x, y + v, r * 2 + 10, 10, 0, GILT, M.BODY, 0.14);
  b.quad(x, y + 48, 30, 30, 0, GILT, M.RING, 0.7, 0.3);
}
