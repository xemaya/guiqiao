// 水月判官 · 弄影: he used to play shadow puppets, "two gentlemen quarrelling", so well that he went on changing faces and has lost his own.
// What he asks: do not take the nearest. Seven of him stand on the water, and in the water six are painted hide on bamboo sticks and one is a man.
// Turn the man's blade (J) and two of the six tear; turn a puppet's and only it does. None left, and he has nobody to hide among.
import { clamp, damp, hex, lerp, PI, pick, rnd, sign } from '../util.js';
import { Figure } from '../figure.js';
import { M, STRIDE } from '../batch.js';
import { Foe } from '../foes/foe.js';
import { blot } from './blot.js';
import { Mid } from './mid.js';

const NAMES = { sleep: 'kneel', walk0: 'stand', walk1: 'stand' },
  VIOLET = [0.86, 0.66, 1.06, 1];
const N = {
  name: '水月判官',
  sub: '弄影',
  hp: 2300,
  need: 1e9,
  w: 26,
  h: 180,
  cast: 'boss',
  as: 'actor',
  fig: { scale: 0.86, first: 'stand', lamp: 0, names: NAMES },
  tint: VIOLET,
  guard: { n: 6, through: 0.24, hand: 0.5, open: 3, worth: 1.25 },
  rest: 0.65,
  look: 0.5, // so long they all stand still before the first of them comes: time to look down
  lun: { wind: 0.7, then: 0.55, d: 11, reach: 220, n: [3, 4, 5] }, // n: how many come, in the morning and in the evening
  half: [0.5, 0.25],
  bi: { wind: 0.9, d: 15, tall: 34 },
  huan: 1.2,
  hits: 4, // blows on the man himself before they all change places
};
const TELL = { k: [['J'], '格开他'], big: '水里只有一个是人' },
  HIDE = [0.92, 0.5, 0.22, 0.82],
  HIDE2 = [0.5, 0.26, 0.66, 0.82],
  PIN = [1, 0.88, 0.55, 1],
  STICK = hex(0xc9a463),
  FACE = [0.96, 0.92, 0.84, 1];

export class Nong extends Mid {
  static is = {
    name: '水月判官 · 弄影',
    moves: { lun: ['轮攻', '白'], bi: ['判笔', '红'], huan: ['换位', '无'] },
  };

  constructor(g, o) {
    super(g, o, { ...N, guard: { ...N.guard, tell: TELL } });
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
    this.force = null;
    this.move = this.last = m;
    yield* this[m]();
    this.move = null;
    this.next(p.dead ? 1 : N.rest);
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
    if (!this.told) {
      this.told = 1;
      const h = (g.hintNow = TELL);
      g.after(5, () => g.hintNow === h && (g.hintNow = null));
    }
    this.all('veil', { x: -4 }, 14);
    yield N.look;
    const L = this.standing.sort(() => rnd() - 0.5).slice(0, this.many - 1);
    L.splice(Math.floor(rnd(L.length + 0.999)), 0, this);
    for (let i = 0; i < L.length; i++) {
      const q = L[i];
      if (q.gone) continue;
      yield* this.stab(q, i ? B.then : B.wind);
      if (p.dead) break;
    }
    yield 0.35;
  }

  // q comes on, and strikes; the next one is already on his way
  *stab(q, T) {
    const g = this.g,
      p = g.player,
      s = Math.sign(q.x - p.x) || 1;
    const come = (dt, me) => {
      const to = clamp(p.x + s * 138, this.stage[0] + 70, this.stage[1] - 70);
      me.x = damp(me.x, to, 13, dt);
      me.f = sign(p.x - me.x || 1);
    };
    q.rig.play('w', [
      [0.24, 'wind', { x: 0 }, { x: -12, r: 0.05 }],
      [0.6, 'wind', { x: -12, r: 0.05 }, { x: -22, r: 0.1 }],
    ]);
    if (q === this) this.tick = (dt) => come(dt, this);
    else q.at = come;
    yield Math.max(0.02, T - 0.34);
    if (q.gone) return;
    q.flashTip(false);
    yield 0.34;
    if (q.gone) return;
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
    if (q === this) this.tick = (dt) => bite(dt, this);
    else q.at = bite;
  }

  // 判笔: one stroke right across the stage, at the height of her heart
  *bi() {
    const g = this.g,
      B = N.bi,
      [a, b] = this.stage;
    this.rest_();
    this.line = { t: 0, T: B.wind, y: this.y + 92, k: 0 };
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
      if (Q.k < 0.14 && !done && this.strike([(a + b) / 2, Q.y, (b - a) / 2, B.tall - 56 + 20], B.d, true)) done = 1;
      if (Q.k > 0.4) this.line = null;
    };
    yield 0.6;
    this.line = null;
    this.still();
  }

  // 换位: they walk through each other. Down there one can see where the man goes
  *huan() {
    const g = this.g;
    this.hits = 0;
    const all = [this, ...this.standing],
      L = [0, 1, 2, 3, 4, 5, 6].sort(() => rnd() - 0.5);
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
  shred(k, from) {
    const L = this.standing.sort((a, b) => (a === from ? -1 : b === from ? 1 : rnd() - 0.5));
    for (const q of L.slice(0, k)) q.tear();
    this.wear(Math.min(k, L.length));
  }

  onParry(p, fine) {
    super.onParry(p, fine);
    if (!this.over && !this.open) this.shred(2);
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
  }

  onBreak() {
    super.onBreak();
    this.line = null;
    for (const q of this.standing || []) {
      q.at = null;
      q.rig.stop();
      q.to_('stand');
    }
  }

  finish() {
    if (this.over) return;
    super.finish();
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
    m.disc(x, y, 9, [1, 0.9, 0.78, 1], M.BODY, 0.3, 14);
  }

  back(o) {
    this.dressed = true;
  }

  overlay(b) {
    if (!this.over) hat(b, this);
    super.overlay(b);
    const Q = this.line;
    if (!Q) return;
    const [x0, x1] = this.stage,
      k = clamp(Q.t / Q.T),
      m = (x0 + x1) / 2,
      w = ((x1 - x0) / 2) * (0.25 + 0.75 * k);
    if (!Q.k) b.seam(m - w, Q.y, m + w, Q.y, lerp(2, 9, k), [1, 0.13, 0.05, 0.25 + 0.6 * k], M.SEAM, 0.3 + 0.6 * k);
    else {
      const a = clamp(1 - Q.k * 3);
      b.seam(x0, Q.y, x1, Q.y, 34 * a, [0.02, 0.01, 0.02, a], M.INK, 0);
      b.seam(x0, Q.y, x1, Q.y, 12 * a, [1, 0.16, 0.08, a], M.SEAM, 1.4);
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
    this.g.fx.glint(x, y, red ? [1, 0.12, 0.05, 1] : [1, 0.93, 0.78, 1], 1.5);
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
    this.of.shred(1, this);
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
  onCut() {
    this.marks.length = 0;
    const s = this.g.seq || this.g.t;
    if (this.of.cutBy === s) this.wob = 1;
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
    hat(b, this);
    this.ring(b);
  }

  // in the water: painted hide, pinned at the joints, and the light goes through it
  mirror(m, t) {
    const { x, y, f } = this,
      w = Math.sin(t * 2.3 + this.sway) * 0.12 + this.wob * Math.sin(t * 30) * 0.3,
      up = this.rig.move === 'w' ? 0.9 : this.rig.move === 'h' ? -0.6 : 0.15,
      at = (u, v) => [x + u * f + (v - 90) * w * 0.3, y + v];
    const limb = (a, b, c, r) => {
      m.tube([a, b], [r, r * 0.8], HIDE, M.PAPER, 0.5);
      m.tube([b, c], [r * 0.8, r * 0.5], HIDE2, M.PAPER, 0.5);
      for (const q of [a, b]) m.disc(...q, 2.6, PIN, M.GLOW, 0.5, 8);
    };
    m.glow(x, y + 90, 110, [1, 0.62, 0.3, 1], 0.25);
    const hF = at(44 + up * 14, 104 + up * 46),
      hB = at(-42, 92 - up * 20);
    // the sticks go on down into the dark, where a hand would be
    for (const [q, dx] of [
      [at(0, 146), 8],
      [hF, 40],
      [hB, -36],
    ])
      m.tube([q, [q[0] + dx * f, q[1] + 230]], [2.2, 1.6], STICK, M.BODY, 0.3);
    for (const s of [-1, 1]) limb(at(s * 9, 74), at(s * 15, 42), at(s * 12 + 6, 6), 9);
    m.shape([at(-17, 70), at(17, 70), at(22, 100), at(15, 136), at(-15, 136), at(-22, 100)], HIDE, M.PAPER, 0.5, 6);
    m.shape([at(-8, 78), at(8, 78), at(6, 126), at(-6, 126)], HIDE2, M.PAPER, 0.7, 3);
    limb(at(15, 130), at(32, 112 + up * 16), hF, 7);
    limb(at(-15, 130), at(-32, 108), hB, 7);
    m.disc(...at(3, 154), 15, HIDE, M.PAPER, 0.7, 16);
    m.shape([at(-20, 166), at(22, 166), at(14, 182), at(-12, 182)], HIDE2, M.PAPER, 0.5, 4);
    m.disc(...at(9, 156), 2.4, [0.1, 0.04, 0.02, 1], M.GLOW, 0, 8);
  }
}

// the cap with its two wings, and a painted face
function hat(b, e) {
  if (e.vanish || e.gone) return;
  const [x, y] = e.rig.j.head,
    f = e.f,
    B = [0.05, 0.03, 0.08, 1];
  b.shape(
    [
      [x - 17, y + 8],
      [x + 17, y + 8],
      [x + 14, y + 25],
      [x - f * 4, y + 34],
      [x - 14, y + 25],
    ],
    B,
    M.BODY,
    0.04,
    5,
  );
  for (const s of [-1, 1])
    b.tube(
      [
        [x + s * 14, y + 18],
        [x + s * 32, y + 21 + Math.sin(e.t * 5 + s) * 2],
        [x + s * 46, y + 17],
      ],
      [2, 5, 3],
      B,
      M.BODY,
      0.04,
    );
  facing(b, x + f * 3, y - 1, e.boss && e.gone_ ? e.gone_ + 1 : 1, 0.78, 0);
}

// a painted face: n which one
function facing(b, x, y, n, s, r) {
  const c = Math.cos(r) * s,
    d = Math.sin(r) * s,
    at = (u, v) => [x + u * c - v * d, y + u * d + v * c],
    C = [FACE, [0.86, 0.2, 0.14, 1], [0.14, 0.3, 0.42, 1], [0.9, 0.72, 0.3, 1], [0.4, 0.22, 0.52, 1]][n % 5],
    K = n % 5 ? FACE : [0.86, 0.2, 0.14, 1];
  b.shape([at(-13, 12), at(13, 12), at(15, 0), at(8, -15), at(-8, -15), at(-15, 0)], C, M.PAPER, 0.16, 4);
  for (const e of [-1, 1]) b.shape([at(e * 3, 3), at(e * 11, 7), at(e * 10, 1)], [0.03, 0.02, 0.03, 1], M.BODY, 0, 1);
  b.tube([at(0, 12), at(0, -4)], [2.4, 1.2], K, M.BODY, 0.1, 0);
  b.tube([at(-5, -9), at(5, -9)], [1.4, 1.4], K, M.BODY, 0.1);
}
