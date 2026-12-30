// 断戈卫: the first who bars her way, and the last lesson of the first road. He still keeps a ford nobody relieved him from.
// One thing at a time: turn the white blade (J) and one plate of him falls; go through the red one (K) and the other falls; then he kneels, a gold line
// shows in his chest, through it and home (K, L). Nothing else ends him, and he cannot end her.

import { inkPath, rupture } from '../drawings/relics.js';
import { glide, roomFor } from './footwork.js';
import { mark, split } from '../drawings/strikes.js';
import { clamp, damp, PI, sign } from '../util.js';
import { gapOf, joint } from '../gap.js';
import { Mid } from './mid.js';
import { drawPlate, loosePlate, plateSeal } from '../drawings/ford.js';

const N = {
  name: '断戈卫',
  sub: '守渡残甲',
  hp: 1000,
  need: 1e9, // only his two plates bring him to his knees
  w: 44,
  h: 236,
  cast: 'ford',
  as: 'ge',
  fig: { scale: 1.16, lamp: 0 },
  rest: 0.42,
  heng: { wind: 0.8, d: 14, v: 520 },
  ci: { wind: 0.95, d: 18, v: 1650 },
  dun: { wind: 1.0, d: 16, wave: 9, at: 150, r: 170 },
  // two plates; open: how long he kneels
  guard: { n: 2, through: 0.3, open: 4, worth: 1.3 },
  chip: 26, // so many plain cuts wear a plate off as well; a seam counts for two
  // These are the actual life stops AFTER L, including the last chest.
  least: [0.65, 0.35, 0],
  challenge: [0.75, 0.5, 0.25, 0],
  // White plate, red plate, threading and closing share one suit.
  dent: 0.25,
  scrape: 0.09, // per plate; even at full pressure L is still required
};
const TURN = 0.4, // so long before the thrust his direction is settled
  PLATE = { heng: 'white', ci: 'red' },
  TELL = {
    heng: { k: [['白光', ''], ['guard'], '格开，掉一片甲'], big: '先等他出手' },
    ci: { k: [['红光', ''], ['K'], '迎着穿，掉另一片'], big: '这一下格不住' },
    open: { k: [['K'], '穿过胸口的金缝', ['L'], '归鞘'], big: '甲都掉了' },
    slope: { k: [['W', 'A/D', 'K'], '沿斜缝穿过，再按', ['L']], big: '从斜缝的低处起步' },
  };

export class Ge extends Mid {
  // The ford is a lesson. Keep its early assistance.
  get relief() {
    return this.g.tries || 0;
  }

  static is = { name: N.name, moves: { heng: ['横戈', '白'], ci: ['断戈直刺', '红'], dun: ['顿地', '地'] } };

  constructor(g, o) {
    super(g, o, N);
    this.rig.clean = true; // a single pole and a single set of plates, including at pose changes
    this.plates = { white: 1, red: 1 };
    this.stops = g.challenge ? N.challenge : N.least;
    if (g.challenge) this.G = { ...this.G, open: 2.6 };
    this.chips = 0;
    this.round = 0; // how often the line in his chest has been cut
    this.paid = new Set();
    this.scraped = 0;
    this.learnt = {}; // which of his two blades she has answered once
    this.own_ = gapOf(this, 0, 0, 0, 150);
  }

  // His helmet is empty. The attack glint on the weapon remains independent.
  glow() {}

  front(b) {
    if (this.plates.white) drawPlate(b, this.rig, 'white');
    if (this.plates.red) drawPlate(b, this.rig, 'red');
  }

  to_(pose, mod, speed) {
    // Leave him kneeling after the last seam. The introductory full-armor
    // pose would otherwise put the detached plates back during his dialogue.
    super.to_(this.over && pose === 'sleep' ? 'hurt' : pose, mod, speed);
  }

  get guardDisplay() {
    const { white, red } = this.plates;
    let cue = white && red ? '格白　穿红' : white ? '格开白光' : '迎红穿';
    if (this.move === 'dun') cue = '避开落点';
    if (this.move === 'ci') cue = '迎红穿';
    if (this.move === 'heng') cue = '格开白光';
    if (this.open) {
      if (!this.gap) cue = '追击';
      else if (this.g.player.seams.some((s) => s.gap === this.gap)) cue = '归鞘';
      else cue = this.gap.a ? '顺斜缝穿' : '穿缝归鞘';
    }
    return {
      name: this.open ? '破甲' : '残甲',
      values: [white, red],
      colors: ['ivory', 'vermilion'],
      cue,
    };
  }

  get gap() {
    return this.open && !this.over && !this.again ? this.own_ : null; // once each time he kneels
  }

  *wakes() {
    const g = this.g;
    this.lit = 1;
    g.sfx('alert');
    this.rig.squash(4);
    this.to_('walk0', null, 8);
    g.shake(5);
    yield 0.5;
  }

  *leaves() {
    this.lit = 0;
    this.to_('sleep', { r: -0.03 }, 3);
    this.g.sfx('wood');
    yield 0.9;
  }

  *think(w) {
    const g = this.g,
      p = g.player;
    const taught = this.learnt.heng && this.learnt.ci;
    this.pace(220, 310, taught ? 450 : 340);
    const m = this.force || this.choose();
    this.force = null;
    g.hintNow = (!this.learnt[m] && TELL[m]) || null;
    // After the two lessons his shaft becomes a pivot. Strike the ford,
    // turn into the space it leaves and attack with the remaining plate.
    const pivot = taught && this.last === 'dun' && m !== 'dun' && !this.relief;
    if (pivot) {
      this.still();
      const to = roomFor(this, m === 'ci' ? 423 : 238, 156);
      this.to_('walk');
      g.fx.dust(this.x, this.y, 7, -sign(to - this.x));
      yield* glide(this, to, Math.min(0.46, 0.2 + Math.abs(to - this.x) / 1850));
      this.pace(210, 306, 450);
    } else yield !taught && this.last === m ? Math.min(0.52, w) : w;
    const range = m === 'heng' ? 350 : m === 'ci' ? 540 : 380;
    for (let i = 0; i < 200 && Math.abs(p.x - this.x) > range; i++) yield 0.02;
    this.still();
    this.f = sign(p.x - this.x || 1);
    this.move = this.last = m;
    yield* this[m]();
    this.move = null;
    this.next(taught ? N.rest : 0.75);
  }

  // first only the white one, then only the red one; after that whatever the plates he still wears ask for, and the ground in between
  choose() {
    if (!this.learnt.heng) return 'heng';
    if (!this.learnt.ci) return 'ci';
    const L = Object.keys(PLATE).filter((m) => this.plates[PLATE[m]]);
    this.n = (this.n || 0) + 1;
    // A new plate after the first break always has a ground beat before
    // it. A failed answer cannot trap her in repeated ground strikes.
    if (this.last !== 'dun' && ((this.round && this.left === 2) || this.n % 3 === 0)) return 'dun';
    return L.find((m) => m !== this.last) || L[0] || 'dun';
  }

  // 横戈: the broken shaft across, level
  *heng() {
    const g = this.g;
    this.rig.play('w', [
      [0.4, 'side', { x: 0 }, { x: -9, k: -0.04 }],
      [0.6, 'side', { x: -9, k: -0.04 }, { x: -15, k: -0.08 }],
    ]);
    yield* this.white(N.heng.wind);
    const f = this.f;
    this.rig.play('h', [
      [0.1, 'sweep', { sx: 1.13, x: 30 }, { sx: 1.14, x: 26 }],
      [0.7, 'sweep', { sx: 1.14, x: 26 }, { x: 4 }],
    ]);
    this.vx = f * N.heng.v;
    g.sfx('swing', 4);
    g.shake(6);
    this.arc(0, 128, 140, 330, { a0: 2.9, a1: -0.8, sq: 0.3, life: 0.26 });
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      this.vx = damp(this.vx, 0, 8, dt);
      if (t < 0.13 && !done && this.strike([this.x + f * 150, this.y + 100, 170, 50], N.heng.d, false)) done = 1;
    };
    yield this.learnt.heng ? 0.38 : 0.6;
    this.still();
  }

  // 断戈直刺: he pulls it back to his hip, lowers his head and comes with it
  *ci() {
    const g = this.g,
      p = g.player;
    this.rig.play('w', [
      [0.35, 'coil', { x: 0, sy: 1.12 }, { x: -12, k: -0.04, sy: 1.07 }],
      [0.7, 'coil', { x: -12, k: -0.04, sy: 1.07 }, { x: -25, k: -0.08 }],
    ]);
    const A = (this.aim = { t: 0, T: N.ci.wind });
    this.tick = (dt) => {
      A.t += dt;
      if (A.t < A.T - TURN) this.f = sign(p.x - this.x || 1);
    };
    yield* this.lead(A.T, true);
    this.aim = null;
    const f = this.f;
    this.rig.play('h', [
      [0.12, 'thrust', { sx: 1.04, x: 24 }, { sx: 1.07, x: 18 }],
      [0.7, 'thrust', { sx: 1.07, x: 18 }, { x: 8 }],
    ]);
    this.vx = f * N.ci.v;
    this.lunge = { x: this.x, y: this.y + 98, f, t: 0 };
    g.sfx('swing', 3);
    g.fx.dust(this.x, this.y, 9, -f);
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      if (t > 0.2) this.vx = damp(this.vx, 0, 8, dt);
      this.going = t < 0.26;
      if (t < 0.26 && !done && this.strike([this.x + f * 130, this.y + 100, 140, 34], N.ci.d, true)) done = 1;
    };
    yield this.learnt.ci ? 0.53 : 0.9;
    this.still();
  }

  // 顿地: the shaft goes into the ground where the ground has already said so
  *dun() {
    const g = this.g,
      f = this.f,
      x = clamp(this.x + f * N.dun.at, this.stage[0] + 40, this.stage[1] - 40);
    this.mark = { x, r: N.dun.r, t: 0, T: N.dun.wind };
    this.tick = (dt) => (this.mark.t += dt);
    this.rig.play('w', [
      [0.45, 'over', { sy: 0.93 }, { k: -0.02 }],
      [0.7, 'over', { k: -0.02 }, { k: -0.06, sy: 1.04 }],
    ]);
    yield* this.lead(N.dun.wind, true);
    this.mark = null;
    this.tick = null;
    const impact = (x - this.x) * f - N.dun.at;
    this.rig.play('h', [
      [0.1, 'crush', { sy: 0.94, x: impact }, { x: impact }],
      [0.9, 'crush', { x: impact }, { x: 0 }],
    ]);
    g.shake(18, 0, -14);
    g.sfx('slam');
    g.fx.impact(x, this.y, 300, f);
    g.fx.dust(x, this.y, 20, 0);
    this.strike([x, this.y + 40, N.dun.r - 20, 60], N.dun.d, true);
    for (const s of [1, -1]) g.wave(x + s * 60, this.y, s, N.dun.wave, 0.5);
    yield this.round && !this.relief ? 0.33 : 0.54;
  }

  // ---- his two plates
  // Refastening a plate after a missed sheath does not make it fresh.
  dent(key) {
    if (this.paid.has(key)) return;
    this.paid.add(key);
    this.hp -= N.dent * this.suit;
  }

  drop(which) {
    const g = this.g;
    if (this.over || this.open || !this.plates[which]) return;
    loosePlate(g, this.rig, which);
    this.plates[which] = 0;
    this.dent(which);
    this.chips = 0;
    this.learnt[which === 'white' ? 'heng' : 'ci'] = 1;
    g.hintNow = null;
    g.sfx('break');
    g.stop(0.08);
    g.popAt(this.x, this.y + 300, '甲落', { size: 8, color: '#ffe3ae', glow: '0 0 18px #a02020', life: 700 });
    for (const s of [-1, 1])
      g.fx.spark(
        this.x,
        this.y + (which === 'white' ? 170 : 110),
        s > 0 ? 0.6 : PI - 0.6,
        14,
        [1, 0.8, 0.4, 1],
        800,
        0.8,
      );
    this.wear(1);
  }

  onParry(p, fine) {
    if (this.over || this.st === 'stun') return;
    super.onParry(p, fine);
    // After the lesson an incidental cover during a flurry is still safe.
    // Only a deliberate guard takes the white plate off the next suit.
    if (this.g.challenge && this.round > 0 && this.g.tries < 3 && !fine && !p.fine) {
      this.refuse('停手再格', this.h + 50, 0.75);
      return;
    }
    this.drop('white');
  }

  onFoiled() {
    if (this.move === 'ci') this.drop('red');
  }

  // from close by she is behind him before the blade is out: that is through it as well, once he can no longer turn
  onPass(p, a) {
    super.onPass(p, a);
    if (this.move === 'ci' && (this.aim ? this.aim.t > this.aim.T - TURN : this.going)) this.drop('red');
  }

  chipped(k) {
    if (this.over || this.open || this.st === 'stun') return;
    if (this.g.challenge && this.g.tries < 3) return;
    this.chips += k;
    if (this.chips >= N.chip) this.drop(this.plates.white ? 'white' : 'red');
  }

  onHit(a) {
    const r = super.onHit(a);
    this.chipped(1);
    return r;
  }

  expose() {
    super.expose();
    // The fourth plate in challenge is lifted by the broken shaft.
    // Pick the low end once, from the side she will land on.
    const p = this.g.player;
    const slope = this.g.challenge && this.g.tries < 3 && this.round === this.stops.length - 1;
    const side = p.dashing && p.d?.[0] ? -sign(p.d[0]) : sign(this.x - p.x || 1);
    this.own_ = gapOf(this, this.x, this.y + (slope ? 132 : 86), slope ? side * 0.72 : 0, 150);
    this.g.hintNow = slope ? TELL.slope : TELL.open;
  }

  crossed(s) {
    if (s.gap === this.own_) s.hits.add(this);
  }

  onThread(p, gap) {
    if (!gap || gap !== this.gap) return;
    this.dent('seam');
    this.g.sfx('perfect');
    this.rig.flash = 0.05;
  }

  onCut(n, lines, ins, gold, L = []) {
    if (this.over) return false;
    if (this.own_.paid || this.gap !== this.own_ || !L.some((s) => s.gap === this.own_)) {
      const r = super.onCut(n, lines, ins, gold, L);
      this.chipped(2 * n);
      return r;
    }
    const g = this.g;
    this.marks.length = 0;
    this.spend();
    this.own_.paid = true;
    this.hp = Math.min(this.hp, this.least);
    this.round++;
    this.paid.clear();
    this.scraped = 0;
    g.hintNow = null;
    g.sfx('jie', 5);
    this.sever = { x: this.x, y: this.own_.y, f: this.f, t: 0 };
    if (this.round >= this.stops.length) this.finish();
    else {
      this.stunT = Math.min(this.stunT, 0.7);
      this.again = true;
    }
    return false;
  }

  get least() {
    return this.maxHp * this.stops[this.round];
  }

  get suit() {
    return this.maxHp * (this.stops[this.round - 1] ?? 1) - this.least;
  }

  // whatever else she does to him, that much of him stays on his feet
  hurtBy(d) {
    if (this.over || this.again || (this.st !== 'fight' && this.st !== 'stun')) return;
    // Reeling after a white parry is not the kneeling chest opening.
    // Keep both of the remaining verbs visible even against a fast flurry.
    const room = this.suit * N.scrape * (this.paid.size ? 2 : 1) - this.scraped;
    const hit = Math.min(d * this.share, this.maxHp * 0.009, room, this.hp - this.least);
    if (hit > 0) {
      this.hp -= hit;
      this.scraped += hit;
    }
  }

  // left kneeling too long he gets up with one plate on; cut through, he has to put on both
  up() {
    const g = this.g;
    if (g.hintNow === TELL.open || g.hintNow === TELL.slope) g.hintNow = null;
    this.plates = this.again ? { white: 1, red: 1 } : this.last === 'ci' ? { white: 1, red: 0 } : { white: 0, red: 1 };
    this.left = this.plates.white + this.plates.red;
    this.again = false;
    this.chips = 0;
    g.sfx('clang');
    this.next(0.3);
  }

  onBreak() {
    super.onBreak();
    this.aim = null;
    this.going = false;
  }

  update(dt) {
    super.update(dt);
    if (this.sever && (this.sever.t += dt) > 0.54) this.sever = null;
    if (this.lunge && (this.lunge.t += dt) > 0.36) this.lunge = null;
    if (this.own_) {
      this.own_.x = this.x;
      this.own_.y = this.y + (this.own_.a ? 132 : 86);
    }
  }

  // Two small plate silhouettes, kept clear of the haft and the strike flash.
  pips(b) {
    if (this.st === 'intro' || this.open) return;
    const y = this.y + this.h + 78;
    for (const [i, side] of [
      [-1, 'white'],
      [1, 'red'],
    ]) {
      if (this.plates[side]) plateSeal(b, this.x + this.f * i * 16, y, side);
    }
  }

  overlay(b) {
    super.overlay(b);
    if (this.gap)
      joint(
        b,
        this.own_,
        1,
        1,
        this.g.player.seams.some((s) => s.gap === this.own_),
        this.t,
        this.g.env ? this.g.env.ink : 0,
      );
    if (this.aim) {
      const k = clamp(this.aim.t / this.aim.T);
      const end = clamp(this.x + this.f * 666, this.stage[0], this.stage[1]);
      inkPath(b, this.x + this.f * 52, this.y + 96, end, this.y + 96, k, true);
    }
    if (this.lunge) {
      const { x, y, t, f } = this.lunge,
        L = Math.abs(this.x - x) + 212;
      mark(b, 'fang', x, y, f * L, 68, 0, clamp(1 - t / 0.36) * 0.86, 0.15, null, 0, 0.5);
    }
    if (this.sever) {
      const { x, y, t, f } = this.sever;
      rupture(b, x, y, 229, t / 0.54, f);
      mark(b, 'ore', x, y, 307, 28, 0.04, clamp(1 - t / 0.36), 0.57);
    }
    if (this.mark) floorMark(b, this.mark, this.y);
  }
}

// where the ground is about to be struck: a rim as wide as the blow, and what fills it
export function floorMark(b, m, y) {
  const k = clamp(m.t / m.T);
  split(b, m.x, y, m.r * 2, k);
}
