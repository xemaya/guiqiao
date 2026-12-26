// 司鼓夜叉 · 雷公: a drummer who keeps his own time. A ring runs from his drum along the ground, never faster, never slower;
// whoever cuts at the first light cuts too early. Sent home (J, when it is there), a ring goes through one skin of the drum. It has two.
// His time can be seen: eight studs round the drum, one lit every beat, and when the eighth is lit he strikes.
// It is his own and not the music's: the world slows down when she sheathes, and he slows down with it.
import { clamp, damp, lerp, sign, PI, TAU, E } from '../util.js';
import { M } from '../batch.js';
import { Ring } from '../hazards.js';
import { WATER } from '../level.js';
import { Mid } from './mid.js';
import { blot } from './blot.js';
import { floorMark } from './ge.js';

const BEAT = 0.6,
  ROUND = 8; // beats from one great stroke to the next
const N = {
  name: '雷公',
  sub: '司鼓夜叉',
  hp: 1800,
  need: 24,
  w: 46,
  h: 238,
  cast: 'foes',
  as: 'brute',
  fig: { scale: 1.12 },
  tint: [0.72, 0.8, 1.12, 1],
  // the stroke: two beats of lifting, then the ring; many: and a beat later another, and another
  ring: { wind: 2, v: 620, d: 13, many: [3, 4] },
  half: 0.5, // below this one ring more
  lun: { wind: 0.7, d: 15, near: 300 },
  zhen: { wind: 0.9, up: 0.3, d: 18, r: 150, high: 190 },
  guard: {
    school: '鼓皮',
    answer: '弹回音环',
    bank: 0.18,
    opening: 0.17,
    n: 2,
    through: 0.28,
    hand: 0.4,
    open: 3,
    worth: 1.7,
    tell: { k: [['音环到身前', ''], ['J'], '打回去，鼓就破一层'], big: '等它走到，再出刀' },
  },
};

const round = (x, y, r, n) =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);

export class Lei extends Mid {
  static is = {
    name: N.name,
    ages: ['开场', '过半血'],
    turn: [N.half],
    moves: { dan: ['单槌', '弹'], san: ['三通鼓', '弹'], lun: ['抡槌', '白'], zhen: ['震地', '地'] },
  };

  constructor(g, o) {
    super(g, o, N);
    this.beat = 3; // beats since the last great stroke, with the part of the one that is running. The first round is a short one
    this.studs = 0;
    this.pulse = 0;
    this.skin = N.guard.n;
  }

  *wakes() {
    const g = this.g;
    this.lit = 1;
    g.sfx('alert');
    this.to_('walk0', null, 8);
    yield 0.3;
    // he counts it out once, so that it has been seen
    for (let i = 1; i <= ROUND; i++) {
      this.studs = i;
      this.tap();
      yield 0.15;
    }
    this.to_('over', null, 14);
    yield 0.3;
    this.rig.play('h', [[0.7, 'crush', { sy: 0.8, sx: 1.12 }, {}]]);
    g.sfx('gong');
    g.shake(10);
    this.studs = 0;
    yield 0.6;
    this.to_('walk0', null, 8);
  }

  *leaves() {
    this.lit = 0;
    this.studs = 0;
    this.to_('sleep', { r: 0.02 }, 3);
    this.g.sfx('wood');
    yield 0.8;
  }

  // one beat: everything in the pavilion that can show it shows it
  tap() {
    const g = this.g;
    this.pulse = 1;
    g.sfx('wood');
    g.fx.ring(this.x, WATER + 6, 260, [0.8, 0.92, 1, 1], 0.9, 0.55, 0.16);
  }

  get fast() {
    return this.hp < this.maxHp * N.half;
  }

  // until the stroke has to be lifted he has time for a blow or two
  *think(w) {
    const g = this.g,
      p = g.player,
      lift = ROUND - N.ring.wind;
    // Start the reading time after the dialogue and only on the first round.
    if (!this.taught && !g.tries) {
      this.taught = true;
      g.hintNow = N.guard.tell;
      g.after(9, () => g.hintNow === N.guard.tell && (g.hintNow = null));
    }
    this.pace(430, 620, 210);
    yield w;
    let m = null;
    while (this.beat < lift || (this.force && this[this.force])) {
      m = this.force || this.blow((lift - this.beat) * BEAT);
      if (m === 'dan' || m === 'san') break;
      this.force = null;
      if (m) {
        this.still();
        this.f = sign(p.x - this.x || 1);
        this.move = this.last = m;
        yield* this[m]();
        this.move = null;
        this.pace(430, 620, 210);
        if (this.force) {
          // in the sandbox (tools/try) he is told to do nothing else: a breath in between, and the count does not run on
          this.beat = 1;
          yield 0.6;
        }
      }
      yield 0.03;
    }
    this.still();
    this.beat = lift; // two whole beats of warning, whatever came before
    this.odd = !this.odd;
    m = this.force || (this.odd ? 'dan' : 'san');
    this.force = null;
    this.move = this.last = m;
    yield* this[m]();
    this.move = null;
    this.next(0.2);
  }

  // which of them fits into so many seconds
  blow(left) {
    const p = this.g.player,
      d = Math.abs(p.x - this.x);
    if (left > 1.25 && d < N.lun.near && p.y < 160) return 'lun';
    if (left > 1.8 && (this.last !== 'zhen' || d > 560)) return 'zhen';
    return null;
  }

  // 单槌, 三通鼓
  *dan() {
    yield* this.drum(1);
  }

  *san() {
    yield* this.drum(N.ring.many[this.fast ? 1 : 0]);
  }

  // he lifts it for two beats and strikes on the eighth; the others follow one beat apart
  *drum(n) {
    const g = this.g;
    this.f = sign(g.player.x - this.x || 1);
    this.rig.play('w', [
      [0.6, 'over', { y: 0 }, { x: -8, r: 0.05 }],
      [0.6, 'over', { x: -8, r: 0.05 }, { x: -18, r: 0.12, sy: 1.05 }],
    ]);
    for (let i = 0; i < n; i++) {
      if (i)
        this.rig.play('w', [
          [0.26, 'crush', { x: 8 }, {}],
          [0.4, 'over', { x: -4 }, { x: -14, r: 0.1 }],
        ]);
      while (this.beat < (i || ROUND)) yield 0.008;
      if (!i) this.beat -= ROUND; // the count begins again on the great stroke
      this.hitDrum();
    }
    yield 0.35;
    this.move = null;
  }

  hitDrum() {
    const g = this.g;
    this.rig.play('h', [
      [0.09, 'crush', { sy: 0.78, sx: 1.16, x: 16 }, { x: 10 }],
      [0.9, 'crush', { x: 10 }, { x: 6 }],
    ]);
    this.shook = 1;
    g.shake(9, 0, -8);
    g.sfx('gong');
    g.sfx('slam');
    g.fx.ring(this.x, this.y + 8, 240, [1, 0.94, 0.8, 1], 1.8, 0.4, 0.25);
    for (const s of [1, -1]) g.haz.push(new Ring(this, this.x + s * 30, this.y, s, N.ring.v, N.ring.d));
  }

  // 抡槌: only at whoever stands in the calm eye
  *lun() {
    const g = this.g;
    this.rig.play('w', [
      [0.35, 'side', { x: 0 }, { x: -14, r: 0.04 }],
      [0.6, 'side', { x: -14, r: 0.04 }, { x: -26, r: 0.08 }],
    ]);
    yield* this.white(N.lun.wind);
    const f = this.f;
    this.rig.play('h', [
      [0.1, 'sweep', { sx: 1.2, x: 26 }, { x: 10 }],
      [0.6, 'sweep', { x: 10 }, { x: 6 }],
    ]);
    this.vx = f * 460;
    g.sfx('swing', 4);
    g.shake(6);
    this.arc(0, 130, 140, 330, { a0: 2.9, a1: -0.8, sq: 0.32, life: 0.28 });
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      this.vx = damp(this.vx, 0, 8, dt);
      if (t < 0.13 && !done && this.strike([this.x + f * 140, this.y + 100, 180, 50], N.lun.d, false)) done = 1;
    };
    yield 0.45;
    this.still();
  }

  // 震地: up, and down on the place the ground has shown since he left it
  *zhen() {
    const g = this.g,
      p = g.player,
      Z = N.zhen;
    this.rig.play('w', [[0.4, 'hurt', { sy: 1 }, { sy: 0.86, sx: 1.06 }]]);
    yield Z.up;
    const x0 = this.x,
      y0 = this.y,
      x = clamp(p.x + p.vx * 0.12, this.stage[0] + 90, this.stage[1] - 90),
      T = Z.wind - Z.up;
    this.mark = { x, y: y0, r: Z.r, t: 0, T };
    this.fly = 1;
    this.f = sign(x - x0 || this.f);
    g.sfx('jump');
    this.rig.play('l', [
      [T * 0.7, 'over', { sy: 1.12, sx: 0.94 }, { r: 0.1 }],
      [0.4, 'over', { r: 0.1 }, { r: -0.25 }],
    ]);
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      this.mark.t += dt;
      const u = clamp(t / T);
      this.x = lerp(x0, x, E.io(u));
      this.y = y0 + Z.high * 4 * u * (1 - u);
    };
    yield T - 0.34;
    g.sfx('glint');
    blot(g, x, y0 + 60);
    g.fx.glint(x, y0 + 60, [1, 0.12, 0.05, 1], 1.6);
    yield 0.34;
    this.tick = null;
    this.fly = 0;
    this.mark = null;
    this.x = x;
    this.y = y0;
    this.vy = 0;
    this.rig.play('h', [
      [0.1, 'crush', { sy: 0.7, sx: 1.2 }, {}],
      [0.9, 'crush', {}, {}],
    ]);
    g.shake(20, 0, -16);
    g.sfx('slam');
    g.fx.ring(x, y0 + 8, 320, [1, 0.55, 0.3, 1], 2, 0.45, 0.25);
    g.fx.dust(x, y0, 20, 0);
    this.strike([x, y0 + 50, Z.r - 20, 80], Z.d, true);
    yield 0.75;
  }

  // one of his own rings, come home
  gotBack() {
    const g = this.g;
    if (this.over) return;
    this.rig.flash = 0.08;
    g.shake(10);
    g.sfx('hitBig');
    g.fx.ring(this.x, this.y + 170, 230, [0.5, 0.95, 1, 1], 2, 0.4);
    if (this.open) {
      this.hurtBy(20);
      return;
    }
    this.whole = true;
    this.hurtBy(30);
    this.whole = false;
    if (this.over) return;
    g.sfx('break');
    g.popAt(this.x, this.y + 320, '鼓破', { size: 8, color: '#e6f4ff', glow: '0 0 18px #205080', life: 700 });
    this.wear(1);
  }

  onBreak() {
    super.onBreak();
    this.studs = 0;
    for (const h of this.g.haz) if (h.from === this && !h.back) h.gone = 1;
    this.g.haz = this.g.haz.filter((h) => !h.gone);
  }

  up() {
    super.up();
    this.beat = 2;
  }

  // however long he kneels, he gets up once more to be heard with four rings
  hurtBy(d) {
    const was = this.fast,
      least = this.roused ? 0 : this.maxHp * (N.half - 0.04);
    super.hurtBy(least ? Math.min(d, Math.max(0, this.hp - least)) : d);
    this.hp = Math.max(this.hp, least);
    if (!was && this.fast && !this.over && this.st !== 'intro') {
      this.g.brew();
      this.g.sfx('roar');
    }
  }

  update(dt) {
    const was = Math.floor(this.beat);
    if (this.fast && this.st !== 'stun') this.roused = 1;
    if (this.st === 'fight') this.beat += dt / BEAT;
    super.update(dt);
    if (this.st === 'fight') {
      const n = Math.floor(this.beat);
      if (n !== was) this.tap();
      this.studs = this.beat < 1 && this.shook ? ROUND : Math.min(ROUND, Math.floor(this.beat));
      if (this.beat >= 1) this.shook = 0;
    }
    this.pulse = damp(this.pulse, 0, 5, dt);
    this.skin = damp(this.skin, this.left, 9, dt);
  }

  // the drum on his back: two skins, and the studs that count
  back(o) {
    const R = 96,
      [hx, hy] = this.rig.j.head,
      x = lerp(this.x, hx, 0.35) - this.f * 30,
      y = lerp(this.y + 172, hy - 40, 0.35),
      beat = this.pulse * 0.12,
      disc = (r, c, e = 0) => o.shape(round(x, y, r, 34), c, M.GLOW, e, 3, x, y);
    disc(R + 20, [0.06, 0.02, 0.02, 1]);
    disc(R + 14, [0.3, 0.07, 0.045, 1]);
    disc(R - 4, [0.05, 0.03, 0.025, 1]);
    if (this.skin > 0.5) disc(R - 9, [0.42 + beat, 0.31 + beat, 0.2 + beat, 1]);
    if (this.skin > 1.5) {
      disc(R - 15, [0.6 + beat, 0.47 + beat, 0.31 + beat, 1]);
      // three commas chasing one another, as on every thunder drum
      for (let i = 0; i < 3; i++) {
        const P = [];
        for (let k = 0; k <= 8; k++) {
          const a = (i / 3) * TAU + (k / 8) * 1.7 + 0.3,
            r = lerp(R * 0.3, R * 0.62, k / 8);
          P.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
        }
        o.tube(P, [15, 14, 12, 10, 8, 6, 4.5, 3, 1.5], [0.26, 0.05, 0.04, 1], M.GLOW, 0);
      }
    } else if (this.skin > 0.5)
      // the outer one hangs in rags
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.4 + (i & 1) * 0.2,
          c = Math.cos(a),
          s = Math.sin(a);
        o.tube(
          [
            [x + c * 8, y + s * 8],
            [x + c * R * 0.45 - s * 9, y + s * R * 0.45 + c * 9],
            [x + c * R * 0.84, y + s * R * 0.84],
          ],
          [1.5, 5, 9],
          [0.05, 0.03, 0.025, 1],
          M.GLOW,
          0,
        );
      }
    for (let i = 0; i < ROUND; i++) {
      const a = PI / 2 - ((i + 0.5) / ROUND) * TAU,
        on = i < this.studs,
        X = x + Math.cos(a) * (R + 5),
        Y = y + Math.sin(a) * (R + 5);
      o.shape(round(X, Y, 11, 12), [0.05, 0.03, 0.02, 1], M.GLOW, 0, 2, X, Y);
      o.shape(
        round(X, Y, on ? 9 : 6, 12),
        on ? [1, 0.8, 0.36, 1] : [0.2, 0.13, 0.07, 1],
        M.GLOW,
        on ? 1.4 : 0,
        2,
        X,
        Y,
      );
      if (on && i === this.studs - 1) o.glow(X, Y, 34 + this.pulse * 26, [1, 0.72, 0.3, 1], 0.5 + this.pulse);
    }
  }

  overlay(b) {
    super.overlay(b);
    if (this.mark) floorMark(b, this.mark, this.mark.y);
    if (this.over) return;
    // the lanterns of the pavilion breathe with him
    for (let i = 0; i < 6; i++) {
      const x = lerp(this.stage[0] + 60, this.stage[1] - 60, i / 5),
        y = 436 + (i & 1) * 30,
        k = 0.3 + this.pulse * 0.7;
      b.tube(
        [
          [x, y + 16],
          [x, y + 400],
        ],
        [0.8, 0.8],
        [0.04, 0.05, 0.06, 1],
        M.BODY,
        0,
        0,
      );
      b.glow(x, y, 50 + this.pulse * 34, [1, 0.5, 0.16, 1], 0.45 * k);
      b.shape(round(x, y, 14, 14), [0.9 * k, 0.34 * k, 0.12 * k, 1], M.GLOW, 0.9 * k, 3, x, y);
      for (const s of [-1, 1]) b.quad(x, y + s * 14, 13, 4, 0, [0.09, 0.05, 0.03, 1], M.GLOW, 0);
    }
  }
}
