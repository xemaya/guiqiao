// 监河侯 · 虚诏: the official who used to look after this river. Asked for water he promises it; any day now, for a hundred years.
// What he asks: do not run after him, his chair is faster. Three empty places hang in front of him. Send his flying edicts back (J): one of a volley sticks to one place.
// Three of them, and the whole wall of paper behind his chair comes down on his own head.
import { chance, clamp, damp, E, hash, hex, lerp, PI, rnd, sign } from '../util.js';
import { M } from '../batch.js';
import { isChargedStrike } from '../combat/tuning.js';
import { Sent } from '../hazards.js';
import { floorMark } from './ge.js';
import { Mid } from './mid.js';

const N = {
  name: '监河侯',
  sub: '虚诏',
  hp: 1900,
  need: 1e9,
  w: 44,
  h: 210,
  cast: 'ding',
  as: 'cook',
  fig: { scale: 0.94 },
  tint: [1.2, 0.96, 0.52, 1],
  guard: { n: 3, through: 0.4, open: 3, worth: 1.7 },
  rest: 0.62,
  near: 235, // closer than this, and he is off to the other end
  slide: 1350,
  held: 3, // a sleeve that has been turned: so long he stays where he is
  half: 0.5, // from here on it rains edicts twice
  fei: { wind: 0.65, d: 11, v: 700, fan: 0.17 },
  yu: { wind: 0.8, d: 14, step: 116, again: 0.6 },
  yin: { wind: 1.0, d: 17, r: 95, stays: 4, top: 128 },
  fu: { wind: 0.6, d: 12 },
};
const TELL = { k: [['J'], '打回去，贴满三张'], big: '把诏书还给他' },
  GILT = hex(0xe8b84c),
  DEEP = hex(0x8f5f1c),
  PAPER = hex(0xf0cf78),
  INK = [0.2, 0.1, 0.05, 1],
  SEAL = hex(0xc22a1c),
  WOOD = hex(0x7c2c20),
  POLE = hex(0x4a2018),
  WHITE = [0.97, 0.97, 0.92, 1],
  PEEL = hex(0xd8e8c0);

export class Hou extends Mid {
  static is = {
    name: '监河侯 · 虚诏',
    moves: { fei: ['飞诏', '弹'], yu: ['诏雨', '地'], yin: ['盖印', '红'], fu: ['拂袖', '白'] },
  };

  constructor(g, o) {
    super(g, o, { ...N, guard: { ...N.guard, tell: TELL } });
    this.fr = 'stand';
    this.n = 0;
    this.stuck = 0; // he cannot slide away
    this.wall = 1; // the edicts behind him: how much of them stands
    this.seat = 46; // how high he sits
    this.broke = 0; // his chair
    this.pop = [0, 0, 0]; // the moment an edict sticks
    this.seals = [];
  }

  *wakes() {
    this.lit = 1;
    this.g.sfx('silk');
    this.to_('stand', null, 8);
    yield 0.5;
  }

  // ---- what comes next
  *think(w) {
    const g = this.g,
      p = g.player;
    this.to_('stand', { r: 0 }, 9);
    this.tick = (dt) => {
      this.f = sign(p.x - this.x || 1);
      this.vx = damp(this.vx, 0, 6, dt);
    };
    for (let t = 0; t < w; t += 0.03) {
      if (this.shy) yield* this.slide();
      yield 0.03;
    }
    const m = this.force || this.choose();
    this.force = null;
    this.still();
    this.f = sign(p.x - this.x || 1);
    this.move = this.last = m;
    yield* this[m]();
    this.move = null;
    this.next(N.rest);
  }

  get shy() {
    return !this.force && this.stuck <= 0 && this.last === 'fu' && Math.abs(this.g.player.x - this.x) < N.near;
  }

  choose() {
    if (Math.abs(this.g.player.x - this.x) < N.near && this.last !== 'fu') return 'fu';
    return ['fei', 'yu', 'fei', 'yin'][this.n++ % 4];
  }

  // chair and all to the other end, straight past her
  *slide() {
    const g = this.g,
      p = g.player,
      [a, b] = this.stage,
      to = p.x - a > b - p.x ? a + 210 : b - 210,
      f = sign(to - this.x || 1);
    if (Math.abs(to - this.x) < 160) {
      this.last = '';
      return;
    }
    g.sfx('wood');
    g.sfx('dash', 1);
    this.to_('wind', { x: -10, r: -0.08 * f * this.f }, 14);
    this.tick = (dt) => {
      const d = (to - this.x) * f;
      this.vx = f * clamp(d * 5, 60, N.slide);
      if (chance(dt * 40)) g.fx.dust(this.x - f * 50, this.y, 1, -f);
    };
    while ((to - this.x) * f > 26) yield 0.02;
    this.still();
    this.last = '';
    this.f = sign(p.x - this.x || 1);
    this.to_('stand', null, 8);
    yield 0.15;
  }

  // 飞诏: five of them in a fan
  *fei() {
    const g = this.g,
      p = g.player;
    this.rig.play('w', [
      [0.35, 'wind', { x: 0 }, { x: -10, r: 0.06 }],
      [0.4, 'wind', { x: -10, r: 0.06 }, { x: -18, r: 0.1 }],
    ]);
    this.tick = () => (this.f = sign(p.x - this.x || 1));
    yield* this.lead(N.fei.wind, false);
    this.tick = null;
    this.rig.play('h', [
      [0.12, 'cut', { sx: 1.12, x: 18 }, { x: 8 }],
      [0.6, 'cut', { x: 8 }, {}],
    ]);
    g.sfx('silk');
    g.sfx('swing', 2);
    const x = this.x + this.f * 74,
      y = this.y + 128,
      a = Math.atan2(p.cy - y, p.x - x),
      volley = {};
    for (let i = 0; i < 5; i++) {
      const u = a + (i - 2) * N.fei.fan;
      g.haz.push(
        new Sent(this, x, y, Math.cos(u) * N.fei.v, Math.sin(u) * N.fei.v, N.fei.d, {
          life: 2.2,
          r: 44,
          volley,
          paint: (o, q) => edict(o, q.x, q.y, Math.sin(q.t * 9 + i) * 0.5 + (q.vx < 0 ? 0.2 : -0.2), 1, q.back),
        }),
      );
    }
    yield 0.55;
  }

  // sent home: it sticks to one of the empty places. The others of the same volley only slap him
  gotBack(q) {
    const g = this.g;
    if (this.over) return;
    this.rig.flash = 0.06;
    g.sfx('wipe');
    if (q.volley.one || this.open) {
      this.whole = true;
      this.hurtBy(16);
      this.whole = false;
      return;
    }
    q.volley.one = 1;
    const i = Math.max(0, Math.min(2, N.guard.n - this.left));
    this.pop[i] = 1;
    g.sfx('jie', i + 1);
    g.fx.petals(...this.place(i), 9, [GILT, SEAL], 280, 0.2);
    this.wear(1);
  }

  // 诏雨: rolled up like swords, a row of them. Between them there is room
  *yu() {
    const g = this.g,
      [a, b] = this.stage,
      B = N.yu,
      two = this.hp < this.maxHp * N.half,
      row = (x0, x1, wait) => {
        const n = Math.floor((x1 - x0) / B.step),
          hole = Math.floor(rnd(1, n - 1)),
          more = (hole + 4 + Math.floor(rnd(0, 2))) % n;
        for (let i = 0; i < n; i++)
          if (i !== hole && i !== more) g.fall(x0 + (i + 0.5) * B.step + rnd(-8, 8), wait, B.d, this);
      };
    this.rig.play('w', [[0.7, 'rise', { y: 0 }, { y: 10, sy: 1.04 }]]);
    if (two) {
      const m = (a + b) / 2;
      row(a, m, B.wind);
      g.after(B.again, () => !this.over && this.move === 'yu' && row(m, b, B.wind));
    } else row(a, b, B.wind);
    yield* this.lead(B.wind, true);
    g.sfx('silk');
    this.rig.play('h', [[0.9, 'dance', { y: 6 }, {}]]);
    if (two) yield* this.lead(B.again, true);
    yield 0.6;
  }

  // 盖印: the seal comes down where she stands, and stays there for a while. It is a good place to stand on, and hollow
  *yin() {
    const g = this.g,
      p = g.player,
      B = N.yin,
      [a, b] = this.stage;
    this.mark = { x: p.x, r: B.r, t: 0, T: B.wind };
    this.rig.play('w', [[1, 'rise', { y: 0 }, { y: 16, sy: 1.06 }]]);
    this.tick = (dt) => {
      const m = this.mark;
      if (!m) return;
      m.t += dt;
      if (m.t < B.wind - 0.42) m.x = clamp(damp(m.x, p.x, 12, dt), a + 90, b - 90);
      this.f = sign(p.x - this.x || 1);
    };
    yield* this.lead(B.wind, true);
    const x = this.mark.x;
    this.mark = this.tick = null;
    this.rig.play('h', [[0.8, 'crush', { sy: 0.92 }, {}]]);
    this.strike([x, this.y + 60, B.r - 14, 90], B.d, true);
    g.sfx('slam');
    g.sfx('gong');
    g.shake(17, 0, -14);
    g.fx.dust(x, this.y, 18, 0);
    g.fx.ring(x, this.y + 8, 260, [1, 0.6, 0.3, 1], 1.8, 0.4, 0.25);
    const q = new Seal(this, x, this.y, B);
    this.seals.push(q);
    g.haz.push(q);
    yield 0.7;
  }

  // 拂袖
  *fu() {
    const g = this.g;
    this.rig.play('w', [
      [0.3, 'side', { x: 0 }, { x: -14, r: 0.06 }],
      [0.4, 'side', { x: -14, r: 0.06 }, { x: -22, r: 0.1 }],
    ]);
    yield* this.lead(N.fu.wind, false);
    const f = this.f;
    this.rig.play('h', [
      [0.12, 'cut', { sx: 1.2, x: 24 }, { x: 10 }],
      [0.5, 'cut', { x: 10 }, {}],
    ]);
    g.sfx('silk');
    g.sfx('swing', 4);
    this.arc(0, 120, 110, 260, { a0: 2.4, a1: -0.8, sq: 0.6 });
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      if (t < 0.13 && !done && this.strike([this.x + f * 130, this.y + 100, 150, 62], N.fu.d, false)) done = 1;
    };
    yield 0.5;
    this.still();
  }

  onParry(p, fine) {
    super.onParry(p, fine);
    if (this.over || this.last !== 'fu') return;
    this.stuck = N.held; // one leg of the chair is caught
    this.g.sfx('snag');
    this.g.popAt(this.x, this.y + this.h + 60, '卡住', {
      size: 7,
      color: '#ffe3ae',
      glow: '0 0 18px #a02020',
      life: 800,
    });
  }

  expose() {
    const g = this.g;
    super.expose();
    this.wall = 0;
    g.sfx('beng');
    g.sfx('silk');
    for (let i = 0; i < 16; i++)
      g.after(i * 0.03, () =>
        g.fx.add({
          x: this.x + rnd(-120, 120),
          y: this.y + rnd(240, 340),
          vx: rnd(-160, 160),
          vy: rnd(-60, 160),
          g: 900,
          drag: 0.8,
          vr: rnd(-5, 5),
          life: 0.9,
          size: rnd(26, 44),
          c: PAPER,
          m: M.PETAL,
          e: 0.2,
        }),
      );
    if (this.opened === 1) this.cry(this.script.wall);
  }

  recover() {
    super.recover();
    this.stuck = 0;
  }

  update(dt) {
    super.update(dt);
    this.stuck = Math.max(0, (this.stuck || 0) - dt);
    if (!this.pop) return;
    for (let i = 0; i < 3; i++) this.pop[i] = damp(this.pop[i], 0, 4, dt);
    if (!this.open && !this.over) this.wall = damp(this.wall, 1, 3, dt);
    this.seat = damp(this.seat, this.broke ? 0 : 46, 9, dt);
  }

  onBreak() {
    super.onBreak();
    if (this.seals) for (const q of this.seals) q.over();
    this.seals = [];
  }

  // his chair gives way, over the side he goes, and after him his seal
  *leaves() {
    const g = this.g,
      p = g.player;
    this.broke = 1;
    this.wall = 0;
    g.sfx('break');
    g.sfx('wood');
    g.fx.petals(this.x, this.y + 40, 18, [WOOD, GILT, POLE], 420, 0);
    this.to_('hurt', null, 12);
    yield 0.5;
  }

  *leave() {
    const g = this.g,
      p = g.player,
      side = this.stage[1] + 330; // in the mud behind the boat
    p.ctl = false;
    this.to_('hurt', null, 12);
    g.cam.look = [(this.x + p.x) / 2, 0.6];
    yield 0.9;
    yield* this.leaves();
    this.stage[1] = side + 200;
    // over the rail
    this.f = 1;
    const x0 = this.x,
      T = clamp(Math.abs(side - x0) / 900, 0.55, 1.1);
    let t = 0;
    this.fly = 1;
    this.to_('hurt', { r: -0.5 }, 14);
    this.tick = (dt) => {
      t = Math.min(T, t + dt);
      const u = t / T;
      this.x = lerp(x0, side, u);
      this.y = Math.sin(u * PI) * 210;
      this.mod = { r: -u * PI * 2 };
      g.cam.look = [this.x - 160, 0.8];
    };
    while (t < T) yield 0.02;
    this.tick = null; // `fly` stays: the arena he has left would pull him back in
    this.y = 0;
    g.sfx('beng');
    g.sfx('splash');
    g.shake(12, 0, -8);
    g.fx.dust(this.x, 0, 22, 0, [0.5, 0.36, 0.24, 0.8]);
    this.to_('kneel', null, 9);
    this.f = -1;
    // she comes to the rail
    yield 0.5;
    const q = (this.lost = { x: this.x - 190, y: 420, v: 0, k: 0 });
    this.tick = (dt) => {
      if (q.k) return void (q.k = Math.min(1, q.k + dt * 3));
      q.v -= 2400 * dt;
      q.y += q.v * dt;
      if (q.y > 0) return;
      q.y = 0;
      q.k = 0.01;
      g.sfx('break');
      g.shake(8, 0, -6);
      g.fx.petals(q.x, 40, 16, [WHITE, PEEL], 380, 0.1);
    };
    while (!q.k) yield 0.02;
    yield 0.7;
    yield* this.talk(this.script.out);
    this.to_('kneel', { r: 0.05 }, 5);
    g.cam.look = null;
    p.ctl = true;
    this.st = 'gone';
    g.stage.passed(this);
  }

  // where the three empty places hang
  place(i) {
    return [this.x + this.f * (176 + (i === 1 ? 16 : 0)), this.y + 92 + i * 62 + Math.sin(this.t * 1.7 + i) * 4];
  }

  back(o) {
    if (this.broke) return;
    const { x, y, f, t } = this,
      n = 11,
      k = this.wall;
    // the edicts behind him, spread like a peacock's tail
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5 * j) / (n - 1) - 0.5,
          a = PI / 2 + u * 2.5 + f * 0.1,
          r = (150 - j * 34) * (0.3 + 0.7 * k),
          cx = x - f * 18 + Math.cos(a) * r,
          cy = y + 96 + Math.sin(a) * r;
        if (k < 0.1) continue;
        edict(o, cx, cy, a - PI / 2 + Math.sin(t * 2 + i) * 0.02, 1.05, false, j);
      }
    // the back of the chair
    o.shape(
      [
        [x - f * 58, y + 30],
        [x + f * 26, y + 30],
        [x + f * 14, y + 176],
        [x - f * 20, y + 200],
        [x - f * 54, y + 176],
      ],
      POLE,
      M.BODY,
      0.02,
      6,
    );
    o.shape(
      [
        [x - f * 50, y + 38],
        [x + f * 18, y + 38],
        [x + f * 7, y + 168],
        [x - f * 20, y + 188],
        [x - f * 46, y + 168],
      ],
      WOOD,
      M.BODY,
      0.05,
      6,
    );
  }

  draw(b) {
    this.rig.HIP = 100;
    const { x, y, f, t } = this;
    // he is painted standing: raised by the seat, his feet behind the front of the chair
    const y0 = this.rig.y;
    this.rig.y = y0 + this.seat - 12 * clamp(this.seat / 46);
    super.draw(b);
    this.rig.y = y0;
    if (!this.broke) {
      const s = this.stuck > 0 ? Math.sin(t * 34) * 2 : 0;
      b.shape(
        [
          [x - 74, y + 12],
          [x + 74, y + 12],
          [x + 66, y + 74 + s],
          [x - 66, y + 74 - s],
        ],
        POLE,
        M.BODY,
        0.02,
        6,
      );
      b.shape(
        [
          [x - 66, y + 18],
          [x + 66, y + 18],
          [x + 59, y + 68 + s],
          [x - 59, y + 68 - s],
        ],
        WOOD,
        M.BODY,
        0.06,
        6,
      );
      for (let i = 0; i < 5; i++) b.quad(x - 44 + i * 22, y + 43, 13, 13, PI / 4, GILT, M.BODY, 0.24);
      for (const e of [-1, 1])
        b.tube(
          [
            [x + e * 60, y + 14],
            [x + e * 66, y + 1],
          ],
          [6, 5],
          POLE,
          M.BODY,
          0.02,
        );
      b.tube(
        [
          [x - 150, y + 30],
          [x + 150, y + 30],
        ],
        [5, 5],
        GILT,
        M.BODY,
        0.1,
      );
      // the seal at his belt, as big as a stool
      sealBox(b, x + f * 34, y + 70, 40, 0);
    }
    if (this.lost) {
      const { x: X, y: Y, k } = this.lost;
      if (!k) sealBox(b, X, Y, 74, 0);
      else for (const e of [-1, 1]) half(b, X + e * (18 + 26 * E.out(k)), Y, 74, e, k);
    }
  }

  pips(b) {
    if (this.st === 'intro' || this.over) return;
    const n = this.open ? 0 : Math.round(N.guard.n - this.left);
    for (let i = 0; i < 3; i++) {
      const [X, Y] = this.place(i),
        a = this.open ? 0 : 1;
      if (!a) continue;
      if (i < n) {
        edict(b, X, Y, 0.06, 1.1 + this.pop[i] * 0.5, false);
        b.glow(X, Y, 60 + this.pop[i] * 90, [1, 0.8, 0.4, 1], 0.5 + this.pop[i]);
      } else {
        const P = [
          [X - 21, Y - 27],
          [X + 21, Y - 27],
          [X + 21, Y + 27],
          [X - 21, Y + 27],
          [X - 21, Y - 27],
        ];
        b.shape(P.slice(0, 4), [0.1, 0.06, 0.03, 0.42], M.GLOW, 0, 3);
        for (let j = 0; j < 4; j++)
          b.seam(...P[j], ...P[j + 1], 4.4, [1, 0.8, 0.42, 0.75 + 0.2 * Math.sin(this.t * 4)], M.SEAM, 0.6);
      }
    }
  }

  overlay(b) {
    super.overlay(b);
    if (this.mark) {
      const k = clamp(this.mark.t / this.mark.T),
        u = E.in(clamp((k - 0.62) / 0.38));
      floorMark(b, this.mark, this.y);
      sealBox(b, this.mark.x, this.y + lerp(520, 0, u), 128 * clamp(k * 3), Math.sin(this.t * 3) * 0.03 * (1 - u));
    }
  }
}

// a sheet of it: gilded, two lines of writing, and a red seal
function edict(b, x, y, r, s = 1, back = false, dim = 0) {
  const c = Math.cos(r) * s,
    n = Math.sin(r) * s,
    at = (u, v) => [x + u * c - v * n, y + u * n + v * c],
    P = back ? [0.5, 0.95, 1, 1] : PAPER,
    d = 1 - dim * 0.3;
  b.shape([at(-19, -26), at(19, -26), at(19, 26), at(-19, 26)], DEEP, M.PAPER, 0.05, 2);
  b.shape([at(-16, -23), at(16, -23), at(16, 23), at(-16, 23)], [P[0] * d, P[1] * d, P[2] * d, 1], M.PAPER, 0.24, 2);
  for (const u of [9, 2]) b.tube([at(u, 18), at(u, -10)], [1.8 * s, 1.2 * s], INK, M.BODY, 0, 0);
  b.shape([at(-12, -18), at(-2, -18), at(-2, -8), at(-12, -8)], SEAL, M.BODY, 0.2, 1);
  if (back) b.glow(x, y, 60, [0.4, 0.95, 1, 1], 0.8);
}

// the seal: gold leaf on top of something else. w: how wide
function sealBox(b, x, y, w, r) {
  const h = w * 0.86,
    c = Math.cos(r),
    n = Math.sin(r),
    at = (u, v) => [x + u * c - v * n, y + u * n + v * c];
  if (w < 4) return;
  b.shape([at(-w / 2, 0), at(w / 2, 0), at(w / 2, h * 0.76), at(-w / 2, h * 0.76)], DEEP, M.BODY, 0.05, 6);
  b.shape(
    [at(-w * 0.45, h * 0.05), at(w * 0.45, h * 0.05), at(w * 0.45, h * 0.71), at(-w * 0.45, h * 0.71)],
    GILT,
    M.BODY,
    0.2,
    6,
  );
  b.shape([at(-w / 2, 0), at(w / 2, 0), at(w / 2, h * 0.12), at(-w / 2, h * 0.12)], SEAL, M.BODY, 0.12, 3);
  b.shape([at(-w * 0.2, h * 0.76), at(w * 0.2, h * 0.76), at(w * 0.14, h), at(-w * 0.14, h)], GILT, M.BODY, 0.2, 4);
}
// one half of it: a radish
function half(b, x, y, w, e, k) {
  const h = w * 0.7,
    r = e * -0.5 * k,
    c = Math.cos(r),
    n = Math.sin(r),
    at = (u, v) => [x + e * u * c - v * n, y + e * u * n + v * c];
  b.shape([at(0, 0), at(w / 2, 0), at(w / 2, h), at(0, h)], GILT, M.BODY, 0.16, 5);
  b.shape([at(-6, 2), at(8, 2), at(11, h - 3), at(-4, h - 3)], WHITE, M.BODY, 0.4, 3);
  b.shape([at(-6, 2), at(-1, 2), at(0, h - 3), at(-4, h - 3)], PEEL, M.BODY, 0.2, 2);
}

// it stands about for a while, with a flat top
class Seal {
  constructor(o, x, y, B) {
    Object.assign(this, { o, g: o.g, x, y, w: B.top * 1.12, B, t: 0, k: 0 });
    this.plat = {
      x0: x - 75,
      x1: x + 75,
      y: y + 110,
      h: 20,
      t: 'wood',
      thin: true,
      float: true,
      move: true,
      hide: true,
      bare: true,
    };
    o.g.level.plats.push(this.plat);
  }

  over() {
    this.t = Math.max(this.t, this.B.stays);
  }

  leave() {
    const L = this.g.level.plats,
      i = L.indexOf(this.plat);
    if (i >= 0) L.splice(i, 1);
    return false;
  }

  step(dt, g) {
    this.t += dt;
    const p = g.player,
      a = p.st === 'atk' && p.atk;
    if (this.gone) return this.leave();
    // the heavy blow: there is something white in it
    if (
      !this.split &&
      a &&
      isChargedStrike(a) &&
      p.t >= a.t0 &&
      Math.abs(p.x + p.f * 70 - this.x) < 150 &&
      p.y < this.y + 160
    ) {
      this.split = 0.001;
      this.leave();
      g.sfx('break');
      g.shake(10);
      g.fx.petals(this.x, this.y + 60, 26, [WHITE, PEEL, GILT], 560, 0.1);
      g.popAt(this.x, this.y + 190, '空心', { size: 7, color: '#ffffff', glow: '0 0 18px #608040', life: 900 });
    }
    if (this.split) return (this.split += dt) < 1.6 ? undefined : this.leave();
    if (this.t > this.B.stays) {
      this.k += dt * 3;
      if (this.k > 1) return this.leave();
    }
  }

  draw(b) {
    if (this.split) {
      const k = clamp(this.split * 4);
      for (const e of [-1, 1]) half(b, this.x + e * (20 + 40 * E.out(k)), this.y, this.w, e, k);
      return;
    }
    const late = this.t > this.B.stays - 0.7 ? Math.sin(this.t * 60) * 2 : 0;
    sealBox(b, this.x + late, this.y - this.k * 130, this.w, hash(this.x) * 0.02);
  }
}
