// 鲋鱼王 · 吞江: the small fish in the cart rut. It once asked a man who came by for a ladle of water; he laughed and said, wait, I shall lead the western river here.
// It has waited until it was as big as this. The third of those who keep a pillar.
// What it asks: do not run after it. Under the sand nobody reaches it, it has to be fetched.
//   白沙  three dry veins of water lie in the sand. Through one and home (K, L), and that stretch turns to mud for a while: stand behind it, and let him plough into it.
//   幻海  a sea that is not there comes up, and he swims. He is thirsty: while he draws breath send his own bubbles into his mouth (J), or turn his bite cleanly.

import { inkPath, relic, rupture } from '../drawings/relics.js';
import { mark, ICE } from '../drawings/strikes.js';
import { chance, clamp, damp, E, hash, hyp, lerp, PI, rnd, sign } from '../util.js';
import { Batch, M, STRIDE } from '../batch.js';
import { phantomSea, wetSand } from '../dreams/ze/water.js';
import { paintCarp, tailAboveSand } from '../drawings/carp.js';
import { pearl } from '../drawings/marsh.js';
import { cutout } from '../drawings/cutout.js';
import { gapOf, joint } from '../gap.js';
import { Rule } from '../rules/rule.js';
import { Sent } from '../hazards.js';
import { Bubble, froth } from '../bubble.js';
import { Surge } from '../surge.js';
import { floorMark } from './ge.js';
import { Keeper, Pillar } from './pillar.js';

const N = {
  hp: 3900,
  need: 1e9,
  turn: [0.5],
  guard: {
    school: '湿泥',
    punishLimit: 0.34,
    rewardOnRetry: true,
    answer: '引鱼入泥',
    bank: 0.026,
    opening: 0.019,
    n: 3,
    through: 0.34,
    open: 3.4,
    worth: 1.3,
  },
  slit: 150, // home through the line on his belly. Once each time he lies there
  sunk: 2.12, // so long he is stuck, or chokes; every third time as long as guard.open says
  rest: [0.46, 0.35],
  vein: { x: [-420, 0, 420], half: 150, wet: 7, back: 7 },
  li: { wind: 0.95, d: 18, v: 1350 },
  yue: { wind: 1.1, d: 17, r: 165, wave: 9 },
  wei: { wind: 0.75, d: 14 },
  zhu: { wind: 0.7, d: 11, v: 760 },
  tun: { wind: 1.5, bite: 0.5, d: 18, pull: 235 },
  pao: { wind: 0.7, d: 11 },
  lang: { wind: 0.9, d: 15, h: 300 },
  bai: { wind: [0.7, 0.5], d: [13, 14] },
};
const SEG = 118, // from one of his joints to the next
  JOINTS = 5,
  HK = 0.29,
  UNDER = -190; // deep enough for nothing of him to be seen
const GOLD = [1, 0.76, 0.34, 1],
  WATER = [0.5, 0.86, 1, 1],
  VER = [1, 0.12, 0.05, 1],
  PALE = [1, 0.93, 0.78, 1];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TELL = [
  { k: [['K'], '穿过干水脉', ['L'], '归鞘，再站到湿泥后头'], big: '引他过来' },
  { k: [['guard'], '吸气的时候，把泡打进他嘴里'], big: '他渴' },
];

export class Fu extends Keeper {
  static is = {
    name: '鲋鱼王 · 吞江',
    ages: ['白沙', '幻海'],
    turn: N.turn,
    moves: {
      ...{ li: ['犁沙', '红'], yue: ['跃砸', '地'], wei: ['甩尾', '白'], zhu: ['沙珠', '弹'] },
      ...{ tun: ['吞江', '白', 2], pao: ['泡群', '弹', 2], lang: ['掀浪', '红', 2], bai: ['摆尾', '白', 2] },
    },
  };

  constructor(g, o) {
    super(g, { hp: N.hp, need: N.need, w: 66, h: 150, name: '鲋鱼王', ...o }, { ...N.guard, tell: TELL[0] });
    this.lock = o.lock || [this.x - 1060, this.x + 460];
    this.stage = this.lock;
    this.mid = (this.lock[0] + this.lock[1]) / 2;
    this.turns = N.turn;
    this.own = new Batch(26000);
    this.paintedBreak = true;
    this.px = this.x;
    this.py = UNDER - 40;
    this.ang = PI;
    this.spd = 0;
    this.path = [];
    this.lay(PI);
    this.jaw = 0;
    this.fl = 0;
    this.sea = 0; // how high the sea stands that is not there
    this.fin = 0; // of him under the sand only the fin shows
    this.season = 2;
    this.tail = 0; // his tail stands out of the sand by itself
    this.n = 0;
    this.swum = 0;
    this.st = 'intro';
    this.veins = g.rule(Veins).set(
      this,
      N.vein.x.map((x) => this.mid + x),
    );
    this.belly = gapOf(this, 0, 0, 0, 230);
    this.mast = new Mast(this.lock[1] - 190, 0);
    this.place();
    this.run(this.enter());
  }

  // ---- where he is
  get cy() {
    return this.y + this.h / 2;
  }

  get mouth() {
    // Keep the trained collision point even when the jaw changes painting.
    const c = Math.cos(this.ang),
      s = Math.sin(this.ang),
      u = 830 * HK,
      v = 110 * HK * 1.12 * (c >= 0 ? 1 : -1);
    return [this.px + c * u - s * v, this.py + s * u + c * v];
  }

  // on his belly there is a line as well, once he lies there
  get gap() {
    if (this.parting) return this.road;
    return this.open && this.lying && !this.over && !this.slit ? this.belly : null;
  }

  onThread(p) {
    if (super.onThread(p)) return true;
    this.g.sfx('perfect');
    this.fl = 0.05;
  }

  crossed(s) {
    super.crossed(s);
    if (s.gap === this.belly) s.hits.add(this);
  }

  onCut(n, lines, ins, gold, L = []) {
    if (this.open && this.lying && !this.slit && L.some((s) => s.gap === this.belly)) {
      this.slit = 1;
      this.whole = true;
      this.hurtBy(N.slit, this.g.seq);
      this.whole = false;
      this.g.sfx('jie', 5);
      this.scaleRip = { x: this.belly.x, y: this.belly.y, t: 0, f: this.lie?.f || 1 };
      if (this.over) return false;
    }
    return super.onCut(n, lines, ins, gold, L);
  }

  // his whole length, laid out straight from his head backwards
  lay(a) {
    this.path = Array.from({ length: 80 }, (_, i) => [this.px + Math.cos(a) * i * 11, this.py + Math.sin(a) * i * 11]);
  }

  // back[i]: his joints, one behind the other along the way he has come
  joints() {
    const J = [[this.px, this.py]];
    let i = 0,
      need = SEG * 0.62,
      acc = 0,
      prev = J[0];
    for (let k = 0; k <= JOINTS; k++) {
      while (i < this.path.length - 1) {
        const d = hyp(this.path[i][0] - prev[0], this.path[i][1] - prev[1]);
        if (acc + d >= need) break;
        acc += d;
        prev = this.path[i++];
      }
      const q = this.path[i],
        d = hyp(q[0] - prev[0], q[1] - prev[1]) || 1,
        u = clamp((need - acc) / d);
      J.push([lerp(prev[0], q[0], u), lerp(prev[1], q[1], u)]);
      need += SEG;
    }
    return J;
  }

  // what of him can be hit
  place() {
    const J = (this.J = this.joints());
    if (this.over && !this.parting) return;
    if (this.tail > 0.3) {
      Object.assign(this, { x: this.tx, y: 0, w: 40, h: 180, hidden: false });
      return;
    }
    if (this.lying) {
      const c = J[2];
      Object.assign(this, { x: c[0], y: Math.max(0, c[1] - 90), w: 150, h: 170, hidden: false });
      Object.assign(this.belly, { x: c[0], y: Math.max(82, c[1] - 14) });
      return;
    }
    const c = [lerp(J[0][0], J[1][0], 0.4), lerp(J[0][1], J[1][1], 0.4)];
    this.x = c[0];
    this.w = 76;
    this.h = 150;
    this.y = c[1] - 75;
    this.hidden = this.phase === 1 && this.py < -70;
  }

  // ---- how he moves
  fly(tx, ty, v, turn, dt) {
    const d = wrap(Math.atan2(ty - this.py, tx - this.px) - this.ang);
    this.ang = wrap(this.ang + clamp(d, -turn * dt, turn * dt));
    this.spd = damp(this.spd, v, 5, dt);
  }

  go(dt) {
    this.px += Math.cos(this.ang) * this.spd * dt;
    this.py += Math.sin(this.ang) * this.spd * dt;
  }

  // under the sand he is where he wants to be: nobody has seen how he got there
  *dive(x, a) {
    this.tick = (dt) => {
      this.fly(this.px + Math.cos(this.ang) * 200, UNDER - 220, 1050, 8, dt);
      if (this.py < 40 && this.py > UNDER && chance(dt * 40)) this.g.fx.dust(this.px, 0, 2, 0);
    };
    for (let i = 0; i < 50 && this.J.some((q) => q[1] > -60); i++) yield 0.02;
    this.tick = null;
    this.spd = 0;
    this.px = x;
    this.py = UNDER;
    this.ang = a;
    this.lay(a + PI);
    this.lying = false;
  }

  *enter() {
    const g = this.g,
      p = g.player,
      X = this.x;
    p.ctl = false;
    g.cam.look = [this.mid, 0.5];
    yield 0.6;
    g.sfx('whale');
    for (let i = 0; i < 8; i++) {
      g.fx.dust(X + rnd(-160, 160), 0, 7, 0);
      g.shake(4 + i);
      yield 0.09;
    }
    // it comes up out of the sand, only its head, and looks at her
    this.py = UNDER;
    this.ang = PI - 0.5;
    this.lay(-0.7);
    this.tick = (dt) => {
      this.py = damp(this.py, 128, 3.2, dt);
      this.jaw = 1;
    };
    g.sfx('roar');
    yield 1.4;
    this.jaw = 0;
    if (!g.tries) yield* this.talk(this.script.in);
    g.sfx('gong');
    g.ui.chapter('鲋鱼王', '吞江', 2600);
    yield 0.9;
    g.cam.look = null;
    p.ctl = true;
    this.st = 'fight';
    this.jaw = 0;
    yield* this.dive(X, PI);
    this.next(0.2);
  }

  next(w = 0.6) {
    this.halt();
    this.st = 'fight';
    this.move = null;
    this.heave = null;
    this.lying = false;
    this.run(this.phase === 1 ? this.think(w) : this.swim(w));
  }

  *do_(m) {
    this.force = null;
    this.move = this.last = m;
    yield* this[m]();
    this.move = null;
    this.next(this.by(N.rest));
  }

  // ---- 白沙
  *think(w) {
    if (this.rise(N.turn) === 2) return yield* this.flood();
    const g = this.g,
      p = g.player;
    if (!this.taught) {
      this.taught = 1;
      g.hintNow = TELL[0];
      g.after(7, () => g.hintNow === TELL[0] && (g.hintNow = null));
    }
    // between two blows his back goes by, half out of the sand
    const f = p.x > this.mid ? -1 : 1,
      x = clamp(p.x + f * 430, this.lock[0] + 80, this.lock[1] - 80);
    this.px = x + f * 60;
    this.py = UNDER;
    this.ang = f > 0 ? PI - 0.9 : 0.9;
    this.lay(this.ang + PI);
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      this.fly(p.x + f * 260, 70 + Math.sin(this.t * 3) * 16, this.py < 30 ? 620 : 190, this.py < 30 ? 9 : 5, dt);
      if (chance(dt * 22)) g.fx.dust(this.px + rnd(-50, 50), 0, 1, 0);
      this.jaw = Math.sin(this.t * 4) > 0.5 ? 1 : 0;
    };
    g.sfx('splash');
    while (t < w + 0.18) yield 0.03;
    yield* this.do_(this.force || this.choose());
  }

  get challengeWindow() {
    if (this.over || this.st !== 'fight') return false;
    return this.phase === 1 ? this.move === 'li' && !!(this.ridge || this.fin > 0.2) : !!(this.inhale || this.biting);
  }

  get guardCue() {
    if (this.phase === 1 && this.ridge && !this.ridge.locked && !this.ridge.bait && this.veins.nearest(this.g.player.x))
      return '站到泥后';
    return this.challengeCue || this.G.answer;
  }

  get challengeCue() {
    if (this.phase === 1) {
      if (this.ridge?.bait) return '鱼已对准湿泥';
      if (this.veins.list.some((q) => q.st === 'wet')) return '站到泥后';
      return '穿脉归鞘';
    }
    if (this.move === 'lang' || this.g.haz.some((wave) => wave.from === this && wave instanceof Surge && !wave.done))
      return '迎浪穿';
    if (this.move === 'bai') return '格开摆尾';
    if (this.biting || (this.move === 'tun' && this.g.combat.tells.get(this)?.melee)) return '格开合口';
    if (this.move === 'pao') return '留泡等吸气';
    if (!this.inhale) return '等鱼吸气';
  }

  choose() {
    if (this.g.challenge) {
      // The first tail can be parried and the beads turned. Only the
      // subsequent plough can plant him in the mud.
      const round = ['wei', 'zhu', 'li', 'yue', 'li'];
      return round[this.n++ % round.length];
    }
    // The leading fin lashes the bank once. There is still time for a
    // fresh patch of mud to catch the plough immediately afterwards.
    if (!this.last) return 'wei';
    // mud lies there: he does not know it
    if (this.veins.wet && this.last !== 'li') {
      const px = this.g.player.x,
        d = Math.abs(this.veins.nearest(px).x - px);
      // The plough is baited by waiting beyond the muddy patch.
      // If she kept running, leap at her once before the next pass.
      if (d > 465 && this.last !== 'yue') return 'yue';
      return 'li';
    }
    const L = ['li', 'zhu', 'yue', 'wei'];
    let m = L[this.n++ % 4];
    if (m === this.last) m = L[this.n++ % 4];
    return m;
  }

  // 犁沙: a ridge, a fin, and he is coming. Through mud he does not get
  *li() {
    const g = this.g,
      p = g.player,
      wet = this.veins.nearest(p.x),
      v = wet && Math.abs(wet.x - p.x) < 500 ? wet : null,
      [a, b] = this.lock;
    let f = v && Math.abs(p.x - v.x) > 30 ? sign(p.x - v.x) : p.x > this.mid ? 1 : -1;
    let x = clamp((v ? v.x : p.x) - f * 430, a + 60, b - 60);
    if (Math.abs(x - p.x) < 330) {
      f = p.x - a > b - p.x ? 1 : -1;
      x = f > 0 ? Math.max(a + 60, p.x - 620) : Math.min(b - 60, p.x + 620);
    }
    yield* this.dive(x, f > 0 ? 0 : PI);
    this.dir = f;
    // The fin picks a bank when he dives. Both the furrow and his
    // stopping point commit at the red flash. Moving back across the mud
    // before the flash can leave him short of it.
    const lane = (this.ridge = { x, t: 0, T: N.li.wind, end: x });
    // Keep the fin and the bank in a single shot even when she stands at
    // the far end. Release the look immediately when the charge starts.
    if (!g.cam.look && Math.abs(p.x - x) > g.r.halfW - 160) {
      lane.look = g.cam.look = [(p.x + x) / 2, 0.9];
    }
    this.tick = (dt) => {
      lane.t += dt;
      if (lane.look) lane.look[0] = (x + p.x) / 2;
      if (!lane.locked) {
        const wet = this.veins.nearest(p.x);
        const between = wet && (wet.x - x) * f > 70;
        // The far bank starts at the painted edge, not halfway through the
        // pool. Once the flash has committed, she is free to move again.
        const bank = g.tries >= 2 ? 90 : N.vein.half;
        lane.bait = between && (p.x - wet.x) * f >= bank ? wet : null;
        const reach = clamp((p.x - x) * f + (between ? 85 : 460), 135, 1200);
        // His fin commits at the red flash. If she is on the near bank,
        // stop in front of the wet ground; touching the lip is not a trap.
        const short = between && !lane.bait && g.tries < 2;
        const limit = short ? Math.max(0, (wet.x - x) * f - 95) : reach;
        lane.end = clamp(x + f * Math.min(reach, limit), a - 40, b + 40);
        lane.locked = lane.t >= lane.T - 0.34;
      }
      this.fin = clamp(lane.t * 1.8);
      this.px = x + Math.sin(this.t * 50) * 3;
      if (chance(dt * 50)) g.fx.dust(x + rnd(-50, 50), 0, 1, -f);
    };
    g.sfx('whale');
    yield* this.lead(N.li.wind, true);
    if (g.cam.look === lane.look) g.cam.look = null;
    this.ridge = null;
    g.sfx('roar');
    g.shake(8);
    const end = lane.end;
    let done = 0,
      over = 0;
    this.py = -34;
    this.lay(f > 0 ? PI : 0);
    this.tick = (dt) => {
      const o = this.px;
      this.px += f * N.li.v * dt;
      this.py = damp(this.py, -12, 8, dt);
      this.fin = 1;
      for (let i = 0; i < 2; i++) g.fx.dust(this.px + f * 30, 4, 2, -f);
      const m = this.veins.under(o, this.px);
      if (m && (lane.bait === m || g.tries >= 2)) return this.sink(m, f);
      if (!done && this.strike([this.px + f * 40, 62, 84, 66], N.li.d, true)) done = 1;
      if ((this.px - end) * f > 0) over = 1;
    };
    while (!over) yield 0.02;
    this.fin = 0;
    if (!lane.bait && this.veins.nearest(p.x) && !g.hintNow) {
      const h = (g.hintNow = { big: '鱼停在泥前', k: ['让湿泥隔在你和鱼鳍之间'] });
      g.after(2.4, () => g.hintNow === h && (g.hintNow = null));
    }
    yield* this.dive(this.px, this.ang);
    yield 0.25;
  }

  // he sticks. His belly is towards her
  sink(v, f) {
    const g = this.g;
    v.spend();
    this.fin = 0;
    this.lieDown(v.x, f);
    froth(g, v.x, 30, 8, [0.7, 0.6, 0.45, 1]);
    g.fx.dust(v.x, 0, 24, 0, [0.34, 0.24, 0.16, 0.9]);
    this.caught('陷住');
  }

  // on his side, half out of the ground
  lieDown(x, f) {
    this.lying = true;
    this.slit = 0;
    this.belly = gapOf(this, 0, 0, 0, 230);
    this.lie = { x, f };
    this.px = x + f * 200;
    this.py = 96;
    this.ang = f > 0 ? 0.42 : PI - 0.42;
    this.path = Array.from({ length: 80 }, (_, i) => {
      const u = i / 79;
      return [this.px - f * u * 760, 96 + Math.sin(u * PI * 0.9) * 26 - Math.pow(u, 2.2) * 210 * (1 - this.sea)];
    });
    this.place();
  }

  // worn out in some other way: down he goes all the same
  stagger(t) {
    if (!this.lying && !this.over)
      this.lieDown(clamp(this.px, this.lock[0] + 250, this.lock[1] - 250), Math.cos(this.ang) > 0 ? 1 : -1);
    super.stagger(t);
  }

  caught(word) {
    const g = this.g;
    if (this.over || this.open) return;
    // The water does the first harm. The belly is still hers to cut.
    this.advance(this.maxHp * (this.phase === 1 ? 0.052 : 0.064));
    this.wetted = false;
    this.vain = 0;
    this.shown = 1;
    this.left = Math.max(0, this.left - 1);
    if (g.hintNow === this.G.tell) g.hintNow = null;
    this.breach();
    // The last bubble can return from almost the full width of the arena.
    // Pay back only excess travel time, never delay the close-range opening.
    const distance = Math.abs(g.player.x - this.x);
    const travel = this.phase === 2 ? clamp((distance - 310) / 560, 0, 0.92) : 0;
    this.stagger((this.left ? N.sunk : N.guard.open) + travel);
    this.fl = 0;
    this.heave = { t: 0, sea: this.phase === 2 };
    // Keep the cause of the break beside the head and clear of the guard.
    const offset = sign(g.cam.x - this.x || this.lie.f) * 225;
    if (word) g.popAt(this.x + offset, 300, word, { size: 9, color: '#ffe3ae', glow: '0 0 22px #6a3a10', life: 900 });
  }

  // 跃砸: out of the sand in a bow, and down on the ring
  *yue() {
    const g = this.g,
      p = g.player,
      T = N.yue.wind,
      [a, b] = this.lock,
      f = p.x - a > b - p.x ? 1 : -1,
      x = clamp(p.x, a + 130, b - 130);
    yield* this.dive(clamp(x - f * 400, a - 60, b + 60), f > 0 ? 1.1 : PI - 1.1);
    const M_ = (this.mark = { x, r: N.yue.r, t: 0, T }),
      x0 = this.px,
      fly = 0.62;
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      M_.t = t;
      if (t < T - fly - 0.3 && Math.abs(p.x - M_.x) > 10) M_.x = clamp(damp(M_.x, p.x, 8, dt), a + 130, b - 130);
      const u = clamp((t - (T - fly)) / fly);
      if (u <= 0) {
        if (chance(dt * 40)) g.fx.dust(x0 + rnd(-40, 40), 0, 2, 0);
        return;
      }
      if (!this.out) {
        this.out = 1;
        g.sfx('splash');
        g.fx.dust(x0, 0, 16, 0);
      }
      const nx = lerp(x0, M_.x, u),
        ny = lerp(UNDER, 40, u) + Math.sin(u * PI) * 420;
      this.ang = Math.atan2(ny - this.py, nx - this.px || f);
      this.px = nx;
      this.py = ny;
      this.jaw = u > 0.4 ? 1 : 0;
    };
    yield* this.lead(T, true);
    this.out = 0;
    this.mark = null;
    this.jaw = 0;
    g.sfx('slam');
    g.sfx('beng');
    g.shake(20, 0, -16);
    g.fx.dust(M_.x, 0, 30, 0);
    g.fx.impact(M_.x, 0, 320, 0, 67);
    this.strike([M_.x, 60, N.yue.r - 16, 90], N.yue.d, true);
    for (const s of [1, -1]) g.wave(M_.x + s * 80, 0, s, N.yue.wave, 0.5);
    // flat on the sand for a moment
    this.spd = 0;
    this.tick = (dt) => {
      this.py = damp(this.py, 52, 10, dt);
      this.ang = wrap(this.ang + clamp(wrap((f > 0 ? 0.12 : PI - 0.12) - this.ang), -6 * dt, 6 * dt));
      this.px += f * 120 * dt;
    };
    yield 0.34;
    yield* this.dive(this.px, this.ang);
  }

  // 甩尾: only the tail, right beside her
  *wei() {
    const g = this.g,
      p = g.player,
      [a, b] = this.lock;
    yield* this.dive(p.x, PI / 2);
    this.py = UNDER - 500;
    const f = p.x > this.mid ? 1 : -1;
    this.f = f;
    this.tx = clamp(p.x - f * 175, a + 40, b - 40);
    let t = 0,
      done = 0;
    this.swing = 0;
    this.tick = (dt) => {
      t += dt;
      this.tail = damp(this.tail, 1, 9, dt);
      if (t < 0.32) this.tx = clamp(p.x - f * 175, a + 40, b - 40);
      if (chance(dt * 30)) g.fx.dust(this.tx + rnd(-40, 40), 0, 1, 0);
    };
    yield* this.white(N.wei.wind, 0.34, () => this.glintPoint());
    g.sfx('swing', 4);
    this.f = sign(p.x - this.tx || f);
    g.fx.slash({
      brush: 'foam',
      x: this.tx,
      y: 60,
      a0: this.f > 0 ? 2.2 : PI - 2.2,
      a1: this.f > 0 ? -0.5 : PI + 0.5,
      sq: 0.8,
      rin: 130,
      rout: 280,
      c: [1, 0.86, 0.6, 1],
      life: 0.24,
    });
    t = 0;
    this.tick = (dt) => {
      t += dt;
      this.swing = Math.min(1, t * 9);
      if (t < 0.14 && !done && this.strike([this.tx + this.f * 140, 90, 160, 76], N.wei.d, false)) done = 1;
    };
    yield 0.36;
    this.tick = (dt) => (this.tail = damp(this.tail, 0, 8, dt));
    yield 0.22;
    this.tail = 0;
    this.swing = 0;
  }

  // 沙珠: head out, and three of them
  *zhu() {
    const g = this.g,
      p = g.player,
      [a, b] = this.lock,
      f = p.x - a > b - p.x ? 1 : -1, // the way he looks
      x = clamp(p.x - f * 470, a + 60, b - 60);
    yield* this.dive(x, f > 0 ? 0.8 : PI - 0.8);
    this.tick = (dt) => {
      const m = this.mouth,
        w = Math.atan2(p.cy - m[1], p.x - m[0]);
      this.py = damp(this.py, 92, 8, dt);
      this.ang = wrap(this.ang + clamp(wrap(w - this.ang), -4 * dt, 4 * dt));
      this.path.forEach((q, i) => {
        q[0] = this.px - f * i * 5;
        q[1] = this.py - i * 9.5;
      });
      if (chance(dt * 30)) g.fx.dust(this.px + rnd(-60, 60), 0, 1, 0);
    };
    yield 0.12;
    this.jaw = 1;
    yield* this.lead(N.zhu.wind, false);
    this.spit();
    yield 0.42;
    this.jaw = 0;
    yield* this.dive(this.px, this.ang);
  }

  spit() {
    const g = this.g,
      p = g.player,
      [x, y] = this.mouth,
      u = Math.atan2(p.cy - y, p.x - x);
    g.sfx('splash');
    for (const i of [-1, 0, 1])
      g.haz.push(
        new Sent(this, x, y, Math.cos(u + i * 0.17) * N.zhu.v, Math.sin(u + i * 0.17) * N.zhu.v, N.zhu.d, {
          r: 42,
          life: 2,
          paint: (b, q) => bead(b, q),
        }),
      );
  }

  // his own, sent back. Down his throat while he draws breath it is another matter
  gotBack(q) {
    const g = this.g;
    if (this.over) return;
    if (!this.heave) this.fl = 0.08;
    // A bubble sent back during the inhale can arrive as his jaw closes.
    // Other bubbles from that breath cannot break a newly recovered guard.
    const bubble = q instanceof Bubble && q.breath === this.breachCount;
    if (bubble && ((this.inhale && (q.inBreath || this.g.tries >= 2)) || (this.g.challenge && q.inBreath))) {
      froth(g, ...this.mouth, 12);
      return this.choke();
    }
    g.sfx('hit');
    // Swatting bubbles before the inhale is safe, but does not chew through
    // a closed second act. Return credit pays out on the next real break.
    if (this.open || (q instanceof Bubble && (!bubble || g.challenge))) return this.bladeDamage(24, false);
    this.advance(24);
  }

  // ---- 幻海
  *flood() {
    const g = this.g;
    this.phase = 2;
    this.left = N.guard.n;
    this.G = { ...this.G, school: '吞江', answer: '吸气返泡', tell: TELL[1] };
    if (g.hintNow === TELL[0]) g.hintNow = null;
    this.veins.over = true;
    this.off = false;
    this.season = 3;
    this.rising = 1;
    yield* this.dive(this.mid, PI / 2);
    this.bark(this.script.p2);
    g.sfx('whale');
    g.sfx('wind');
    g.shake(12);
    yield 0.9;
    this.tick = (dt) => {
      this.fly(this.mid, 700, 620, 3, dt);
      this.jaw = 1;
    };
    g.sfx('roar');
    yield 0.8;
    this.jaw = 0;
    this.next(0.32);
  }

  *swim(w) {
    const p = this.g.player,
      f = p.x > this.mid ? -1 : 1;
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      const a = this.t * 0.9;
      this.fly(
        clamp(p.x + f * 300 + Math.cos(a) * 170, this.lock[0] + 120, this.lock[1] - 120),
        190 + Math.sin(a * 1.7) * 90,
        330,
        3.4,
        dt,
      );
    };
    while (t < w + 0.15) yield 0.03;
    const waves = this.g.challenge
      ? ['lang', 'bai', 'pao', 'tun', 'bai', 'pao', 'tun']
      : ['lang', 'pao', 'tun', 'bai', 'pao', 'tun'];
    yield* this.do_(this.force || waves[this.swum++ % waves.length]);
  }

  // he goes and stands d away from her, at this height, looking at her
  *stand(d, y, T = 1.03) {
    const p = this.g.player,
      [a, b] = this.lock,
      f = p.x - a > b - p.x ? 1 : -1;
    this.dir = f;
    for (let t = 0; t < T; t += 0.02) {
      const x = clamp(p.x - f * d, a + 90, b - 90),
        far = hyp(x - this.px, y - this.py);
      this.tick = (dt) => {
        if (far > 130) this.fly(x, y, 1060, 8, dt);
        else this.hover(x, y, f, dt);
      };
      if (far < 70 && Math.abs(wrap(this.ang - (f > 0 ? 0 : PI))) < 0.4) break;
      yield 0.02;
    }
    this.tick = (dt) => this.hover(clamp(this.px, a + 90, b - 90), y, f, dt);
    return f;
  }

  hover(x, y, f, dt) {
    const p = this.g.player,
      w = Math.atan2(p.cy + 30 - this.py, p.x - this.px),
      to = Math.abs(wrap(w - (f > 0 ? 0 : PI))) < 0.6 ? w : f > 0 ? 0 : PI;
    this.spd = damp(this.spd, 0, 12, dt);
    this.px = damp(this.px, x, 5, dt);
    this.py = damp(this.py, y + Math.sin(this.t * 2.4) * 6, 5, dt);
    this.ang = wrap(this.ang + clamp(wrap(to - this.ang), -6 * dt, 6 * dt));
    // the rest of him drifts up behind his head
    this.path.forEach((q, i) => {
      const u = i / 79;
      q[0] = damp(q[0], this.px - f * u * 720, 5, dt);
      q[1] = damp(q[1], this.py + Math.sin(u * 5 - this.t * 2.6) * 60 * u + u * 60, 5, dt);
    });
    this.held = true;
  }

  *pao() {
    const g = this.g,
      f = yield* this.stand(470, 200);
    this.jaw = 1;
    yield* this.lead(N.pao.wind, false);
    g.sfx('splash');
    const [x, y] = this.mouth;
    // The second school curls in from both banks. No extra bubble
    // launches at the player on the first demonstration.
    const n = this.breachCount >= 3 && !this.relief ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) * 0.5) * (n === 7 ? 0.37 : 0.42);
      g.haz.push(
        new Bubble(this, x + f * i * 4, y, {
          a: f > 0 ? u : PI - u,
          wait: 0.5 + (i % 3) * 0.55 + (n === 7 && (i === 0 || i === 6) ? 0.54 : 0),
          v: 165,
          life: 9,
          r: 33,
          breath: this.breachCount,
          dmg: N.pao.d,
          turn: 2.2,
        }),
      );
    }
    yield 0.6;
    this.jaw = 0;
  }

  // 吞江: he draws everything towards him, and shuts his mouth
  *tun() {
    const g = this.g,
      p = g.player,
      B = N.tun,
      f = yield* this.stand(450, 128);
    if (!this.told) {
      this.told = 1;
      g.hintNow = TELL[1];
      g.after(7, () => g.hintNow === TELL[1] && (g.hintNow = null));
    }
    this.jaw = 1;
    this.inhale = 0.01;
    g.sfx('wind');
    const [a, b] = this.lock;
    this.tick = (dt) => {
      this.inhale += dt;
      this.hover(this.px, 128, f, dt);
      const [mx, my] = this.mouth,
        d = Math.abs(mx - p.x);
      // Draw the outer bubbles down the actual current. Near her blade
      // they keep their own trajectory, and only a real J can turn one.
      for (const q of g.haz) {
        if (q.from !== this || !(q instanceof Bubble) || q.back || q.gone || q.t < q.wait) continue;
        const pull = clamp(this.inhale * 2) * clamp((hyp(q.x - p.x, q.y - p.cy) - 118) / 180);
        q.x += clamp(mx - q.x, -450, 450) * pull * dt * 0.19;
        q.y += clamp(my - q.y, -270, 270) * pull * dt * 0.42;
      }
      if (p.ctl && p.st !== 'dash' && p.st !== 'sheath' && d > 70 && d < 900)
        p.x = clamp(p.x + sign(mx - p.x) * B.pull * clamp(this.inhale * 2) * dt, a + 20, b - 20);
      if (chance(dt * 60)) {
        const X = mx + f * rnd(220, 620),
          Y = rnd(10, 330);
        g.fx.add({
          x: X,
          y: Y,
          vx: ((mx - X) / 0.5) * 0.9,
          vy: ((my - Y) / 0.5) * 0.9,
          drag: 0,
          life: 0.5,
          size: rnd(4, 11),
          paint: pearl,
        });
      }
    };
    yield B.wind;
    g.sfx('wind');
    yield* this.white(B.bite, 0.34, () => this.glintPoint());
    this.inhale = 0;
    g.sfx('snip');
    g.sfx('slam');
    let t = 0,
      done = 0;
    this.jaw = 0;
    this.biting = true;
    this.spd = 0;
    this.tick = (dt) => {
      t += dt;
      const v = t < 0.2 ? 1500 : 0;
      this.px = clamp(this.px + f * v * dt, a + 60, b - 60);
      if (t < 0.22 && !done) done = this.strike([this.mouth[0] - f * 20, 100, 104, 100], B.d, false);
    };
    yield 0.36;
    this.biting = false;
    yield 0.24;
  }

  choke() {
    const g = this.g;
    this.inhale = 0;
    this.biting = false;
    g.sfx('beng');
    g.shake(14);
    const f = Math.cos(this.ang) > 0 ? 1 : -1;
    this.lieDown(clamp(this.px - f * 130, this.lock[0] + 250, this.lock[1] - 250), f);
    this.caught('呛住');
  }

  onParry(p, fine) {
    if (this.over || this.st === 'stun') return;
    if (this.biting && (fine || (this.g.challenge && this.g.tries >= 3))) {
      this.whole = true;
      this.hurtBy(52);
      this.whole = false;
      if (!this.over) this.choke();
      return;
    }
    this.whole = true;
    this.bladeDamage(fine ? 40 : 9);
    this.whole = false;
    this.fl = 0.08;
    if (this.over || !fine) return;
    this.halt();
    this.onBreak();
    this.st = 'fight';
    this.run(this.recoil(sign(this.x - p.x || 1)));
  }

  // thrown back, mouth open
  *recoil(f) {
    this.tail = 0;
    if (this.py < 0) {
      this.px = clamp(this.x + f * 80, this.lock[0] + 80, this.lock[1] - 80);
      this.py = 20;
      this.ang = f > 0 ? PI - 0.6 : 0.6;
      this.lay(this.ang + PI);
    }
    this.jaw = 1;
    this.tick = (dt) => {
      this.px = clamp(this.px + f * 200 * dt, this.lock[0] + 60, this.lock[1] - 60);
      this.py = damp(this.py, 120, 5, dt);
      this.spd = 0;
    };
    yield 0.62;
    this.jaw = 0;
    this.next(0.26);
  }

  // 掀浪: one wave, higher than she can jump
  *lang() {
    const g = this.g,
      p = g.player,
      f = yield* this.stand(520, 300);
    g.sfx('whale');
    this.tick = (dt) => {
      this.hover(this.px, 380, f, dt);
      this.jaw = 1;
    };
    yield N.lang.wind - 0.36;
    const crest = (dir, after) => {
      // At a wall the returning wave may have no visible runway.
      // Send it back from open water with the same readable travel time.
      if ((dir > 0 ? p.x - this.lock[0] : this.lock[1] - p.x) < 331) dir = -dir;
      const x = clamp(p.x - dir * 560, this.lock[0] - 98, this.lock[1] + 98);
      const q = new Surge(this, x, 0, dir, {
        h: N.lang.h,
        w: 42,
        dmg: N.lang.d,
        v: Math.max(620, Math.abs(p.x - x) / 0.56),
        wait: after ? 0.26 : 0.04,
      });
      g.haz.push(q);
      g.sfx('wind');
      return q;
    };
    const first = crest(f, false);
    yield 0.81;
    for (let i = 0; i < 25 && !first.done && g.haz.includes(first); i++) yield 0.02;
    // Going through the wave *towards* the fish cuts its undertow.
    // The return crest is announced on the opposite bank, never on her.
    if (!first.met && !this.relief && !p.dead && (this.g.challenge || this.swum > 1)) {
      this.backwash = crest(-f, true);
      yield 0.91;
      this.backwash = null;
    }
    this.jaw = 0;
  }

  // 摆尾: he turns, and it comes twice
  *bai() {
    const g = this.g,
      p = g.player,
      B = N.bai;
    yield* this.stand(330, 175);
    for (const i of [0, 1]) {
      const f = sign(p.x - this.px || 1);
      this.wag = { t: 0, T: B.wind[i], s: i ? -1 : 1 };
      const y = 150;
      this.tick = (dt) => {
        this.wag && (this.wag.t += dt);
        this.hover(clamp(p.x - f * 250, this.lock[0] + 70, this.lock[1] - 70), y, f, dt);
      };
      yield* this.white(B.wind[i], 0.34, () => this.glintPoint());
      g.sfx('swing', 4);
      this.wag = null;
      g.fx.slash({
        brush: 'foam',
        x: this.px,
        y: this.py,
        a0: f > 0 ? 2.3 : PI - 2.3,
        a1: f > 0 ? -1.1 : PI + 1.1,
        sq: 0.7 * (i ? -1 : 1),
        rin: 170,
        rout: 340,
        c: [1, 0.86, 0.6, 1],
        life: 0.24,
      });
      const m = this.px;
      let t = 0,
        done = 0;
      this.tick = (dt) => {
        t += dt;
        this.px = m + f * 90 * Math.sin(Math.min(1, t * 6) * PI);
        if (t < 0.14 && !done && this.strike([m + f * 190, 100, 200, 92], B.d[i], false)) done = 1;
      };
      yield 0.16;
    }
    yield 0.6;
  }

  // ---- hurt
  glintPoint() {
    return this.tail > 0.3 ? [this.tx, 190] : this.fin > 0.3 ? [this.px, 90] : this.mouth;
  }

  glintJaw(red, lead) {
    const at = () => this.glintPoint();
    this.g.combat.signal(this, red, lead, at);
    const q = at();
    this.g.sfx('glint');
    this.g.fx.glint(q[0], q[1], red ? VER : PALE, 1.8, true);
  }

  onHit(a) {
    this.fl = 0.06;
    return super.onHit(a);
  }

  onBreak() {
    if (this.ridge?.look && this.ridge.look === this.g.cam.look) this.g.cam.look = null;
    this.mark = this.ridge = this.wag = this.heave = this.backwash = null;
    this.fin = this.tail = this.swing = this.inhale = this.out = 0;
    this.biting = false;
    this.jaw = 0;
    this.spd = 0;
  }

  update(dt) {
    this.base(dt);
    if (this.scaleRip && (this.scaleRip.t += dt) > 0.62) this.scaleRip = null;
    this.fl = Math.max(0, this.fl - dt);
    this.held = false;
    const o = [this.px, this.py],
      path = this.path;
    if (this.st === 'stun') {
      this.stunT -= dt;
      this.jaw = Math.sin(this.t * 6) > 0 ? 1 : 0;
      if (this.phase === 1 && this.due(N.turn) === 2) this.stunT = Math.min(this.stunT, 0.3); // he does not wait any longer
      if (this.lie) this.py = 96 + Math.sin(this.t * 5) * 5;
      if (this.heave) this.buck(dt);
      if (this.stunT <= 0) {
        if (!this.left) this.recover();
        this.next(0.2);
      }
    } else {
      this.drive(dt);
      this.go(dt);
    }
    // lay() starts a fresh spine under the sand. Joining it to the old
    // head would fold the body back above the surface during the dive.
    if (
      this.path === path &&
      this.st !== 'stun' &&
      !this.held &&
      !this.lying &&
      hyp(this.px - o[0], this.py - o[1]) > 0.5
    ) {
      this.path.unshift(o);
      if (this.path.length > 170) this.path.length = 170;
    }
    this.f = this.tail > 0.3 ? this.f : Math.cos(this.ang) >= 0 ? 1 : -1;
    this.sea = damp(this.sea, this.rising ? 1 : 0, this.rising ? 1.3 : 0.9, dt);
    this.mast.step(dt);
    if (this.drop) this.drop.t += dt;
    this.place();
  }

  // Head stops first. The bend runs back through the spine as the tail
  // lifts, then falls away. place() uses these same joints for the belly.
  buck(dt) {
    const { f, x } = this.lie,
      q = this.heave;
    q.t += dt;
    const t = clamp(q.t / 0.78),
      wave = Math.sin(t * PI * 2) * (1 - t);
    this.px = x + f * (200 + wave * (q.sea ? -46 : 34));
    this.py += 44 * wave;
    const angle = 0.42 + (q.sea ? 0.36 : -0.29) * wave;
    this.ang = f > 0 ? angle : PI - angle;
    if (q.t < 0.32) this.jaw = 1;
    for (let i = 0; i < this.path.length; i++) {
      const u = i / (this.path.length - 1),
        k = clamp(t * 1.7 - u * 0.7);
      this.path[i][1] =
        96 +
        Math.sin(u * PI * 0.9) * 26 -
        Math.pow(u, 2.2) * 210 * (1 - this.sea) +
        Math.sin(k * PI * 2) * (1 - k) * (30 + 90 * u);
    }
    if (t === 1) this.heave = null;
  }

  // ---- down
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
    g.hintNow = null;
    this.veins.over = true;
    g.slow = 1.4;
    g.stop(0.24);
    g.shake(20);
    g.sfx('gong');
    this.run(this.ebb());
  }

  // the sea goes out as quietly as it came. A mast is left standing
  *ebb() {
    const g = this.g,
      p = g.player,
      C = this.mast;
    p.ctl = false;
    this.rising = 0;
    this.season = 2;
    const x = clamp(this.px, this.lock[0] + 330, C.x - 560);
    g.cam.look = [x, 0.6];
    g.sfx('whale');
    this.lying = false;
    let t = 0;
    const a = [this.px, this.py];
    this.tick = (dt) => {
      t += dt;
      const u = E.io(clamp(t / 1.3));
      this.px = lerp(a[0], x + 200, u);
      this.py = lerp(a[1], 92, u);
      this.ang = wrap(this.ang + clamp(wrap(0.5 - this.ang), -2.6 * dt, 2.6 * dt));
      this.held = true;
      this.path.forEach((q, i) => {
        const v = i / 79;
        q[0] = damp(q[0], this.px - v * 700, 6, dt);
        q[1] = damp(q[1], 76 - Math.min(1, v) * 30 + Math.sin(v * 4) * 8, 6, dt);
      });
    };
    yield 1.5;
    g.shake(8, 0, -6);
    g.fx.dust(this.px - 200, 0, 26, 0);
    this.tick = null;
    this.path.length = 80;
    yield 0.7;
    C.up = 1;
    g.cam.look = [C.x - 200, 0.75];
    g.sfx('wood');
    yield 1.1;
    yield* this.part(
      180,
      [C.x - 240, 0.35],
      (q) => {
        q.x = C.x;
        q.y = 82;
      },
      { k: [['K'], '穿过桅杆上的金缝'] },
    );
  }

  *apart() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    this.broken();
    g.slow = 1.2;
    g.sfx('beng');
    g.sfx('slam');
    g.shake(24);
    this.mast.fall(g, 82);
    // Each drop has a short approach. The old musical contacts stay at
    // 1.60, 2.50 and 3.20 s, and the downpour still starts at 3.65 s.
    let gap = 1.6;
    for (const [x, next] of [
      [30, 0.9],
      [-60, 0.7],
      [80, 0.45],
    ]) {
      yield gap - 0.25;
      this.drop = { x: this.px + x, y: this.py + 104 + x * 0.45, t: 0 };
      yield 0.25;
      if (x === 30) g.cam.look = [this.px - 40, 0.8];
      g.sfx('drip');
      gap = next;
    }
    yield gap;
    this.drop = null;
    // Both skies are the same wet salt flat. Do not pass through the blue
    // sea between them a second time when the real rain starts.
    this.snap = true;
    this.season = 4;
    this.rain = 1;
    g.sfx('splash');
    this.jaw = 0;
    p.f = sign(this.px - p.x || -1);
    yield 1.2;
    yield* this.talk(this.script.out.slice(0, 7));
    // it opens its mouth to the rain
    this.tick = (dt) => {
      this.jaw = 1;
      this.ang = wrap(this.ang + clamp(wrap(1.05 - this.ang), -0.7 * dt, 0.7 * dt));
    };
    g.sfx('whale');
    yield 1.4;
    yield* this.talk(this.script.out.slice(7));
    yield 0.4;
    g.cam.look = null;
    p.ctl = true;
    g.stage.cleared('walk');
  }

  // Once harmless, he belongs to the landscape. The rain pass can then
  // sample this very pose in the wet sand, right down to the moving jaw.
  backdrop(r, env) {
    if (this.rain && this.g.beats) r.tris(this.own, env);
  }

  // ---- how he looks
  draw(b) {
    this.veins.under_(b);
    this.mast.draw(b);
    if (this.tail > 0.02) this.standing(b);
    if (this.st === 'intro' && this.py < UNDER) return;
    const o = this.own;
    o.reset();
    paintCarp(o, this);
    sift(o);
    if (!this.rain || !this.g.beats) this.paint(b);
    if (this.drop) raindrop(b, this.drop);
    if (!this.over) this.drawCurrent(b);
    const fin = this.fin * (1 - clamp((this.py + 100) / 85));
    if (fin > 0.02) cutout(b, 'delta', 'carp.fin', this.px - 48 * this.f, 52 * fin, -196 * this.f, 116 * fin);
  }

  drawCurrent(b) {
    const f = this.dir;
    if (this.ridge) {
      const q = this.ridge,
        k = clamp(q.t / q.T);
      cutout(b, 'delta', 'water.spray', this.px - 48 * f, 22 * k, -f * (132 + 110 * k), 64 * k, {
        tint: [1.03, 0.76, 0.45, 1],
        alpha: 0.68 * k,
      });
      if (q.bait) {
        const phase = (this.t * 2) % 1;
        cutout(
          b,
          'delta',
          'water.swell',
          q.bait.x - f * (1 - phase) * 48,
          11 + 8 * phase,
          f * (170 + 120 * phase),
          33 + 16 * phase,
          { alpha: 0.85 * Math.sin(PI * phase) },
        );
      }
    }
    if (this.inhale) {
      const [x, y] = this.mouth;
      const strength = clamp(this.inhale * 3);
      for (let i = 0; i < 4; i++) {
        const u = (this.inhale * 1.2 + i * 0.25) % 1,
          v = 1 - u;
        const side = i % 2 ? 1 : -1,
          dx = 440 * v * v,
          dy = side * 118 * v + Math.sin(7 * u) * 21 * v;
        cutout(b, 'delta', 'water.wing', x + f * dx, y + dy, f * (32 + 112 * v), 18 + v * 24, {
          alpha: Math.sin(PI * u) * 0.6 * strength,
          angle: side * f * (0.25 + u * 0.26),
        });
      }
    }
    if (this.heave) {
      const { t, sea } = this.heave,
        { f, x } = this.lie;
      const u = clamp(t / 0.78),
        a = clamp(8 * u) * (1 - u);
      for (const s of [-1, 1]) {
        const w = u * (1.05 - 0.4 * u);
        cutout(
          b,
          'delta',
          'water.spray',
          x + s * (135 + 180 * w),
          24 + 78 * Math.sin(PI * w),
          s * (160 + 210 * w),
          75 + 125 * Math.sin(PI * w),
          { alpha: a, tint: sea ? [0.64, 1, 1, 1] : [0.8, 0.88, 0.74, 1], angle: s * w * 0.35 },
        );
      }
      if (sea) {
        const [mx, my] = this.mouth;
        for (let i = 0; i < 6; i++) {
          const d = (i + 1) / 6;
          pearl(b, mx + f * (40 + 170 * d) * u, my + u * (250 + 100 * Math.sin(i * 3.2)) - 170 * u * u, 5 + 12 * d, a);
        }
      }
    }
  }

  standing(b) {
    const o = this.own;
    o.reset();
    tailAboveSand(o, this);
    sift(o);
    this.paint(b);
  }

  overlay(b) {
    if (this.scaleRip) {
      const { x, y, t, f } = this.scaleRip;
      rupture(b, x, y, 199, t / 0.49, f, 'jade');
      relic(
        b,
        'carp',
        x + f * 169 * t,
        y + 235 * t - 301 * t * t,
        f * 146,
        114,
        0.56 * f * (1 - t * 3),
        0.9 * clamp(1 - t / 0.62),
        0.16,
      );
    }
    for (const q of this.g.haz)
      if (q.from === this && q instanceof Surge && !q.met) {
        const a = clamp(q.t * 7) * (q.down ? clamp(1 - q.down * 3) : 1);
        relic(b, 'wave', q.x - 127 * q.dir, q.y + 118, 313 * q.dir, 274, 0.067 * q.dir, 0.76 * a, 0.1);
      }
    if (this.mark) floorMark(b, this.mark, 0);
    if (this.ridge) {
      const k = clamp(this.ridge.t / this.ridge.T);
      inkPath(b, this.px, 26, this.ridge.end + this.dir * 124, 26, k, true);
    }
    if (this.parting)
      this.mast.line(
        b,
        this.road,
        this.g.player.seams.some((s) => s.gap === this.road),
        this.t,
        this.g.env ? this.g.env.ink : 0,
      );
    if (this.over) return;
    this.ring(b);
    if (this.gap === this.belly)
      joint(
        b,
        this.belly,
        0.5,
        0.4,
        this.g.player.seams.some((s) => s.gap === this.belly),
        this.t,
        this.g.env ? this.g.env.ink : 0,
      );
    if (!this.hidden && !this.open) this.pips(b, this.x, Math.min(this.y + this.h + 70, 520), 1.6);
  }
}

function raindrop(b, q) {
  const { x, y, t } = q;
  if (t < 0.25) {
    const f = t / 0.25,
      a = x + 17 * (1 - f),
      z = y + (1 - f * f) * 390;
    b.tube(
      [
        [a + 1.8, z + 26],
        [a, z],
      ],
      [0.24, 1.54],
      [0.65, 0.84, 0.89, 0.78],
      M.GLOW,
      0.38,
      0,
    );
    pearl(b, a, z, 6, 1);
    b.glow(a, z, 13, WATER, 0.45);
  } else if (t < 0.64) {
    const k = (t - 0.25) / 0.39,
      H = 11 + 21 * Math.sin(k * PI);
    cutout(b, 'delta', 'water.spray', x, y + H * 0.42, 28 + 52 * k, H, { alpha: 1 - k * k });
  }
}

// what is under the sand does not show: it is pressed flat against the ground, where nobody sees it
function sift(o) {
  for (let i = 0; i < o.n * STRIDE; i += STRIDE) {
    o.d[i + 9] *= clamp((o.d[i + 1] + 8) / 18);
    if (o.d[i + 1] < -8) o.d[i + 1] = -8;
  }
}

function bead(b, q) {
  const c = q.back ? [0.4, 0.95, 1, 1] : [0.98, 0.86, 0.6, 1];

  b.seam(q.x - q.vx * 0.06, q.y - q.vy * 0.06, q.x, q.y, 8, [c[0], c[1], c[2], 0.6], M.TRACE, 0.3);
  mark(b, 'sand', q.x, q.y, 43, 43, q.t * 0.65, 1, q.back ? 0.4 : 0.18, q.back ? ICE : null);
}

// ---- 干水脉: where there was water once. Through one and home, and there is some again, for a little while
export class Veins extends Rule {
  constructor(g, level) {
    super(g, level);
    this.list = [];
  }

  set(o, X) {
    this.o = o;
    this.over = false;
    this.list = X.map((x) => new Vein(this, x));
    return this;
  }

  get on() {
    return this.o && !this.over && !this.o.over && this.o.st !== 'intro';
  }

  // The drawing and the collision use the same lifetime. A vein opened
  // at the first fin must still be visible through the extra attack.
  get wetTime() {
    return N.vein.wet + (this.g.challenge ? 2.5 + Math.min(this.g.tries, 4) * 0.45 : 0);
  }

  get wet() {
    return this.list.some((v) => v.st === 'wet' && v.t < this.wetTime - 2.4);
  }

  nearest(x) {
    return this.list.filter((v) => v.st === 'wet').sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
  }

  // the mud he has just come into
  under(x0, x1) {
    return this.list.find((v) => v.st === 'wet' && v.x >= Math.min(x0, x1) - 70 && v.x <= Math.max(x0, x1) + 70);
  }

  gaps(list) {
    if (this.on) for (const v of this.list) if (v.st === 'dry') list.push(v.gap);
  }

  sheath(seams) {
    const L = this.list.filter((v) => v.st === 'dry' && seams.some((s) => s.gap === v.gap));
    return this.on && L.length ? L : null;
  }

  click(seq, L) {
    if (!L || !this.on) return;
    for (const v of L) {
      if (v.st !== 'dry') continue;
      v.open();
      // Pay once for bringing water to the scales. Flooding more lanes
      // gives a choice of cover but cannot replace baiting the charge.
      if (!this.o.wetted && !this.o.open) {
        this.o.wetted = true;
        this.o.advance(this.o.maxHp * 0.021);
      }
    }
  }

  step(dt) {
    if (!this.o) return;
    for (const v of this.list) v.t += dt;
    const wet = this.wetTime;
    if (this.o.move === 'li') for (const v of this.list) if (v.st === 'wet') v.t = Math.min(v.t, wet - 0.7);
    for (const v of this.list) if (v.st === 'wet' && v.t > wet) v.spend();
    if (this.list.some((v) => v.st !== 'gone')) return;
    if (Math.min(...this.list.map((v) => v.t)) < N.vein.back) return;
    const v = this.list.slice().sort((a, b) => b.t - a.t)[0];
    v.st = 'dry';
    v.t = 0;
    this.g.sfx('open');
  }

  waterLayer(r) {
    if (!this.o || this.g.bossFoe !== this.o) return;
    if (!this.over)
      for (const v of this.list) {
        if (v.st === 'wet') wetSand(r, v.x, 2, N.vein.half * 1.03, 37, v.coverage, v.t);
      }
    phantomSea(r, this.o);
  }

  under_(b) {
    if (!this.over) for (const v of this.list) v.draw(b, this.on);
  }

  overlay(b) {
    if (!this.on) return;
    const p = this.g.player,
      ink = this.g.env ? this.g.env.ink : 0;
    for (const v of this.list)
      if (v.st === 'dry')
        joint(
          b,
          v.gap,
          clamp(1 - Math.abs(p.x - v.x) / 420),
          0.1,
          p.seams.some((s) => s.gap === v.gap),
          v.t,
          ink,
        );
  }
}

class Vein {
  constructor(R, x) {
    Object.assign(this, { R, x, st: 'dry', t: 0 });
    this.gap = gapOf(this, x, 84, 0, 210);
  }

  onThread() {
    this.R.g.sfx('perfect');
  }

  open() {
    const g = this.R.g;
    this.st = 'wet';
    this.t = 0;
    g.sfx('splash');
    for (const s of [-1, 0, 1]) g.fx.spark(this.x + s * 80, 6, PI / 2, 10, [0.6, 0.92, 1, 1], 620, 0.9);
    g.fx.ring(this.x, 10, 190, WATER, 1.4, 0.45, 0.25);
  }

  spend() {
    this.st = 'gone';
    this.t = 0;
  }

  get coverage() {
    return clamp(this.t * 3) * clamp((this.R.wetTime - this.t) * 1.5);
  }

  draw(b, on) {
    const { x, st, t } = this,
      h = N.vein.half;
    if (st === 'wet') {
      const k = this.coverage,
        foam = clamp(1 - t * 0.96);
      cutout(b, 'delta', 'carp.pool', x, -6, h * 2.32, 47, { alpha: k * 0.38 });
      cutout(b, 'delta', 'water.swell', x, 3 + foam * 4, 270, 17 + foam * 18, { alpha: k * (0.41 + 0.47 * foam) });
      for (const s of [-1, 1]) {
        if (t < 0.86)
          cutout(b, 'delta', 'water.spray', x + s * (55 + t * 61), 13 + 18 * foam, 102 * s, 35 + 37 * foam, {
            alpha: k * foam,
          });
      }
      return;
    }
    // a dry bed, with a thread of gold in it as long as there is anything left
    const a = st === 'dry' ? 1 : 0.35,
      P = Array.from({ length: 9 }, (_, i) => [x - h + (i / 8) * h * 2, -2 + (hash(x + i) - 0.5) * 9]);
    b.tube(
      P,
      P.map((_, i) => 9 * Math.sin((i / 8) * PI) + 2),
      [0.26, 0.16, 0.1, 0.9],
      M.BODY,
      0,
      0,
    );
    cutout(b, 'delta', 'carp.vein', x, -3, h * 2.1, 32, { alpha: a });
    if (st === 'dry' && on)
      for (let i = 0; i < 8; i++) b.seam(...P[i], ...P[i + 1], 6, [1, 0.74, 0.3, 0.85 * a], M.SEAM, 0.7, 1, i);
  }
}

// a ship's mast of white bone, aslant out of the sand
class Mast extends Pillar {
  constructor(x, y) {
    super(x, y, 720);
  }

  put(b, alpha) {
    cutout(b, 'delta', 'lock.mast', this.x + 68, this.y + 340, 338, 821, { angle: -0.234, alpha });
  }
}
