// 九韶钟官: while the bell rings everybody dances, and if it stopped they would stop, so he has not dared to stop for a hundred years. One arm has grown longer than the other.
// What he asks: do not forget who stands at the back. He strikes, and those in front stand under golden bells no blade goes into. Send his ring home (J) and all the bells break at once.
import { clamp, damp, hex, PI, sign, TAU } from '../util.js';
import { M } from '../batch.js';
import { Ring } from '../hazards.js';
import { loose } from './freed.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 150,
  w: 36,
  h: 200,
  dmg: 14,
  sp: 190,
  want: 430,
  far: 780,
  heavy: true,
  sure: 1,
  as: 'brute',
  step: 5,
  bob: 4,
  fig: { lamp: 0, hip: 90, first: 'walk0', scale: 0.86 },
  poses: { sleep: 'walk0' },
  tint: [0.66, 0.92, 0.84, 1],
  most: 2, // so many bells at a time
  daze: 1.5,
};
const BLOW = {
  huan: { wind: 1.0, time: 0.3, rest: 1.0, v: 600, d: 11 },
  zhao: { wind: 1.2, time: 0.3, rest: 0.6, lead: -9 }, // hurts nobody: no flash
  dao: { wind: 1.0, time: 0.35, rest: 0.9, red: 1, d: 15, r: 74 },
};
const BRONZE = hex(0x4f8270),
  DARK = hex(0x20382f),
  GILT = hex(0xd8a64a),
  GOLD = [1, 0.8, 0.36, 1],
  RED = [1, 0.12, 0.05, 1];

export class Zhong extends Soldier {
  static is = {
    name: '九韶钟官',
    rank: '精英',
    moves: { huan: ['金环', '弹'], zhao: ['罩钟', '无'], dao: ['倒钟', '地'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.under = []; // who stands under a bell of his
    this.swing = 0;
    this.shook = 0;
  }

  get moves() {
    return ['huan', 'zhao', 'dao'];
  }

  get mates() {
    return this.g.foes.filter(
      (e) => e !== this && !e.gone && !e.lamp && !e.boss && e.kind !== this.kind && e.awake && e.rig && !e.bell,
    );
  }

  may(d) {
    if (this.mates.length && this.under.length < N.most && this.lastMove !== 'zhao') return ['zhao'];
    return this.lastMove === 'huan' ? ['dao'] : ['huan'];
  }

  // ---- the bells
  break_() {
    const g = this.g;
    for (const e of this.under) lift(e, true);
    if (this.under.length) g.sfx('break');
    this.under = [];
  }

  // one of his rings, come home
  gotBack() {
    const g = this.g;
    if (this.gone) return;
    this.rig.flash = 0.08;
    this.shook = 1;
    g.sfx('gong');
    g.sfx('hitBig');
    g.shake(9);
    g.fx.ring(this.x, this.y + 110, 230, GOLD, 2, 0.4);
    g.popAt(this.x, this.y + this.h + 60, '哑', { size: 8, color: '#ffe9b8', glow: '0 0 18px #7a4300', life: 700 });
    this.break_();
    this.hp -= 36;
    if (this.hp <= 0) return void this.kill();
    this.rig.stop();
    this.open(N.daze);
  }

  // the bell comes off him and stands on the ground; he crawls out from under it with his hands over his ears
  kill() {
    if (this.gone) return;
    this.break_();
    this.g.sfx('gong');
    this.g.shake(8, 0, -6);
    this.rig.S = 0.62;
    const x = this.x + this.f * 74;
    loose(this, (b, q) => bellOf(b, x, q.y + 6, 1, { t: q.t }), '停');
  }

  dead() {
    this.break_();
    super.dead();
  }

  update(dt) {
    super.update(dt);
    if (this.gone) return;
    this.under = this.under.filter((e) => !e.gone && e.bell);
    this.shook = damp(this.shook, 0, 2.4, dt);
    for (const e of this.under) e.bell.k = damp(e.bell.k, 1, 9, dt);
    // before the ring comes, the bell he wears begins to swing
    this.swing = damp(this.swing, this.st === 'wind' && this.lastMove === 'huan' ? 1 : 0, 5, dt);
  }

  // 金环
  huan() {
    const g = this.g,
      B = BLOW.huan;
    this.do(B, {
      w: [
        [0.5, 'over', { y: 0 }, { x: -8, r: 0.05 }],
        [0.6, 'over', { x: -8, r: 0.05 }, { x: -16, r: 0.12, sy: 1.04 }],
      ],
      hit: [
        [0.09, 'crush', { sy: 0.84, sx: 1.1, x: 10 }, { x: 4 }],
        [0.5, 'crush', { x: 4 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        this.shook = 1;
        g.sfx('gong');
        g.shake(5);
        g.haz.push(new Ring(this, this.x + this.f * 40, this.y, this.f, B.v, B.d));
      },
    });
  }

  // 罩钟: whoever stands in front gets a bell put over him
  zhao() {
    const g = this.g,
      L = this.mates
        .sort((a, b) => Math.abs(a.x - g.player.x) - Math.abs(b.x - g.player.x))
        .slice(0, N.most - this.under.length);
    this.on = L;
    this.do(BLOW.zhao, {
      w: [[1.2, 'side', { r: 0 }, { r: 0.05, x: -6 }]],
      hit: [[0.4, 'sweep', { x: 8 }, {}]],
      go: () => {
        for (const e of L) {
          if (e.gone || e.bell || this.under.length >= N.most) continue;
          cover(e);
          this.under.push(e);
        }
        this.shook = 0.6;
        g.sfx('gong');
      },
    });
  }

  // 倒钟: the shadow first
  dao() {
    const g = this.g,
      p = g.player,
      B = BLOW.dao;
    let q = null;
    this.do(B, {
      w: [[1, 'over', { y: 0 }, { y: 6, sy: 1.05 }]],
      hit: [[0.35, 'crush', { sy: 0.88 }, {}]],
      aim: (dt) => {
        this.f = sign(p.x - this.x || 1);
        if (!q) {
          const [a, b] = g.bounds(),
            x = clamp(p.x + p.vx * 0.15, a + 60, b - 60);
          q = new Down(this, x, g.level.floorAt(x, p.y + 60) || 0, B.wind, B.d, B.r);
          g.haz.push(q);
        }
        if (this.t < 0.45) q.x = damp(q.x, p.x, 9, dt);
      },
    });
    this.fell_ = () => q && !q.hit && (q.gone = 1);
  }

  to(st) {
    // struck out of it: the bell does not come
    if (st === 'hurt' && this.fell_) this.fell_();
    if (st !== 'wind') this.fell_ = null;
    super.to(st);
  }

  // the flash is on the clapper, or on the place where it comes down
  glint(red) {
    const g = this.g;
    if (!red) return; // the ring has a light of its own, and shows it when it is near her
    const q = g.haz.find((h) => h instanceof Down && h.from === this);
    if (!q) return;
    g.sfx('glint');
    g.fx.glint(q.x, q.y + 50, RED, 1.4);
    this.rig.hot = 2;
  }

  glow() {}

  draw(b) {
    super.draw(b);
    const w =
      Math.sin(this.t * 12) * 0.12 * this.swing +
      Math.sin(this.t * 34) * 0.07 * this.shook +
      (this.st === 'hurt' ? 0.16 : 0);
    bellOf(b, this.x, this.y + 62, 1, { tilt: w * this.f, t: this.t, lit: this.swing });
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone) return;
    for (const e of this.under) glassBell(b, e);
    if (this.st === 'wind' && this.lastMove === 'zhao')
      for (const e of this.on) {
        if (e.gone) continue;
        const k = clamp(this.t / BLOW.zhao.wind);
        b.seam(this.x, this.y + 130, e.x, e.y + e.h, 3 + 4 * k, [1, 0.8, 0.36, 0.2 + 0.5 * k], M.SEAM, 0.6);
        b.glow(e.x, e.y + e.h + 30, 60 * k, GOLD, 0.7 * k);
      }
  }
}

// ---- a golden bell over somebody. Whatever hits him rings, and that is all
export function cover(e) {
  const g = e.g,
    ring = (x) => {
      e.bell.rang = 1;
      g.sfx('gong');
      g.fx.spark(x, e.cy, 0, 7, GOLD, 600, 1.2);
      e.refuse('当', e.h + 60, 0.9);
    };
  e.bell = { k: 0, rang: 0, s: Math.max(0.9, e.h / 176) };
  e.onHit = (a) => {
    ring(e.x - a.dir * 40);
    g.stop(0.03);
    return false;
  };
  e.onCut = (n, lines, ins, gold, L = []) => {
    // a thread is not under the bell with her
    if (e.strung && e.strung(L)) {
      lift(e);
      return e.onCut(n, lines, ins, gold, L);
    }
    e.marks.length = 0;
    ring(e.x);
    return false;
  };
  g.fx.ring(e.x, e.y + e.h / 2, 150, GOLD, 1.4, 0.4);
}

function lift(e, burst) {
  if (!e.bell) return;
  delete e.onHit;
  delete e.onCut;
  e.bell = null;
  if (!burst || e.gone) return;
  const g = e.g;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.fx.add({
      x: e.x + Math.cos(a) * 46,
      y: e.cy + Math.sin(a) * 80,
      vx: Math.cos(a) * 340,
      vy: Math.sin(a) * 260 + 160,
      g: 1200,
      drag: 0.6,
      vr: 5,
      life: 0.9,
      size: 20,
      c: GOLD,
      m: M.PETAL,
      e: 0.5,
    });
  }
  g.fx.ring(e.x, e.cy, 170, GOLD, 2, 0.4);
}

// one bell, upside down over her head, and its shadow under her feet
class Down {
  constructor(from, x, y, wait, dmg, r) {
    Object.assign(this, { from, x, y, wait, dmg, r, t: 0 });
  }

  step(dt, g) {
    this.t += dt;
    if (this.gone) return false;
    const p = g.player,
      k = this.t - this.wait;
    if (k > 0 && !this.hit) {
      this.hit = 1;
      g.sfx('gong');
      g.sfx('slam');
      g.shake(11, 0, -9);
      g.fx.ring(this.x, this.y + 6, 190, GOLD, 1.6, 0.4, 0.25);
      g.fx.dust(this.x, this.y, 12, 0);
      if (Math.abs(p.x - this.x) < this.r && p.y < this.y + 170 && p.y > this.y - 30)
        p.hurt(this.dmg, sign(p.x - this.x), this.from, true);
    }
    return k < 0.7;
  }

  draw(b) {
    const k = this.t - this.wait,
      u = clamp(this.t / this.wait);
    if (k < 0) {
      b.quad(this.x, this.y + 4, this.r * (1.2 + 0.8 * u), 20, 0, [0, 0, 0, 0.2 + 0.4 * u], M.DISC, 0);
      b.quad(this.x, this.y + 4, this.r * 2.1, 24, 0, RED, M.RING, 0.8 + u, 0.3);
      bellOf(b, this.x, this.y + 40 + -k * 1900, 1.35, { t: this.t });
    } else
      bellOf(b, this.x, this.y + 4, 1.35, {
        t: this.t,
        a: clamp((0.7 - k) * 4),
        tilt: Math.sin(k * 30) * 0.05 * (1 - k),
      });
  }
}

// a chime bell of bronze: x, y its mouth. o: tilt, a, lit
export function bellOf(b, x, y, s = 1, o = {}) {
  const c = Math.cos(o.tilt || 0),
    n = Math.sin(o.tilt || 0),
    a = o.a === undefined ? 1 : o.a,
    H = 118,
    at = (u, v) => [x + (u * c + (H - v) * n) * s, y + (v + u * n * 0.3) * s],
    q = (C, k = 1) => [C[0] * k, C[1] * k, C[2] * k, a];
  b.shape(
    [at(-58, 0), at(-30, 9), at(0, 12), at(30, 9), at(58, 0), at(47, 60), at(38, H), at(-38, H), at(-47, 60)],
    q(DARK),
    M.BODY,
    0.02,
    5,
  );
  b.shape(
    [at(-52, 5), at(-28, 14), at(0, 17), at(28, 14), at(52, 5), at(42, 60), at(34, H - 5), at(-34, H - 5), at(-42, 60)],
    q(BRONZE, 1 + (o.lit || 0) * 0.5),
    M.BODY,
    0.06 + (o.lit || 0) * 0.3,
    7,
  );
  for (const v of [34, 62, 92])
    b.tube([at(-46 + v * 0.1, v), at(0, v + 3), at(46 - v * 0.1, v)], [2, 2.4, 2], q(GILT, 0.8), M.BODY, 0.1, 0);
  // nine knobs on each face, as on every bell of that kind
  for (const v of [70, 80])
    for (let i = -2; i <= 2; i++) if (i) b.disc(...at(i * 13, v), 3.4 * s, q(GILT), M.BODY, 0.14, 8);
  b.tube([at(-10, H), at(0, H + 20), at(10, H)], [4, 5, 4], q(DARK), M.BODY, 0.04);
}

// 金钟罩: one sees through it
function glassBell(b, e) {
  const { k, s } = e.bell,
    w = 74 * s,
    h = (e.h + 34) * k,
    x = e.x,
    y = e.y - 6,
    q = Math.sin(e.g.t * 3) * 0.05,
    P = (g) => [
      [x - w - g, y],
      [x + w + g, y],
      [x + w * 0.8 + g, y + h * 0.5],
      [x + w * 0.52 + g, y + h * 0.9],
      [x, y + h + g],
      [x - w * 0.52 - g, y + h * 0.9],
      [x - w * 0.8 - g, y + h * 0.5],
    ];
  b.shape(P(0), [1, 0.76, 0.3, 0.2 + q], M.GLOW, 0.24, 6);
  const L = P(3);
  b.tube(
    [...L, L[0]],
    [...L, L[0]].map(() => 3.4),
    [1, 0.84, 0.44, 0.85 * k],
    M.GLOW,
    0.8,
    0,
  );
  for (const v of [0.24, 0.66])
    b.tube(
      [
        [x - w * (1 - v * 0.4), y + h * v],
        [x, y + h * v - 8],
        [x + w * (1 - v * 0.4), y + h * v],
      ],
      [1.6, 2, 1.6],
      [1, 0.84, 0.44, 0.5 * k],
      M.GLOW,
      0.5,
      0,
    );
  b.glow(x, y + h * 0.5, 120 * s, GOLD, 0.16 * k);
}
