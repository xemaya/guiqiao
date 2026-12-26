// 铜面武生: a stage general behind his flags. From the front they take the edge off everything.
// What he asks: go through his charge (K), he cannot stop himself and shows his back; or hew the flags down (J, six times); turning his sweep loosens half of them.
import { clamp, damp, PI, E, rnd, sign, chance } from '../util.js';
import { M } from '../batch.js';
import { Sent } from '../hazards.js';
import { Soldier } from './soldier.js';
import { PALE } from './foe.js';

const N = {
  hp: 190,
  w: 30,
  h: 192,
  dmg: 14,
  sp: 230,
  want: 235,
  heavy: true,
  sure: 1,
  cast: 'foes',
  as: 'spear',
  fig: { lamp: 34, hip: 90, scale: 1.16 },
  tint: [1.0, 0.86, 0.5, 1],
  step: 4.6,
  rack: 6, // cuts from the front until the flags are down
  through: 0.3, // what of a sheath gets past them
};
const BLOW = {
  sweep: { wind: 0.65, time: 0.4, rest: 0.75, push: 480 },
  // half the picture, straight on; bare: how long he shows his back when she went through him
  charge: { wind: 0.75, time: 0.62, rest: 0.7, red: 1, push: 1050, add: 4, bare: 1.2 },
  hurl: { wind: 0.6, time: 0.3, rest: 0.6, d: 11, v: 900, empty: 1.5 },
};
const CLOTH = [
  [0.62, 0.09, 0.06, 1],
  [0.72, 0.5, 0.16, 1],
  [0.1, 0.2, 0.34, 1],
  [0.6, 0.1, 0.07, 1],
];

export class Wu extends Soldier {
  static is = {
    name: '铜面武生',
    rank: '精英',
    moves: { sweep: ['靠旗横扫', '白'], charge: ['冲撞', '红'], hurl: ['掷旗', '弹'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.rack = N.rack;
    this.shake = 0;
  }

  get moves() {
    return ['sweep', 'charge', 'hurl'];
  }

  may(d, up) {
    if (up > 130) return ['hurl'];
    const L = super.may().filter((m) => (m === 'sweep' ? d < 330 : d > (m === 'charge' ? 150 : 210)));
    return L.length ? L : ['sweep'];
  }

  get shielded() {
    return this.rack > 0 && this.awake && !this.agape && !this.past;
  }

  loosen(k) {
    if (this.rack <= 0) return;
    this.rack = Math.max(0, this.rack - k);
    this.shake = 1;
    if (this.rack > 0) return;
    const g = this.g;
    g.sfx('break');
    g.popAt(this.x, this.y + this.h + 56, '旗散', { size: 7, color: '#ffe3ae', glow: '0 0 20px #d03a10', life: 700 });
    g.fx.petals(this.x - this.f * 30, this.y + 170, 26, CLOTH, 620, 0.2);
    this.open(1.5);
  }

  onHit(a) {
    const front = Math.sign(-a.dir) === this.f;
    if (this.shielded && front && !a.pierce) {
      const g = this.g;
      g.sfx('clang');
      g.fx.spark(this.x + this.f * 60, this.cy + 20, a.dir > 0 ? PI : 0, 9);
      this.rig.squash(-1.6);
      this.hp = Math.max(1, this.hp - a.dmg * 0.12);
      if (this.st !== 'wind' && this.st !== 'hit') this.vx = a.dir * 120;
      g.stop(0.03);
      this.loosen(a.heavy ? 2 : 1);
      return false;
    }
    return super.onHit(a);
  }

  onCut(n, lines, ins, gold) {
    if (!this.shielded) return super.onCut(n, lines, ins, gold);
    const g = this.g;
    this.marks.length = 0;
    this.spend();
    this.hp = Math.max(1, this.hp - (24 * n + (ins ? 30 : 0) + gold * 16) * N.through);
    this.rig.flash = 0.08;
    this.refuse('旗');
    g.sfx('clang');
    g.fx.spark(this.x, this.cy, PI / 2, 14, [0.6, 0.95, 1, 1], 900, 1);
    this.loosen(n);
    return false;
  }

  // half of the flags are loose; the other half still stands before him
  onParry(p, fine) {
    this.rig.flash = 0.05;
    this.rig.squash(3);
    if (this.act && this.act.sweep) this.loosen(N.rack / 2);
    if (this.agape) return;
    this.stun = fine ? 0.8 : 0.4;
    this.to('hurt');
    this.vx = sign(this.x - p.x) * 200;
  }

  // nothing in front of him for so long
  open(t) {
    super.open(t);
    this.agape = 1;
  }

  // she went through him while he was running: he runs on
  onFoiled() {
    if (this.st !== 'hit' || !this.act.run || this.past) return;
    this.past = 1;
    this.stop_ = this.t;
  }

  gotBack() {
    const g = this.g;
    if (this.gone) return;
    g.sfx('hitBig');
    this.rig.flash = 0.07;
    this.hp = Math.max(1, this.hp - 14);
    this.loosen(1);
    this.open(BLOW.hurl.empty);
    g.popAt(this.x, this.y + this.h + 40, '空', { size: 7, color: '#ffe3ae', glow: '0 0 16px #000', life: 600 });
  }

  update(dt) {
    super.update(dt);
    this.shake = damp(this.shake, 0, 6, dt);
    if (this.st !== 'hit' && this.st !== 'hurt') this.past = this.agape = 0;
  }

  // ---- what he does
  sweep() {
    const g = this.g;
    this.melee(BLOW.sweep, {
      sweep: 1,
      w: [
        [0.3, 'wind', { x: 0 }, { x: -16, r: 0.05 }],
        [0.5, 'wind', { x: -16, r: 0.05 }, { x: -30, r: 0.1, k: -0.06 }],
      ],
      hit: [
        [0.1, 'thrust', { sx: 1.24, sy: 0.94, x: 30 }, { x: 14 }],
        [0.6, 'thrust', { x: 14 }, {}],
      ],
      aim: () => this.t < 0.35 && (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        this.vx = this.f * BLOW.sweep.push;
        g.sfx('swing', 3);
        this.arc(0, 112, 120, 300, { a0: 2.8, a1: -0.8, sq: 0.36, life: 0.26 });
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 8, dt);
        if (this.t < 0.14) this.hitbox(125, 96, 150, 48);
      },
    });
  }

  charge() {
    const g = this.g;
    this.past = 0;
    this.do(BLOW.charge, {
      run: 1,
      w: [
        [0.3, 'slam', { x: 0, sy: 1 }, { x: -18, sy: 0.94 }],
        [0.6, 'slam', { x: -18, sy: 0.94 }, { x: -44, sy: 0.88, r: -0.05 }],
      ],
      hit: [
        [0.1, 'walk1', { sx: 1.16, r: -0.2 }, { r: -0.16 }],
        [0.13, 'walk0', { r: -0.16 }, { r: -0.2 }],
        [0.13, 'walk1', { r: -0.2 }, { r: -0.16 }],
        [0.13, 'walk0', { r: -0.16 }, { r: -0.2 }],
        [0.6, 'walk1', { r: -0.2 }, { r: 0.1, x: -10 }],
      ],
      aim: () => this.t < 0.4 && (this.f = sign(g.player.x - this.x || 1)),
      go: () => g.sfx('dash', 1),
      tick: (dt) => {
        const run = this.t < 0.52;
        this.vx = run ? this.f * BLOW.charge.push : damp(this.vx, 0, 7, dt);
        if (chance(dt * 40)) g.fx.dust(this.x - this.f * 30, this.y, 1, -this.f);
        if (run && !this.past) this.hitbox(56, 92, 58, 56, this.dmg + BLOW.charge.add);
        if (this.past && this.t > this.stop_ + 0.12) {
          // his back is to her now, and stays so
          g.popAt(this.x, this.y + this.h + 50, '背后', {
            size: 6,
            color: '#ffe9b8',
            glow: '0 0 16px #000',
            life: 700,
          });
          this.stun = BLOW.charge.bare;
          this.vx = this.f * 420;
          this.to('hurt');
        }
      },
    });
  }

  hurl() {
    const g = this.g,
      B = BLOW.hurl;
    this.do(B, {
      w: [
        [0.3, 'leap', { y: 0 }, { y: 8, r: 0.1 }],
        [0.4, 'leap', { y: 8, r: 0.1 }, { y: 4, x: -16, r: 0.2 }],
      ],
      hit: [
        [0.1, 'thrust', { sx: 1.16, x: 16, r: -0.06 }, { x: 6 }],
        [0.5, 'thrust', { x: 6 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        const p = g.player,
          x = this.x + this.f * 70,
          y = this.y + 150,
          a = Math.atan2(p.cy - y, p.x - x);
        g.sfx('swing', 2);
        g.haz.push(new Sent(this, x, y, Math.cos(a) * B.v, Math.sin(a) * B.v, B.d, { life: 1.5, paint: flag }));
      },
    });
  }

  // four flags at his back, as many of them upright as are left
  draw(b) {
    this.flags(b);
    super.draw(b);
  }

  flags(b) {
    if (this.rack <= 0) return;
    const f = this.f,
      up = Math.ceil((this.rack / N.rack) * 4),
      down = this.st === 'hurt' ? 0.5 : 0;
    for (let i = 0; i < up; i++) {
      const a =
          PI / 2 +
          f * (0.24 + i * 0.27 + down * 0.4) +
          Math.sin(this.t * 3 + i) * 0.03 +
          this.shake * Math.sin(this.t * 50 + i) * 0.12,
        x = this.x - f * 14,
        y = this.y + 118;
      pennant(b, x, y, a, 128, f, CLOTH[i], this.t + i);
    }
  }
}

// a pole and a three-cornered cloth. a: which way the pole points; f: the side the cloth does not hang to
function pennant(b, x, y, a, L, f, c, t, e = 0.04) {
  const X = x + Math.cos(a) * L,
    Y = y + Math.sin(a) * L,
    nx = -Math.sin(a) * f,
    ny = Math.cos(a) * f,
    w = Math.sin(t * 5) * 7;
  b.tube(
    [
      [x, y],
      [X, Y],
    ],
    [2.6, 1.6],
    [0.16, 0.1, 0.06, 1],
    M.BODY,
    0,
  );
  b.shape(
    [
      [X, Y],
      [X - Math.cos(a) * 66, Y - Math.sin(a) * 66],
      [X - Math.cos(a) * 30 + nx * 74, Y - Math.sin(a) * 30 + ny * 74 + w],
    ],
    c,
    M.BODY,
    e,
    7,
  );
}

// one of them in the air: a white rim round it, it can be sent back
function flag(b, q) {
  const a = q.t * 15,
    c = q.back ? [0.5, 1, 1, 1] : PALE;
  b.glow(q.x, q.y, 74, c, 0.4);
  for (const [k, col, e] of [
    [1.22, c, 1.2],
    [1, CLOTH[0], 0.06],
  ]) {
    const P = [0, 2.3, 4.0].map((d) => [q.x + Math.cos(a + d) * 40 * k, q.y + Math.sin(a + d) * 40 * k]);
    b.shape(P, col, e > 1 ? M.GLOW : M.BODY, e, 4);
  }
}
