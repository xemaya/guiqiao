// 鲋鱼王 · 吞江: the small fish in the cart rut. It once asked a man who came by for a ladle of water; he laughed and said, wait, I shall lead the western river here.
// It has waited until it was as big as this. The third of those who keep a pillar.
// What it asks: do not run after it. Under the sand nobody reaches it, it has to be fetched.
//   白沙  three dry veins of water lie in the sand. Through one and home (K, L), and that stretch turns to mud for a while: stand behind it, and let him plough into it.
//   幻海  a sea that is not there comes up, and he swims. He is thirsty: while he draws breath send his own bubbles into his mouth (J), or turn his bite cleanly.
import { chance, clamp, damp, E, hash, hex, hyp, lerp, PI, rnd, sign } from '../util.js';
import { Batch, M, STRIDE } from '../batch.js';
import { stamp, ribbon, frameOf } from '../figure.js';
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
  guard: { n: 3, through: 0.34, open: 5, worth: 1.3 },
  slit: 150, // home through the line on his belly. Once each time he lies there
  sunk: 3, // so long he is stuck, or chokes; every third time as long as guard.open says
  rest: [0.95, 0.8],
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
const MUD = [1.02, 0.86, 0.58, 1],
  GOLD = [1, 0.76, 0.34, 1],
  FIN = [0.62, 0.24, 0.1, 0.9],
  WET = hex(0x4c3a2a),
  WATER = [0.5, 0.86, 1, 1],
  VER = [1, 0.12, 0.05, 1],
  PALE = [1, 0.93, 0.78, 1],
  BONE = hex(0xe6dcc4),
  SHADE = hex(0x8a7a60);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TELL = [
  { k: [['K'], '穿过干水脉', ['L'], '归鞘，再站到湿泥后头'], big: '引他过来' },
  { k: [['J'], '吸气的时候，把泡打进他嘴里'], big: '他渴' },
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
    return this.hd(870, 330);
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
    if (!this.parting && !this.slit && L.some((s) => s.gap === this.belly)) {
      this.slit = 1;
      this.whole = true;
      this.hurtBy(N.slit);
      this.whole = false;
      this.g.sfx('jie', 5);
      this.g.fx.ring(this.belly.x, this.belly.y, 220, GOLD, 1.7, 0.4);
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
    while (t < w + 0.35) yield 0.03;
    yield* this.do_(this.force || this.choose());
  }

  choose() {
    // mud lies there: he does not know it
    if (this.veins.wet && this.last !== 'li') return 'li';
    const L = ['li', 'zhu', 'yue', 'wei'];
    let m = L[this.n++ % 4];
    if (m === this.last) m = L[this.n++ % 4];
    return m;
  }

  // 犁沙: a ridge, a fin, and he is coming. Through mud he does not get
  *li() {
    const g = this.g,
      p = g.player,
      v = this.veins.nearest(p.x),
      [a, b] = this.lock;
    let f = v && Math.abs(p.x - v.x) > 30 ? sign(p.x - v.x) : p.x > this.mid ? 1 : -1;
    let x = clamp((v ? v.x : p.x) - f * 430, a + 60, b - 60);
    if (Math.abs(x - p.x) < 330) {
      f = p.x - a > b - p.x ? 1 : -1;
      x = f > 0 ? Math.max(a + 60, p.x - 620) : Math.min(b - 60, p.x + 620);
    }
    yield* this.dive(x, f > 0 ? 0 : PI);
    this.dir = f;
    this.ridge = { x, t: 0, T: N.li.wind };
    this.tick = (dt) => {
      this.ridge.t += dt;
      this.fin = clamp(this.ridge.t * 1.8);
      this.px = x + Math.sin(this.t * 50) * 3;
      if (chance(dt * 50)) g.fx.dust(x + rnd(-50, 50), 0, 1, -f);
    };
    g.sfx('whale');
    yield* this.lead(N.li.wind, true);
    this.ridge = null;
    g.sfx('roar');
    g.shake(8);
    const end = clamp(p.x + f * 560, a - 40, b + 40);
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
      if (m) return this.sink(m, f);
      if (!done && this.strike([this.px + f * 40, 62, 84, 66], N.li.d, true)) done = 1;
      if ((this.px - end) * f > 0) over = 1;
    };
    while (!over) yield 0.02;
    this.fin = 0;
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
    if (this.over) return;
    this.vain = 0;
    this.shown = 1;
    this.left = Math.max(0, this.left - 1);
    if (g.hintNow === this.G.tell) g.hintNow = null;
    this.stagger(this.left ? N.sunk : N.guard.open);
    if (word) g.popAt(this.x, 300, word, { size: 9, color: '#ffe3ae', glow: '0 0 22px #6a3a10', life: 900 });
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
    g.fx.ring(M_.x, 8, 320, [1, 0.7, 0.4, 1], 1.8, 0.45, 0.25);
    this.strike([M_.x, 60, N.yue.r - 16, 90], N.yue.d, true);
    for (const s of [1, -1]) g.wave(M_.x + s * 80, 0, s, N.yue.wave, 0.5);
    // flat on the sand for a moment
    this.spd = 0;
    this.tick = (dt) => {
      this.py = damp(this.py, 52, 10, dt);
      this.ang = wrap(this.ang + clamp(wrap((f > 0 ? 0.12 : PI - 0.12) - this.ang), -6 * dt, 6 * dt));
      this.px += f * 120 * dt;
    };
    yield 0.85;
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
    yield* this.lead(N.wei.wind, false);
    g.sfx('swing', 4);
    this.f = sign(p.x - this.tx || f);
    g.fx.slash({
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
    yield 0.7;
    this.tick = (dt) => (this.tail = damp(this.tail, 0, 8, dt));
    yield 0.35;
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
    yield 0.75;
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
    this.fl = 0.08;
    if (this.inhale && q instanceof Bubble) {
      froth(g, ...this.mouth, 12);
      return this.choke();
    }
    g.sfx('hit');
    this.whole = true;
    this.hurtBy(24);
    this.whole = false;
  }

  // ---- 幻海
  *flood() {
    const g = this.g;
    this.phase = 2;
    this.left = N.guard.n;
    this.G = { ...this.G, tell: TELL[1] };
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
    this.next(0.8);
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
    while (t < w + 0.45) yield 0.03;
    yield* this.do_(this.force || ['pao', 'tun', 'lang', 'pao', 'tun', 'bai'][this.swum++ % 6]);
  }

  // he goes and stands d away from her, at this height, looking at her
  *stand(d, y, T = 1.2) {
    const p = this.g.player,
      [a, b] = this.lock,
      f = p.x - a > b - p.x ? 1 : -1;
    this.dir = f;
    for (let t = 0; t < T; t += 0.02) {
      const x = clamp(p.x - f * d, a + 90, b - 90),
        far = hyp(x - this.px, y - this.py);
      this.tick = (dt) => {
        if (far > 130) this.fly(x, y, 860, 7, dt);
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
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) * 0.42;
      g.haz.push(
        new Bubble(this, x + f * i * 4, y, {
          a: f > 0 ? u : PI - u,
          wait: 0.5 + (i % 3) * 0.55,
          v: 165,
          life: 9,
          r: 33,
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
          size: rnd(6, 15),
          c: WATER,
          m: M.RING,
          e: 0.8,
          u: 0.4,
        });
      }
    };
    yield B.wind;
    g.sfx('wind');
    yield* this.lead(B.bite, false);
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
    yield 0.6;
    this.biting = false;
    yield 0.35;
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
    if (this.biting && fine) {
      this.whole = true;
      this.hurtBy(52);
      this.whole = false;
      if (!this.over) this.choke();
      return;
    }
    this.whole = true;
    this.hurtBy(fine ? 40 : 9);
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
    yield 1.1;
    this.jaw = 0;
    this.next(0.3);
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
    const x = clamp(p.x - f * 560, this.lock[0] - 140, this.lock[1] + 140);
    g.haz.push(
      new Surge(this, x, 0, f, {
        h: N.lang.h,
        w: 42,
        dmg: N.lang.d,
        v: Math.max(620, Math.abs(p.x - x) / 0.56),
        wait: 0.04,
      }),
    );
    g.sfx('wind');
    yield 1.1;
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
      yield* this.lead(B.wind[i], false);
      g.sfx('swing', 4);
      this.wag = null;
      g.fx.slash({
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
  glintJaw(red, lead) {
    const at = () => (this.tail > 0.3 ? [this.tx, 190] : this.fin > 0.3 ? [this.px, 90] : this.mouth);
    this.g.combat.signal(this, red, lead, at);
    const q = at();
    this.g.sfx('glint');
    this.g.fx.glint(q[0], q[1], red ? VER : PALE, 1.8);
  }

  onHit(a) {
    this.fl = 0.06;
    return super.onHit(a);
  }

  onBreak() {
    this.mark = this.ridge = this.wag = null;
    this.fin = this.tail = this.swing = this.inhale = this.out = 0;
    this.biting = false;
    this.jaw = 0;
    this.spd = 0;
  }

  update(dt) {
    this.base(dt);
    this.fl = Math.max(0, this.fl - dt);
    this.held = false;
    const o = [this.px, this.py];
    if (this.st === 'stun') {
      this.stunT -= dt;
      this.jaw = Math.sin(this.t * 6) > 0 ? 1 : 0;
      if (this.phase === 1 && this.due(N.turn) === 2) this.stunT = Math.min(this.stunT, 0.3); // he does not wait any longer
      if (this.lie) this.py = 96 + Math.sin(this.t * 5) * 5;
      if (this.stunT <= 0) {
        if (!this.left) this.recover();
        this.next(0.2);
      }
    } else {
      this.drive(dt);
      this.go(dt);
    }
    if (this.st !== 'stun' && !this.held && !this.lying && hyp(this.px - o[0], this.py - o[1]) > 0.5) {
      this.path.unshift(o);
      if (this.path.length > 170) this.path.length = 170;
    }
    this.f = this.tail > 0.3 ? this.f : Math.cos(this.ang) >= 0 ? 1 : -1;
    this.sea = damp(this.sea, this.rising ? 1 : 0, this.rising ? 1.3 : 0.9, dt);
    this.mast.step(dt);
    this.place();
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
    yield 1.6;
    // one drop, a second one
    g.cam.look = [this.px - 40, 0.8];
    for (const [w, x] of [
      [0.9, 30],
      [0.7, -60],
      [0.45, 80],
    ]) {
      g.sfx('drip');
      g.fx.ring(this.px + x, this.py + 60, 26, WATER, 1, 0.4);
      yield w;
    }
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

  // ---- how he looks
  hd(x, y, w = 0) {
    const q = frameOf('kite', 'head'),
      c = Math.cos(this.ang),
      s = Math.sin(this.ang),
      k = Math.cos(this.ang) >= 0 ? 1 : -1,
      t = this.t * 3 - x * 0.012;
    const u = (x - q.o[0]) * HK,
      v = (q.o[1] - y) * HK * 1.12 * k;
    let X = this.px + u * c - v * s,
      Y = this.py + u * s + v * c;
    if (w > 0.02) {
      X += Math.sin(t) * 4 * w;
      Y += Math.sin(t + 1.3) * 6 * w;
    }
    return [X, Y];
  }

  draw(b) {
    this.veins.under_(b);
    this.mast.draw(b);
    if (this.tail > 0.02) this.standing(b);
    if (this.st === 'intro' && this.py < UNDER) return;
    const o = this.own;
    o.reset();
    this.body(o);
    // nothing of him shows through the sand
    sift(o);
    this.paint(b);
    if (this.fin > 0.02) this.ridgeOf(b);
    const e = this.hd(735, this.jaw ? 200 : 240);
    if (e[1] > 4) {
      b.glow(e[0], e[1], 46, GOLD, 0.5);
      b.disc(e[0], e[1], 7, [0.06, 0.05, 0.05, 1], M.BODY, 0, 14);
      b.disc(e[0] + 2, e[1] + 2, 2.4, [1, 0.95, 0.8, 1], M.GLOW, 1.2, 8);
    }
  }

  // a fish, not a dragon: thick behind the head, thin at the tail, and every crack in it mended with gold
  body(o) {
    const J = this.J,
      k = Math.cos(this.ang) >= 0 ? 1 : -1,
      e = this.fl > 0 ? 0.8 : 0,
      P = [],
      fat = [0.98, 1.5, 1.62, 1.4, 1.02, 0.66, 0.4];
    for (let i = 0; i < J.length - 1; i++)
      for (let s = 0; s < 4; s++) {
        const u = s / 4,
          a = J[Math.max(0, i - 1)],
          q = J[i],
          c = J[i + 1],
          z = J[Math.min(J.length - 1, i + 2)],
          sp = (d) =>
            0.5 *
            (2 * q[d] +
              (c[d] - a[d]) * u +
              (2 * a[d] - 5 * q[d] + 4 * c[d] - z[d]) * u * u +
              (3 * q[d] - a[d] - 3 * c[d] + z[d]) * u * u * u);
        P.push([sp(0), sp(1), lerp(fat[i], fat[Math.min(6, i + 1)], u)]);
      }
    const n = P.length,
      nrm = (i) => {
        const m = P[Math.max(0, i - 1)],
          z = P[Math.min(n - 1, i + 1)],
          l = hyp(z[0] - m[0], z[1] - m[1]) || 1;
        return [(z[1] - m[1]) / l, -(z[0] - m[0]) / l].map((v) => v * k); // towards his back
      };
    // his tail first, then a torn fin along the back
    const T = frameOf('kite', 'tail'),
      Z = P[n - 1],
      Y = P[n - 3],
      a = Math.atan2(Z[1] - Y[1], Z[0] - Y[0]);
    stamp(
      o,
      'kite',
      'tail',
      (x, y) => {
        const X = (T.o[0] - x) * 0.13,
          r = X / 160,
          V = (T.o[1] - y) * 0.42 * k + Math.sin(this.t * 4 - X * 0.03) * 10 * r * r;
        return [Z[0] + Math.cos(a) * X - Math.sin(a) * V, Z[1] + Math.sin(a) * X + Math.cos(a) * V];
      },
      { tint: MUD, e },
    );
    const top = (i, u) => {
      const [nx, ny] = nrm(i),
        w = P[i][2] * 62,
        h = 46 * Math.sin(((i - 2) / (n - 6)) * PI) * (i & 1 ? 1 : 0.68) + 6;
      return [P[i][0] + nx * (w * 0.72 + h * u), P[i][1] + ny * (w * 0.72 + h * u)];
    };
    for (let i = 3; i < n - 5; i++) {
      o.shape([top(i, 0), top(i + 1, 0), top(i + 1, 1), top(i, 1)], FIN, M.PAPER, 0.08, 0);
      o.tube([top(i, 0), top(i, 1.1)], [2, 0.8], GOLD, M.BODY, 0.2, 0);
    }
    ribbon(o, 'kite', 'body', P, { k: 0.31, kx: 0.31, u0: 40, up: k, tint: MUD, e });
    // the mended cracks
    for (let i = 3; i < n - 4; i += 3) {
      const [nx, ny] = nrm(i),
        w = P[i][2] * 50,
        z = hash(i + 4) * 26 - 13;
      const L = [0.9, 0.4, 0, -0.4, -0.85].map((v, j) => [
        P[i][0] + nx * w * v + (j & 1 ? z : -z),
        P[i][1] + ny * w * v,
      ]);
      for (let j = 0; j < 4; j++) o.seam(...L[j], ...L[j + 1], 3.4, [1, 0.72, 0.28, 0.9], M.SEAM, 0.45, 1, i + j);
    }
    stamp(o, 'kite', this.jaw > 0.5 ? 'roar' : 'head', (x, y, w) => this.hd(x, y, w), { tint: MUD, e });
  }

  // 犁沙: what one sees of him
  ridgeOf(b) {
    const f = Math.cos(this.ang) >= 0 ? 1 : -1,
      k = this.fin,
      x = this.px;
    b.shape(
      [
        [x - f * 330, -4],
        [x - f * 150, 24 * k],
        [x - f * 20, 46 * k],
        [x + f * 60, 30 * k],
        [x + f * 120, -4],
      ],
      hex(0xc8a878),
      M.BODY,
      0.05,
      8,
    );
    for (let i = 0; i < 5; i++) {
      const u = x - f * (10 + i * 34),
        h = (118 - i * 15) * k;
      b.shape(
        [
          [u + f * 22, 20],
          [u - f * 20, 18],
          [u - f * (30 + i * 3), h],
          [u - f * 4, h * 0.8],
        ],
        hex(0x8a5c34),
        M.PAPER,
        0.06,
        3,
      );
      b.tube(
        [
          [u + f * 12, 22],
          [u - f * (26 + i * 3), h],
        ],
        [2.4, 1],
        GOLD,
        M.BODY,
        0.3,
        0,
      );
    }
  }

  // 甩尾: it stands out of the sand as high as a man
  standing(b) {
    const T = frameOf('kite', 'tail'),
      o = this.own,
      k = this.tail,
      f = this.f,
      lean = lerp(-0.55, 1.5, E.out(this.swing || 0)) * f,
      P = Array.from({ length: 10 }, (_, i) => {
        const u = i / 9;
        return [
          this.tx + Math.sin(lean * u) * 150 * u,
          -60 + Math.cos(lean * u * 0.8) * 200 * u * k,
          lerp(0.86, 0.36, u),
        ];
      }),
      [X, Y] = P[9],
      a = Math.atan2(Y - P[7][1], X - P[7][0]);
    o.reset();
    stamp(
      o,
      'kite',
      'tail',
      (x, y) => {
        const u = (T.o[0] - x) * 0.13 * k,
          v = (T.o[1] - y) * 0.42 * k;
        return [X + Math.cos(a) * u - Math.sin(a) * v, Y + Math.sin(a) * u + Math.cos(a) * v];
      },
      { tint: MUD, e: this.fl > 0 ? 0.8 : 0 },
    );
    ribbon(o, 'kite', 'body', P, { k: 0.31, kx: 0.31, u0: 900, up: -f, tint: MUD, e: this.fl > 0 ? 0.8 : 0 });
    sift(o);
    this.paint(b);
  }

  overlay(b) {
    this.seaOf(b);
    if (this.mark) floorMark(b, this.mark, 0);
    if (this.ridge) {
      const k = clamp(this.ridge.t / this.ridge.T);
      b.seam(this.px, 26, this.px + this.dir * 1100, 26, lerp(4, 18, k), [1, 0.13, 0.05, 0.25 + 0.6 * k], M.SEAM, 0);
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
    if (!this.hidden) this.pips(b, this.x, Math.min(this.y + this.h + 70, 520), 1.6);
  }

  // glassy, and nothing under it gets wet
  seaOf(b) {
    const k = this.sea;
    if (k < 0.02) return;
    const [a, c] = [this.lock[0] - 900, this.lock[1] + 900],
      H = lerp(-40, 560, k),
      n = 40,
      top = Array.from({ length: n + 1 }, (_, i) => {
        const x = lerp(a, c, i / n);
        return [x, H + Math.sin(x * 0.008 + this.t * 1.3) * 12 + Math.sin(x * 0.021 - this.t * 2) * 5];
      });
    for (let i = 0; i < n; i++) {
      const [p, q] = [top[i], top[i + 1]];
      b.seam(p[0], p[1], q[0] + 2, q[1], 5, [0.86, 1, 1, 0.7 * k], M.SEAM, 0.6, 1, 3);
      b.seam(p[0], p[1] - 16, q[0] + 2, q[1] - 16, 3, [0.6, 0.94, 1, 0.4 * k], M.SEAM, 0.3, 1, 5);
    }
    // light that comes down through it
    for (let i = 0; i < 12; i++) {
      const x = lerp(a, c, (i + 0.5) / 12) + Math.sin(this.t * 0.4 + i * 2) * 70;
      b.tube(
        [
          [x, H - 6],
          [x - 90, -10],
        ],
        [26, 60],
        [0.6, 0.94, 1, 0.05 * k],
        M.GLOW,
        0.2,
        0,
      );
    }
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
  b.glow(q.x, q.y, 54, c, q.back ? 0.9 : 0.5);
  b.disc(q.x, q.y, 17, q.back ? c : hex(0xb08a54), M.BODY, 0.1, 16);
  b.disc(q.x - 4, q.y + 5, 7, [1, 0.95, 0.8, 0.9], M.BODY, 0.3, 10);
  b.seam(q.x - q.vx * 0.06, q.y - q.vy * 0.06, q.x, q.y, 8, [c[0], c[1], c[2], 0.6], M.SEAM, 0.3);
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

  // is there mud anywhere
  get wet() {
    return this.list.some((v) => v.st === 'wet' && v.t < N.vein.wet - 2.4);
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
    if (L) for (const v of L) v.open();
  }

  step(dt) {
    if (!this.o) return;
    for (const v of this.list) v.t += dt;
    if (this.o.move === 'li') for (const v of this.list) if (v.st === 'wet') v.t = Math.min(v.t, N.vein.wet - 0.7); // it holds as long as he is on his way
    for (const v of this.list) if (v.st === 'wet' && v.t > N.vein.wet) v.spend();
    if (this.list.some((v) => v.st !== 'gone')) return;
    if (Math.min(...this.list.map((v) => v.t)) < N.vein.back) return;
    const v = this.list.slice().sort((a, b) => b.t - a.t)[0];
    v.st = 'dry';
    v.t = 0;
    this.g.sfx('open');
  }

  under_(b) {
    for (const v of this.list) v.draw(b, this.on);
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

  draw(b, on) {
    const { x, st, t } = this,
      h = N.vein.half;
    if (st === 'wet') {
      const k = clamp(t * 3) * clamp((N.vein.wet - t) * 1.5);
      b.quad(x, 1, h * 2.3 * (0.6 + 0.4 * k), 34, 0, [...WET.slice(0, 3), 0.95 * k], M.DISC, 0.02);
      b.quad(x, 3, h * 1.7, 15, 0, [0.4, 0.66, 0.74, 0.7 * k], M.DISC, 0.3);
      for (let i = 0; i < 6; i++) {
        const u = (t * 0.8 + hash(i)) % 1;
        b.quad(
          x + (hash(i + 5) - 0.5) * h * 1.6,
          4 + u * 12,
          12 * (0.4 + u),
          9 * (0.4 + u),
          0,
          [0.8, 0.94, 1, (1 - u) * k],
          M.RING,
          0.5,
          0.4,
        );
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
    const { x, y } = this,
      at = (u, s = 0) => [x - 26 + u * 190 + s, y - 60 + u * 800],
      c = (k) => [k[0], k[1], k[2], alpha],
      P = [0, 0.2, 0.45, 0.7, 1].map((u) => at(u));
    b.tube(P, [50, 42, 34, 26, 15], c(SHADE), M.BODY, 0.02);
    b.tube(
      P.map(([X, Y]) => [X - 7, Y + 2]),
      [38, 32, 25, 18, 9],
      c(BONE),
      M.BODY,
      0.08,
    );
    for (const [u, w] of [
      [0.62, 190],
      [0.86, 130],
    ]) {
      const [X, Y] = at(u);
      b.tube(
        [
          [X - w, Y - 26],
          [X, Y + 8],
          [X + w * 0.8, Y - 12],
        ],
        [5, 12, 5],
        c(BONE),
        M.BODY,
        0.06,
      );
      for (let i = 0; i < 5; i++) {
        const s = -w * 0.84 + i * w * 0.34;
        b.tube(
          [
            [X + s, Y - 16],
            [X + s + 8, Y - 70 - hash(i + u * 9) * 90],
          ],
          [2, 0.8],
          c(SHADE),
          M.BODY,
          0.02,
          0,
        );
      }
    }
  }
}
