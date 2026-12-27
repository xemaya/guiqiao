// 扇: a dancer behind a fan. It turns every cut from the front until it is thrown, or broken, or gone around.
import { incoming } from '../drawings/strikes.js';
import { clamp, damp, hyp, E, rnd, sign, chance } from '../util.js';
import { Figure } from '../figure.js';
import { Soldier } from './soldier.js';
import { PALE } from './foe.js';

const N = { hp: 48, w: 24, h: 176, dmg: 12, sp: 340, want: 250, notice: 'dance' };
const BLOW = {
  whirl: { wind: 0.6, time: 0.75, rest: 0.75, red: 1, lead: 0.24, push: 860, d: 11 },
  boomerang: { wind: 0.55, time: 0.35, rest: 0.4, d: 12, v: 1050 }, // the fan itself; v: how fast it leaves the hand
};

export class Fan extends Soldier {
  static is = { name: '扇舞', moves: { whirl: ['旋身', '红'], boomerang: ['掷扇', '白'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
  }

  get moves() {
    return ['whirl', 'boomerang'];
  }

  may(d, up) {
    return up > 140 ? ['boomerang'] : super.may();
  }

  get shielded() {
    return !this.bare && this.awake && this.stun <= 0 && this.ground && this.st !== 'hit' && this.st !== 'wind';
  }

  onCut(...a) {
    const over = super.onCut(...a);
    if (!over) this.bare = false;
    return over;
  }

  stroll() {
    const s = clamp(Math.abs(this.vx) / this.sp, 0, 1.4),
      back = this.vx * this.f < 0 ? -1 : 1;
    return this.bare
      ? ['dance', { r: Math.sin(this.t * 3) * 0.04, y: 4 + Math.sin(this.t * 3) * 3 }]
      : s > 0.3 && back > 0
        ? ['glide', { y: 8 + Math.sin(this.t * 5) * 4, r: -0.04 }]
        : ['guard', { r: Math.sin(this.t * 2) * 0.015 }];
  }

  whirl() {
    const g = this.g;
    this.do(BLOW.whirl, {
      w: [
        [0.25, 'wind', { x: 0 }, { x: -14, r: 0.06 }],
        [0.5, 'wind', { x: -14, r: 0.06 }, { x: -24, r: 0.1 }],
      ],
      hit: Array.from({ length: 9 }, (_, i) => [
        0.09,
        'whirl',
        { sx: i & 1 ? -1.05 : 1.05, y: 10 },
        { sx: i & 1 ? -0.5 : 0.5, y: 10 },
        E.lin,
      ]),
      go: () => {
        this.vx = this.f * BLOW.whirl.push;
        g.sfx('spin');
      },
      tick: (dt) => {
        this.vx = damp(this.vx, this.f * 560, 2, dt);
        if (chance(dt * 30)) this.arc(0, 90, 70, 150, { a0: rnd(6), a1: rnd(6), sq: 0.35, life: 0.16 });
        if (this.t > this.hits * 0.5) {
          const h = this.hits;
          this.hits = 0;
          if (!this.hitbox(20, 92, 104, 56, BLOW.whirl.d)) this.hits = h;
          else this.hits = h + 1;
        }
      },
    });
  }

  boomerang() {
    const g = this.g;
    this.do(BLOW.boomerang, {
      w: [[0.6, 'wind', { x: 0 }, { x: -20, r: 0.08 }]],
      hit: [
        [0.1, 'throw', { sx: 1.16, x: 14 }, { x: 4 }],
        [0.5, 'throw', { x: 4 }, {}],
      ],
      go: () => {
        this.bare = true;
        g.sfx('swing', 2);
        g.haz.push(new FanBlade(g, this));
      },
    });
  }
}

// The thrown fan: out, a breath, and back. A cut in time sends it down and leaves its dancer with empty hands.
class FanBlade {
  constructor(g, o) {
    this.o = o;
    this.x = o.x + o.f * 90;
    this.y = o.y + 108;
    const p = g.player,
      a = Math.atan2(p.cy - this.y, p.x - this.x);
    this.vx = Math.cos(a) * BLOW.boomerang.v;
    this.vy = Math.sin(a) * BLOW.boomerang.v;
    this.t = 0;
    this.fig = new Figure('foes', 'fan', { first: 'disc', hip: 0 });
    this.fig.still = true;
    this.fig.S = 1.15;
    this.hit = -1;
  }

  step(dt, g) {
    this.t += dt;
    const o = this.o,
      p = g.player;
    if (this.down) {
      this.vy -= 2400 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.t > 1.1) {
        o.bare = o.gone;
        return false;
      }
      return;
    }
    const back = this.t > 0.62;
    if (o.gone) {
      this.down = 1;
      this.t = 0;
      this.vy = 200;
      return;
    }
    if (back) {
      const dx = o.x - this.x,
        dy = o.y + 100 - this.y,
        d = hyp(dx, dy) || 1;
      this.vx = damp(this.vx, (dx / d) * 1250, 7, dt);
      this.vy = damp(this.vy, (dy / d) * 1250, 7, dt);
      if (d < 60) {
        o.bare = false;
        g.sfx('flap');
        return false;
      }
    } else {
      const k = Math.exp(-4.4 * dt);
      this.vx *= k;
      this.vy *= k;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (chance(dt * 30)) g.fx.spark(this.x, this.y, rnd(6), 1, PALE, 300);
    if (this.t - this.hit > 0.45 && Math.abs(p.x - this.x) < 62 && Math.abs(p.cy - this.y) < 92) {
      const q = p.hurt(BLOW.boomerang.d, sign(this.vx), this, false);
      if (q) this.hit = this.t;
    }
  }

  onParry() {
    this.down = 1;
    this.t = 0;
    this.vx = -this.vx * 0.4;
    this.vy = 620;
    this.o.open && !this.o.gone && this.o.awake && this.o.open(1.5);
  }

  draw(b, g) {
    const f = this.fig;
    f.update(1 / 60, this.x, this.y, 1, 'disc', { r: this.t * (this.down ? 9 : 22) }, 999);
    f.m.r = this.t * 22;
    b.glow(this.x, this.y, 54, PALE, 0.17);
    if (this.t - this.hit > 0.45) incoming(b, this, g.player, 255);
    f.draw(b, this.down ? clamp(2 - this.t * 2) : 1);
  }
}
