// 监河侯 · 虚诏: the official who used to look after this river. Asked for water he promises it; any day now, for a hundred years.
// What he asks: do not run after him, his chair is faster. Three empty places hang in front of him. Send his flying edicts back (J): one of a volley sticks to one place.
// Three of them, and the whole wall of paper behind his chair comes down on his own head.
import { chance, clamp, damp, E, hash, hex, lerp, PI, rnd, sign } from '../util.js';
import { relic, rupture } from '../drawings/relics.js';
import { mark } from '../drawings/strikes.js';
import { cutout } from '../drawings/cutout.js';
import { M } from '../batch.js';
import { isChargedStrike } from '../combat/tuning.js';
import { Sent } from '../hazards.js';
import { floorMark } from './ge.js';
import { roomFor, glide } from './footwork.js';
import { Mid } from './mid.js';

const N = {
  name: '监河侯',
  sub: '虚诏',
  hp: 1900,
  need: 1e9,
  w: 44,
  h: 210,
  cast: 'barge',
  as: 'hou',
  fig: {
    scale: 0.98,
    lamp: 0,
    names: { sleep: 'stand', side: 'wind', walk0: 'stand', walk1: 'stand', kneel: 'hurt', crush: 'dance' },
  },
  guard: {
    school: '诏书',
    answer: '弹回飞诏',
    punishLimit: 0.34,
    bank: 0.022,
    opening: 0.017,
    sealed: 0.045,
    n: 3,
    through: 0.4,
    open: 3,
    worth: 1.7,
  },
  rest: 0.35,
  near: 235, // closer than this, and he is off to the other end
  slide: 1570,
  held: 3, // a sleeve that has been turned: so long he stays where he is
  half: 0.5, // from here on it rains edicts twice
  fei: { wind: 0.65, d: 11, v: 700, fan: 0.17 },
  yu: { wind: 0.8, d: 14, step: 116, again: 0.6 },
  yin: { wind: 1.0, d: 17, r: 136, stays: 4, top: 128 },
  fu: { wind: 0.6, d: 12 },
};
const TELL = { k: ['飞诏到身前，单按', ['guard'], '打回去'], big: '还他三张诏书' },
  GILT = hex(0xe8b84c),
  PAPER = hex(0xf0cf78),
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
    // One transform raises both the robe and its attack socket while the chair is intact.
    const rig = this.rig,
      update = rig.update;
    rig.update = (dt, x, y, ...rest) => update.call(rig, dt, x, y + this.seat, ...rest);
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
    if (this.shy) yield* this.slide();
    else {
      const side = sign(p.x - this.x || 1);
      const v = this.stuck > 0 ? 0 : side * (Math.abs(p.x - this.x) > 530 ? 405 : -330);
      this.tick = (dt) => {
        this.f = sign(p.x - this.x || 1);
        this.vx = damp(this.vx, v, 10, dt);
      };
      yield w;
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
    return (
      this.stuck <= 0 && (this.last === 'fu' || this.last === 'yin') && Math.abs(this.g.player.x - this.x) < N.near
    );
  }

  get challengeWindow() {
    const p = this.g.player;
    return (
      !!this.g.challenge &&
      !this.over &&
      !this.open &&
      this.g.haz.some(
        (h) =>
          h.from === this &&
          h.volley &&
          !h.volley.one &&
          !h.back &&
          !h.spent &&
          (p.x - h.x) * h.vx >= -h.r * Math.abs(h.vx) &&
          Math.hypot(h.x - p.x, (h.y - p.cy) * 0.6) < 310,
      )
    );
  }

  get challengeCue() {
    if (this.challengeWindow) return '单按 J 返诏';
    if (this.move === 'yin' && this.mark) return '避开印记';
    if (this.move === 'fu') return '格袖卡椅';
    if (this.move === 'fei') return '等诏近身';
    if (this.move === 'yu') return '避开诏雨';
  }

  choose() {
    // Smash the hollow seal with a committed heavy cut: the servants
    // stop the chair. He must answer with a stationary, returnable fan.
    if (this.sealReply) {
      this.sealReply = false;
      return 'fei';
    }
    if (this.g.challenge) {
      // Each fan is earned with a dodge. If she closes in, turning the
      // sleeve pins the chair for the next return.
      const beat = this.n++ % 4;
      if (beat === 0) return 'yin';
      if (beat === 2) return Math.abs(this.g.player.x - this.x) < N.near ? 'fu' : 'yu';
      return 'fei';
    }
    if (Math.abs(this.g.player.x - this.x) < N.near) {
      // The blocked chair cannot roll, but he can stamp the boards.
      if (this.last === 'fu') return 'yin';
      if (this.last !== 'yin') return 'fu';
    }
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
    yield 0.08;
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
    yield N.fei.wind - 0.34;
    this.tick = null;
    const target = [p.x, p.cy];
    this.glintJaw(false);
    yield 0.34;
    this.rig.play('h', [
      [0.12, 'cut', { sx: 1.12, x: 18 }, { x: 8 }],
      [0.6, 'cut', { x: 8 }, {}],
    ]);
    g.sfx('silk');
    g.sfx('swing', 2);
    const x = this.x + this.f * 74,
      y = this.y + 128,
      a = Math.atan2(target[1] - y, target[0] - x),
      volley = { fan: [] };
    for (let i = 0; i < 5; i++) {
      const u = a + (i - 2) * N.fei.fan;
      g.haz.push(
        new Sent(this, x, y, Math.cos(u) * N.fei.v, Math.sin(u) * N.fei.v, N.fei.d, {
          life: 2.2,
          r: 44,
          volley,
          single: g.tries < 2,
          paint: (o, q) => edict(o, q.x, q.y, Math.sin(q.t * 9 + i) * 0.5 + (q.vx < 0 ? 0.2 : -0.2), 1, q.back),
        }),
      );
    }
    volley.fan = g.haz.filter((q) => q.volley === volley);
    if (!this.taught && !g.hintNow) {
      this.taught = true;
      g.hintNow = TELL;
      g.after(5, () => {
        if (g.hintNow === TELL) g.hintNow = null;
      });
    }
    // Recoil with the volley. Reflected edicts follow the chair, so
    // giving it room does not spoil a successful return.
    if (this.stuck > 0) yield 0.34;
    else yield* glide(this, roomFor(this, 625, 0, 130), 0.46);
    // Below half he unfolds a second, narrow fan. Meeting a single
    // scroll or breaking the dropped seal suppresses the entire answer.
    const stopped = () => volley.one || this.stuck > 0 || volley.fan.some((q) => q.back);
    if (this.hp >= this.maxHp * N.half || this.relief || stopped() || p.dead) return;
    const d = p.x - this.x;
    if (Math.abs(d) < 289) return;
    this.f = sign(d);
    const X = this.x + this.f * 82,
      Y = this.y + 152;
    this.reissue = { x: X, y: Y, t: 0 };
    this.tick = (dt) => {
      this.reissue.t += dt;
    };
    this.rig.play('recall', [[0.57, 'wind', { x: 1 }, { x: -19, r: 0.09 }]]);
    yield 0.25;
    if (!stopped()) {
      const aim = Math.atan2(p.cy - Y, p.x - X);
      this.glintJaw(false);
      yield 0.34;
      if (!stopped()) {
        this.rig.play('send', [[0.38, 'cut', { x: 13 }, { x: 2 }]]);
        g.sfx('silk');
        for (const i of [-1, 0, 1]) {
          const a = aim + i * 0.24;
          g.haz.push(
            new Sent(this, X, Y, Math.cos(a) * 709, Math.sin(a) * 709, N.fei.d, {
              life: 2,
              r: 44,
              volley,
              single: g.tries < 2,
              paint: (b, q) => edict(b, q.x, q.y, Math.sin(q.t * 10 + i) * 0.36, 1, q.back),
            }),
          );
        }
      }
    }
    this.reissue = this.tick = null;
    yield 0.26;
  }

  // sent home: it sticks to one of the empty places. The others of the same volley only slap him
  gotBack(q) {
    const g = this.g;
    if (this.over) return;
    this.rig.flash = 0.06;
    g.sfx('wipe');
    if (q.volley.one || this.open) return;
    q.volley.one = 1;
    this.advance(this.maxHp * N.guard.sealed);
    const i = Math.max(0, Math.min(2, N.guard.n - this.left));
    this.pop[i] = 1;
    const [x, y] = this.place(i);
    this.writ = { x, y, f: this.f, t: 0 };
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
    if (this.stuck > 0) yield 0.35;
    else yield* glide(this, roomFor(this, 405, 260, 130), 0.48);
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
      if (m.t < B.wind - 0.42) {
        m.x = clamp(damp(m.x, p.x, 12, dt), a + 90, b - 90);
        this.f = sign(p.x - this.x || 1);
      }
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
    g.fx.impact(x, this.y, 260);
    const q = new Seal(this, x, this.y, B);
    this.seals.push(q);
    g.haz.push(q);
    yield 0.43;
  }

  // 拂袖
  *fu() {
    const g = this.g;
    this.rig.play('w', [
      [0.3, 'side', { x: 0 }, { x: -14, r: 0.06 }],
      [0.4, 'side', { x: -14, r: 0.06 }, { x: -22, r: 0.1 }],
    ]);
    yield* this.white(N.fu.wind);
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
    yield 0.32;
    this.still();
  }

  onParry(p, fine) {
    const snag = fine && this.st === 'fight' && !this.stuck;
    super.onParry(p, fine);
    if (this.over || this.last !== 'fu') return;
    if (snag) this.advance(this.maxHp * 0.02);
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
    if (this.opened) {
      // The wall never comes back whole. The already-seated edicts are
      // drawn by pips() and the count stays in sync with the chair.
      this.n = 0;
      this.left = this.opened === 1 && this.g.tries < 2 ? 2 : 1;
      this.G.tell = { ...TELL, big: this.left === 1 ? '还他一张诏书' : '还他两张诏书' };
    }
    this.stuck = 0;
  }

  update(dt) {
    super.update(dt);
    const g = this.g;
    const first = this.st === 'fight' && !this.over && !this.opened && this.left === N.guard.n;
    const near = first && Math.abs(g.player.x - this.x) < N.near;
    this.chase = near ? (this.chase || 0) + dt : Math.max(0, (this.chase || 0) - dt * 0.6);
    if (this.keepBack && g.hintNow === this.keepBack && (!first || Math.abs(g.player.x - this.x) > 340)) {
      g.hintNow = first ? TELL : null;
      if (first)
        g.after(2.4, () => {
          if (g.hintNow === TELL) g.hintNow = null;
        });
    }
    // Speak only once, to a player who has been following the litter.
    // The attack display is still free to announce a seal or sleeve.
    if (
      near &&
      this.chase >= 1.25 &&
      !this.keepBack &&
      (!g.hintNow || g.hintNow === TELL || g.hintNow === this.G.tell)
    ) {
      const h = (this.keepBack = { big: '先退开几步', k: ['等飞诏到身前，单按', ['guard'], '打回去'] });
      g.hintNow = h;
      g.after(4, () => {
        if (g.hintNow === h) g.hintNow = null;
      });
    }
    if (this.writ && (this.writ.t += dt) > 0.55) this.writ = null;
    this.stuck = Math.max(0, (this.stuck || 0) - dt);
    if (!this.pop) return;
    for (let i = 0; i < 3; i++) this.pop[i] = damp(this.pop[i], 0, 4, dt);
    if (!this.open && !this.over) this.wall = damp(this.wall, 1, 3, dt);
    this.seat = damp(this.seat, this.broke ? 0 : 46, 9, dt);
  }

  onBreak() {
    super.onBreak();
    this.reissue = null;
    this.sealReply = false;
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
    // The pole runs under the carved seat. The wrapped grips keep their red ties below it.
    const shake = this.stuck > 0 ? Math.sin(t * 34) * 2 : 0;
    o.tube(
      [
        [x - 116, y + 37 + shake],
        [x + 116, y + 37 - shake],
      ],
      [5, 5],
      POLE,
      M.BODY,
      0.04,
    );
    for (const side of [-1, 1])
      cutout(o, 'barge', 'seal.roll', x + side * 111, y + 34 - side * shake, 20, 54 * side, {
        angle: -PI / 2 - shake / 116,
        tint: [0.85, 0.7, 0.62, 1],
      });
    cutout(o, 'barge', 'seal.chair', x - f * 11, y + 107, 176 * f, 216);
  }
  front(o) {
    if (this.broke) return;
    const { x, y, f } = this;
    sealBox(o, x + f * 34, y + 70, 37, 0);
  }
  draw(b) {
    super.draw(b);
    if (this.lost) {
      const { x: X, y: Y, k } = this.lost;
      if (!k) sealBox(b, X, Y, 74, 0);
      else for (const e of [-1, 1]) half(b, X + e * (18 + 26 * E.out(k)), Y, 74, e, k);
    }
  }

  // Three closed ink scrolls. A returned order unfurls in gold at its own place.
  pips(b) {
    if (this.st === 'intro' || this.over || this.open) return;
    const filled = Math.round(N.guard.n - this.left);
    for (let i = 0; i < N.guard.n; i++) {
      const [x, y] = this.place(i),
        angle = 0.075 * Math.sin(this.t * 1.7 + i);
      if (i < filled) {
        const hit = this.pop[i];
        b.glow(x, y, 48 + hit * 56, [1, 0.7, 0.26, 1], 0.16 + hit * 0.55);
        edict(b, x, y, angle, 1.09 + hit * 0.23);
      } else {
        cutout(b, 'barge', 'seal.roll', x, y, -this.f * 26, 55, {
          angle,
          alpha: 0.78,
          tint: [0.035, 0.074, 0.23, 1],
        });
      }
    }
  }

  overlay(b) {
    super.overlay(b);
    if (this.writ) {
      const { x, y, f, t } = this.writ;
      const a = clamp(1 - t / 0.54);
      rupture(b, x, y, 167, t / 0.46, f, 'silk');
      mark(b, 'writ', x + f * 54 * t, y, 125, 36, -0.41 * f, a, 0.13);
    }
    if (this.reissue) {
      const { x, y, t } = this.reissue;
      relic(b, 'slips', x, y, 123 * this.f, 85, 0.26 * this.f * (1 - t), clamp(t * 8), 0.12);
    }
    if (this.mark) {
      const k = clamp(this.mark.t / this.mark.T),
        u = E.in(clamp((k - 0.62) / 0.38));
      floorMark(b, this.mark, this.y);
      sealBox(
        b,
        this.mark.x,
        this.y + lerp(520, 0, u),
        N.yin.top * 1.12 * clamp(k * 3),
        Math.sin(this.t * 3) * 0.03 * (1 - u),
      );
    }
  }
}

// a sheet of it: gilded, two lines of writing, and a red seal
function edict(b, x, y, r, s = 1, back = false, dim = 0) {
  const d = 1 - dim * 0.43;
  cutout(b, 'barge', 'seal.edict', x, y, 43 * s, 55 * s, {
    angle: r,
    tint: back ? [0.4, 1.24, 2.08, 1] : [d, d, d, 1],
    e: back ? 0.32 : 0.05,
  });
  if (back) b.glow(x, y, 60, [0.4, 0.95, 1, 1], 0.8);
}

// The upper face of the seal is the temporary landing surface, 150 by 110.
function sealBox(b, x, y, w, r) {
  if (w < 4) return;
  const h = (w * 110) / (N.yin.top * 1.12);
  cutout(b, 'barge', 'seal.gold', x, y + h * 0.5, (w * 150) / (N.yin.top * 1.12), h, { angle: r, e: 0.12 });
}
function half(b, x, y, w, e, k) {
  const h = w * 0.76,
    r = -e * 0.5 * k;
  cutout(b, 'barge', 'seal.half', x, y + h * 0.5, -e * w * 0.54, h, { angle: r });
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
      if (!this.o.over && this.o.st === 'fight') {
        this.o.advance(this.o.maxHp * 0.02);
        this.o.stuck = N.held;
        this.o.sealReply = true;
        g.fx.fracture(this.x, this.y + 88, p.f);
      }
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
      rupture(b, this.x, this.y + 86, 217, this.split / 0.6, -1, 'ink');
      for (const e of [-1, 1]) half(b, this.x + e * (20 + 40 * E.out(k)), this.y, this.w, e, k);
      return;
    }
    const late = this.t > this.B.stays - 0.7 ? Math.sin(this.t * 60) * 2 : 0;
    sealBox(b, this.x + late, this.y - this.k * 130, this.w, hash(this.x) * 0.02);
  }
}
