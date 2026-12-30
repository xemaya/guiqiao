// 水月判官 · 弄影: he used to play shadow puppets, "two gentlemen quarrelling", so well that he went on changing faces and has lost his own.
// What he asks: do not take the nearest. Seven of him stand on the water, and in the water six are painted hide on bamboo sticks and one is a man.
// Turn the man's blade (J) and two of the six tear; turn a puppet's and only it does.
// At least one deliberate reply to his real reflection is needed before the last can go.
// 挑战 (g.challenge): the red stroke comes first and they come at her from both sides by turns. A puppet's blade can be turned as ever, but only the man's tears anything.
import { clamp, damp, lerp, PI, rnd, sign } from '../util.js';
import { inkPath, brush, relic, rupture } from '../drawings/relics.js';
import { mark } from '../drawings/strikes.js';
import { puppet } from '../drawings/puppet.js';
import { cutout } from '../drawings/cutout.js';
import { Figure } from '../figure.js';
import { M, STRIDE } from '../batch.js';
import { Foe } from '../foes/foe.js';
import { blot } from './blot.js';
import { Mid } from './mid.js';

const NAMES = { sleep: 'kneel', walk0: 'stand', walk1: 'stand', spin: 'veil', hurt: 'kneel', thrust: 'strike' },
  VIOLET = [1, 0.97, 1, 1];
const N = {
  name: '水月判官',
  sub: '弄影',
  hp: 2300,
  need: 1e9,
  w: 26,
  h: 180,
  cast: 'mirror',
  as: 'nong',
  fig: { scale: 0.86, first: 'stand', lamp: 0, names: NAMES },
  tint: VIOLET,
  guard: {
    school: '皮影',
    answer: '辨影格刀',
    punishLimit: 0.34,
    bank: 0.021,
    opening: 0.017,
    n: 6,
    through: 0.24,
    hand: 0.5,
    open: 3,
    worth: 1.25,
  },
  rest: 0.31,
  look: 0.5, // so long they all stand still before the first of them comes: time to look down
  lun: { wind: 0.7, then: 0.55, d: 11, reach: 220, n: [3, 4, 5] }, // n: how many come, in the morning and in the evening
  half: [0.5, 0.25],
  bi: { wind: 0.9, d: 15, tall: 34 },
  huan: 0.86,
  hits: 4, // blows on the man himself before they all change places
  // ---- 挑战. order: what they do, over and over; tears: how many go when the man himself is turned; mild: who has lost so often gets the puppets back for a parry
  hard: { order: ['bi', 'lun', 'huan', 'lun'], hits: 3, rest: 0.2, tears: 3, mild: 3 },
};
const TELL = { k: [['guard'], '格开他'], big: '水里只有一个是人' },
  LAST = { k: ['停手，等真身的', ['白光', ''], '再按', ['guard']], big: '看水里的人影' },
  HIDE = [0.92, 0.5, 0.22, 0.82],
  HIDE2 = [0.5, 0.26, 0.66, 0.82],
  FACE = [0.96, 0.92, 0.84, 1];

export class Nong extends Mid {
  static is = {
    name: '水月判官 · 弄影',
    moves: { lun: ['轮攻', '白'], bi: ['判笔', '红'], huan: ['换位', '无'] },
  };

  constructor(g, o) {
    super(g, o, { ...N, guard: { ...N.guard, tell: TELL } });
    this.hard = !!g.challenge;
    this.fr = 'stand';
    this.men = [];
    this.n = 0;
    this.hits = 0;
    this.home = this.x;
  }

  // seven places in a row
  spot(i) {
    const [a, b] = this.stage;
    return lerp(a + 120, b - 120, i / 6);
  }

  *wakes() {
    const g = this.g;
    this.to_('stand', null, 8);
    g.sfx('silk');
    yield 0.4;
    this.deal();
    yield 0.9;
  }

  // six more of him
  deal() {
    const g = this.g,
      L = [0, 1, 2, 3, 4, 5, 6].sort(() => rnd() - 0.5);
    this.clear();
    this.recognised = false;
    this.home = this.spot(L[0]);
    this.men = L.slice(1).map((i) => new Paper(g, { x: this.x, y: this.y, of: this, home: this.spot(i), sway: i }));
    g.foes.push(...this.men);
    g.sfx('faces');
    g.fx.petals(this.x, 110, 26, [[0.8, 0.6, 1, 1], FACE], 520, 0.3);
  }

  get standing() {
    return this.men.filter((q) => !q.gone);
  }

  clear() {
    for (const q of this.men || []) if (!q.gone) q.tear();
    this.men = [];
  }

  // all seven do the same thing
  all(fr, mod, k = 12) {
    this.to_(fr, mod, k);
    for (const q of this.standing) q.to_(fr, mod, k);
  }

  // ---- what comes next
  *think(w) {
    const g = this.g,
      p = g.player;
    this.all('stand', null, 9);
    this.rest_();
    yield w;
    const m = this.force || this.choose();
    const counter = m === 'huan' && this.hits >= this.bears;
    this.force = null;
    this.move = this.last = m;
    yield* this[m]();
    if (counter && !p.dead) {
      // Chase the real body too greedily and the puppets finish the swap
      // with one red brushstroke. Its full draw is still visible.
      this.move = this.last = 'bi';
      yield* this.bi();
    }
    this.move = null;
    this.next(p.dead ? 1 : m === 'huan' ? 0.12 : this.hard ? N.hard.rest : N.rest);
  }

  // 挑战: they are coming on, and one of these is the man. Which one is hers to see
  get challengeWindow() {
    return this.hard && this.st === 'fight' && this.move === 'lun';
  }

  // Never identify the real dancer through the life bar on a stray
  // slash. A deliberate return at his wrist leaves his ink exposed.
  get canChip() {
    return this.recognised;
  }

  // so many blows on himself, and he is somewhere else
  get bears() {
    return this.hard ? N.hard.hits : N.hits;
  }

  // they stand in their places, on the water, and look at her
  rest_() {
    this.vx = 0;
    this.tick = (dt) => {
      this.x = damp(this.x, this.home, 5, dt);
      this.f = sign(this.g.player.x - this.x || 1);
    };
    for (const q of this.standing) q.at = null;
  }

  choose() {
    if (this.left === 1 && !this.recognised && !(this.hard && this.last === 'lun')) return 'lun';
    if (this.hard) {
      // Every other time they come on, however much she cuts: that is where the man can be turned
      const m = N.hard.order[this.n++ % 4];
      return m !== 'lun' && this.hits >= N.hard.hits ? 'huan' : m;
    }
    if (this.hits >= N.hits && this.last !== 'huan') return 'huan';
    const m = ['lun', 'huan', 'lun', 'bi'][this.n++ % 4];
    return m === this.last ? 'lun' : m;
  }

  get many() {
    const k = this.hp / this.maxHp;
    return this.by3(N.lun.n, k > N.half[0] ? 0 : k > N.half[1] ? 1 : 2);
  }

  by3(L, i) {
    return L[i];
  }

  // 轮攻: one at a time, and he himself is always one of them
  *lun() {
    const g = this.g,
      p = g.player,
      B = N.lun;
    const look = this.told ? 0.29 : N.look;
    if (!this.told) {
      this.told = 1;
      const h = (g.hintNow = TELL);
      g.after(5, () => g.hintNow === h && (g.hintNow = null));
    }
    this.all('veil', { x: -4 }, 14);
    yield look;
    const L = this.standing.sort(() => rnd() - 0.5).slice(0, this.many - 1);
    L.splice(Math.floor(rnd(L.length + 0.999)), 0, this);
    if (this.hard) this.byTurns(L);
    for (let i = 0; i < L.length; i++) {
      const q = L[i];
      if (q.gone) continue;
      yield* this.stab(q, i ? B.then : B.wind);
      if (p.dead) break;
    }
    yield 0.26;
  }

  // one from this side of her, the next from that, and never two from behind in a row
  byTurns(L) {
    const s = sign(L[0].x - this.g.player.x || 1);
    L.forEach((q, i) => (q.side = i % 2 ? -s : s));
  }

  // q comes on, and strikes; the next one is already on his way
  *stab(q, T) {
    const g = this.g,
      p = g.player,
      s = (this.hard && q.side) || Math.sign(q.x - p.x) || 1;
    // If a shoulder is against the wall, approach from the free side.
    // Otherwise a puppet asked to strike from outside the room finishes
    // right on top of the player and its white glint faces the wrong way.
    const side = (s < 0 ? p.x - this.stage[0] : this.stage[1] - p.x) < 135 ? -s : s;
    const come = (dt, me) => {
      const to = clamp(p.x + side * 138, this.stage[0] + 70, this.stage[1] - 70);
      me.x = damp(me.x, to, 13, dt);
      me.f = sign(p.x - me.x || 1);
    };
    q.rig.play('w', [
      [0.24, 'wind', { x: 0 }, { x: -12, r: 0.05 }],
      [0.6, 'wind', { x: -12, r: 0.05 }, { x: -22, r: 0.1 }],
    ]);
    if (q === this) this.tick = (dt) => come(dt, this);
    else q.at = come;
    this.attacking = q;
    this.warnWhite(0.34, undefined, q);
    yield Math.max(0.02, T - 0.34);
    if (q.gone) {
      this.attacking = null;
      return;
    }
    // No change of side after the real flash. A K through the
    // attacking puppet steps behind it even if its owner is elsewhere.
    if (q === this) this.tick = null;
    else q.at = () => {};
    q.flashTip(false);
    yield 0.34;
    if (q.gone) {
      this.attacking = null;
      return;
    }
    q.rig.play('h', [
      [0.1, 'strike', { sx: 1.16, x: 26 }, { x: 10 }],
      [0.4, 'strike', { x: 10 }, {}],
    ]);
    g.sfx('swing', 1);
    q.arc(10, 104, 90, N.lun.reach, { a0: 2.2, a1: -0.9, sq: 0.62 });
    let t = 0,
      done = 0;
    const bite = (dt, me) => {
      t += dt;
      if (t < 0.12 && !done && me.strike([me.x + me.f * 100, me.y + 96, 112, 56], N.lun.d, false)) done = 1;
      if (t > 0.3) {
        me.x = damp(me.x, me.home, 6, dt);
        me.f = sign(p.x - me.x || 1);
      }
    };
    this.attacking = null;
    if (q === this) this.tick = (dt) => bite(dt, this);
    else q.at = bite;
  }

  // 判笔: one stroke right across the stage, at the height of her heart
  *bi() {
    const g = this.g,
      B = N.bi,
      [a, b] = this.stage;
    this.rest_();
    this.line = { t: 0, T: B.wind, y: this.y + 92, k: 0, slit: this.slit };
    this.slit = null;
    this.all('draw', { x: -8, sy: 1.04 }, 10);
    const walk = this.tick;
    this.tick = (dt) => {
      walk(dt);
      if (this.line) this.line.t += dt;
    };
    yield Math.max(0.02, B.wind - 0.34);
    for (const q of [this, ...this.standing]) q.flashTip(true);
    yield 0.34;
    for (const q of [this, ...this.standing])
      q.rig.play('h', [
        [0.12, 'thrust', { sx: 1.2, x: 24 }, { x: 8 }],
        [0.5, 'thrust', { x: 8 }, {}],
      ]);
    g.sfx('silk');
    g.sfx('swing', 4);
    g.shake(10);
    const Q = this.line;
    let done = 0;
    this.tick = (dt) => {
      Q.k += dt;
      const inSlit = Q.slit != null && Math.abs(g.player.x - Q.slit) <= 83;
      // Let the pen strike its own cut. One wash of ink, no extra
      // torn silhouettes and no hint as to which face is real.
      if (!Q.reversed && !done && Q.k < 0.14 && inSlit && g.player.ground) {
        Q.reversed = true;
        this.advance(this.maxHp * 0.024);
        g.sfx('wipe');
        for (const s of [-1, 1]) g.fx.spark(Q.slit + s * 83, Q.y, PI / 2 + s * 0.44, 6, VIOLET, 420, 0.6);
      }
      if (Q.k < 0.14 && !inSlit && !done && this.strike([(a + b) / 2, Q.y, (b - a) / 2, B.tall - 56 + 20], B.d, true))
        done = 1;
      if (Q.k > 0.4) this.line = null;
    };
    yield 0.36;
    this.line = null;
    this.still();
  }

  // 换位: they walk through each other. Down there one can see where the man goes
  *huan() {
    const g = this.g;
    this.hits = 0;
    const all = [this, ...this.standing],
      L = [0, 1, 2, 3, 4, 5, 6].sort(() => rnd() - 0.5);
    // A shuffle cannot leave the man in the spot she just hit.
    const away = L.findIndex((i) => Math.abs(this.spot(i) - this.x) > 315);
    if (away > 0) [L[0], L[away]] = [L[away], L[0]];
    all.forEach((q, i) => {
      q.from = q.x;
      q.home = this.spot(L[i]);
      q.rig.play('w', [[N.huan, 'spin', { sx: 1.04 }, {}]]);
    });
    g.sfx('silk');
    let t = 0;
    const go = (q) => {
      const u = clamp(t / N.huan),
        e = u * u * (3 - 2 * u);
      q.x = lerp(q.from, q.home, e);
      q.f = sign(q.home - q.from || 1);
    };
    this.tick = (dt) => {
      t += dt;
      go(this);
    };
    for (const q of this.standing) q.at = (dt, me) => go(me);
    yield N.huan;
    g.sfx('step');
    this.rest_();
  }

  // ---- what is done to him
  // k of the six are torn; from: the one it was done to
  // Even a puppet can cut the painted river. A single gap stays in
  // the next 判笔 where its turned blade touched the water.
  pocket(q) {
    if (this.open || this.over || this.move !== 'lun') return;
    const [l, r] = this.stage;
    this.slit = clamp((q.x + this.g.player.x) * 0.5, l + 106, r - 106);
  }

  get guardCue() {
    if (this.line?.slit != null) return '站进缺口';
    if (this.line) return '跳过判笔';
    if (this.move === 'lun') return '辨影格刀';
  }

  shred(k, from) {
    const L = this.standing.sort((a, b) => (a === from ? -1 : b === from ? 1 : rnd() - 0.5));
    const take = Math.min(k, Math.max(0, L.length - (this.recognised ? 0 : 1)));
    for (const q of L.slice(0, take)) q.tear();
    if (take) {
      this.advance(this.maxHp * take * (from ? 0.012 : 0.019));
      this.wear(take);
    }
    if (this.left === 1 && !this.recognised && !this.over) {
      const g = this.g;
      if (!g.hintNow || g.hintNow === TELL) g.hintNow = LAST;
      if (!take && from) {
        from.wob = 1;
        from.refuse('纸', this.h + 40, 1.5);
      }
    }
  }

  onParry(p, fine) {
    if (this.over || this.open) return;
    // A fresh J in the normal window counts. It needn't be frame-perfect.
    if (fine || p.fine || this.g.tries >= 3) this.recognised = true;
    this.shard = { x: this.x, y: this.cy, t: 0, f: this.f };
    super.onParry(p, fine);
    if (!this.over && !this.open) this.shred(this.hard || this.opened ? N.hard.tears : 2);
    if (this.recognised && this.g.hintNow === LAST) this.g.hintNow = null;
  }

  onHit(a) {
    this.hits++;
    return super.onHit(a);
  }

  expose() {
    for (const q of this.standing) q.tear();
    super.expose();
    if (this.opened === 1) this.g.sfx('gong');
  }

  recover() {
    super.recover();
    this.deal();
    // After the first full dance she has learnt the true shadow. One
    // return to the real wrist now tears three silhouettes at a time.
    this.hits = 0;
    if (this.hard) this.n = 0; // and again the stroke first
  }

  onBreak() {
    super.onBreak();
    this.line = this.slit = this.attacking = null;
    for (const q of this.standing || []) {
      q.at = null;
      q.rig.stop();
      q.to_('stand');
    }
  }

  finish() {
    if (this.over) return;
    super.finish();
    if (this.g.hintNow === LAST) this.g.hintNow = null;
    this.clear();
  }

  // one face after another; under the last there is nothing
  *leave() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    this.to_('hurt', null, 12);
    g.cam.look = [(this.x + p.x) / 2, 0.6];
    yield 1.2;
    this.f = sign(p.x - this.x || 1);
    p.f = -this.f;
    this.to_('kneel', null, 7);
    yield 0.6;
    const L = this.script.out || [];
    yield* this.unmask(2);
    yield* this.talk(L.slice(0, 1));
    yield* this.unmask(3);
    this.bald = 1;
    yield 0.6;
    yield* this.talk(L.slice(1));
    g.cam.look = null;
    p.ctl = true;
    this.st = 'gone';
    g.stage.passed(this);
  }

  *unmask(n) {
    const g = this.g;
    for (let i = 0; i < n; i++) {
      const [x, y] = this.rig.j.head;
      g.sfx('mask');
      this.masks = (this.masks || []).concat({
        x,
        y,
        vx: rnd(-90, 90) - this.f * 60,
        vy: rnd(120, 240),
        r: rnd(-0.5, 0.5),
        vr: rnd(-4, 4),
        n: (this.gone_ = (this.gone_ || 0) + 1),
      });
      this.rig.flash = 0.03;
      yield 0.34;
    }
  }

  update(dt) {
    super.update(dt);
    if (this.shard && (this.shard.t += dt) > 0.51) this.shard = null;
    for (const q of this.masks || []) {
      if (q.y <= this.y + 7) continue;
      q.vy -= 900 * dt;
      q.x += q.vx * dt;
      q.y = Math.max(this.y + 6, q.y + q.vy * dt);
      q.r += q.vr * dt;
      if (q.y <= this.y + 7) {
        q.r = PI / 2;
        this.g.sfx('drip');
        this.g.fx.ring(q.x, this.y - 2, 30, [0.8, 0.9, 1, 1], 0.6, 0.6, 0.22);
      }
    }
  }

  glow() {}

  // the hat of a judge, and the painted face under it
  draw(b) {
    super.draw(b);
    for (const q of this.masks || []) facing(b, q.x, q.y, q.n, 1, q.r);
  }

  mirror(m) {
    // the man: whole, and solid, and with a face
    const [x, y] = this.rig.j.head;
    m.glow(this.x, this.y + 90, 130, [1, 0.86, 0.6, 1], 0.42);
    if (m.n + this.own.n < m.max) {
      m.d.set(this.own.d.subarray(0, this.own.n * STRIDE), m.n * STRIDE);
      m.n += this.own.n;
    }
    if (this.bald) facing(m, x, y, 6, 0.71, 0);
    else m.disc(x, y, 9, [1, 0.9, 0.78, 1], M.BODY, 0.3, 14);
  }

  back(o) {
    this.dressed = true;
  }

  // A marker over only one of seven bodies would reveal the answer.
  // The shared boss HUD and the remaining reflections count the masks.
  pips() {}

  overlay(b) {
    if (this.gone_) facing(b, ...this.rig.j.head, this.gone_ + 1, 0.71, 0);
    super.overlay(b);
    if (this.shard) {
      const { x, y, f, t } = this.shard;
      relic(
        b,
        'mirror',
        x - f * 76 * t,
        y + 143 * t - 216 * t * t,
        153,
        147,
        0.35 * f * t,
        0.56 * clamp(1 - t / 0.48),
        0.06,
      );
      rupture(b, x, y, 175, t / 0.46, f, 'jade');
    }
    const Q = this.line;
    const gap = Q?.slit ?? this.slit;
    if (gap != null) {
      mark(b, 'foam', gap, this.y + 8, 176, 29, 0, 0.83, 0.15);
      for (const s of [-1, 1]) mark(b, 'ore', gap + s * 83, this.y + 13, 56, 16, s * 0.7, 0.83, 0.24);
    }
    if (!Q) return;
    const [x0, x1] = this.stage,
      k = clamp(Q.t / Q.T),
      m = (x0 + x1) / 2,
      w = ((x1 - x0) / 2) * (0.25 + 0.75 * k);
    const pieces =
      gap == null
        ? [[x0, x1]]
        : [
            [x0, gap - 83],
            [gap + 83, x1],
          ];
    for (const [lo, hi] of pieces) {
      if (!Q.k) {
        const v = Math.max(lo, m - w),
          z = Math.min(hi, m + w);
        if (z > v) inkPath(b, v, Q.y, z, Q.y, k, true);
        if (gap != null) {
          const end = hi < gap ? hi : lo;
          mark(b, 'silver', end, Q.y, 116, 13, PI * 0.5, 0.95, 0.26);
        }
      } else {
        const a = clamp(1 - Q.k * 2.9);
        const cx = (lo + hi) * 0.5;
        const path = [
          [lo, Q.y],
          [hi, Q.y],
        ];
        brush(b, 'soot', path, 135 * a, a, 0.07);
        brush(b, 'cinnabar', path, 95 * a, a, 0.32);
        mark(b, 'scarlet', cx, Q.y, hi - lo, 26 * a, 0, 0.93 * a, 0.73);
        for (const side of [-1, 1]) mark(b, 'sparks', cx + side * (hi - lo) * 0.46, Q.y, side * 96, 70, 0, a, 0.15);
      }
    }
  }
}

// one of the six. In every way like him, for whoever does not look down
class Paper extends Foe {
  constructor(g, o) {
    super(g, { w: N.w, h: N.h, hp: 1, big: true, ...o });
    this.awake = this.decoy = this.boss = this.paper = true;
    this.kind = 'nong';
    this.rig = new Figure(N.cast, N.as, { hip: 100, ...N.fig });
    this.rig.tint = VIOLET;
    this.fr = 'stand';
    this.mod = null;
    this.pk = 9;
    this.at = null; // what it is doing instead of standing in its place
    this.wob = 0;
    this.arc = o.of.arc;
    this.f = o.of.f;
  }

  to_(fr, mod, k = 12) {
    this.rig.stop();
    this.fr = fr;
    this.mod = mod;
    this.pk = k;
  }

  flashTip(red) {
    const [x, y] = this.rig.j.tip;
    if (red) blot(this.g, x, y);
    this.g.combat.signal(this, red, 0.34);
    this.g.sfx('glint');
    this.g.fx.glint(x, y, red ? [1, 0.12, 0.05, 1] : [1, 0.93, 0.78, 1], 1.5, true);
  }

  tear() {
    if (this.gone) return;
    this.gone = true;
    const g = this.g;
    g.sfx('decoy');
    g.fx.petals(this.x, this.cy, 26, [HIDE, HIDE2, FACE], 560, 0.2);
    g.popAt(this.x, this.y + this.h + 40, '纸', { size: 6, color: '#ffe3ae', glow: '0 0 14px #402060', life: 600 });
  }

  onParry() {
    const o = this.of;
    o.pocket(this);
    if (!o.hard || o.g.tries >= N.hard.mild) return void o.shred(1, this);
    // turned is turned, but hide is not steel: nothing gives
    this.wob = 1;
    this.refuse('纸', this.h + 40, 0.9);
  }

  // hide gives way to a blade and swings back
  onHit(a) {
    this.wob = 1;
    this.g.sfx('wipe');
    this.refuse('纸', this.h + 40, 1.6);
    return true;
  }

  onPass(p, a) {
    this.wob = 0.6;
    return super.onPass(p, a);
  }

  // one sheath, one puppet: the rest of them only shake
  onCut(n, lines, ins, gold, cuts = []) {
    this.marks.length = 0;
    const s = this.g.seq || this.g.t;
    // A puppet has to be crossed, not merely caught inside a hull or
    // brushed by the automatic seam at the end of a light combo.
    if (this.of.cutBy === s || !cuts.some((c) => (!c.free || c.gap) && c.hits.has(this))) this.wob = 1;
    else {
      this.of.cutBy = s;
      this.of.shred(1, this);
    }
    return false;
  }

  update(dt) {
    const o = this.of;
    this.base(dt);
    this.wob = damp(this.wob, 0, 3, dt);
    if (this.at) this.at(dt, this);
    else {
      this.x = damp(this.x, this.home, 5, dt);
      this.f = sign(this.g.player.x - this.x || 1);
    }
    const r = this.rig,
      w = Math.sin(this.t * 26) * 0.16 * this.wob;
    if (r.move && r.done) r.stop();
    r.heat = o.rig.heat;
    r.update(
      dt,
      this.x,
      this.y,
      this.f,
      this.fr,
      { ...(this.mod || {}), r: ((this.mod && this.mod.r) || 0) + w },
      this.pk,
    );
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

  // in the water: painted hide, pinned at the joints, and the light goes through it
  mirror(m, t) {
    puppet(m, this, t);
  }
}
const faces = ['0', '0', '1', '2', 'cloth', 'prime', 'none'];
function facing(b, x, y, n, s, r) {
  cutout(b, 'mirror', 'mask.' + faces[n], x, y, 31 * s, 39 * s, { angle: r });
}
