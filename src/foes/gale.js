// 御风: 列子 rode the wind and had nothing of his own to stand on. A dash goes by and takes him with it.
// What he asks: which side of him to start from. Blown over the edge he falls out of the sky; blown against a wall he sticks to it and can be cut.
// Or send his own wind back at him (J).
import { clamp, damp, PI, rnd, sign } from '../util.js';
import { M } from '../batch.js';
import { Sent } from '../hazards.js';
import { Soldier } from './soldier.js';
import { PALE } from './foe.js';

// drift: how fast a dash carries him off; pinned: how long he sticks to a wall, or lies after his own wind has hit him,
// and stuck: what is left of him then
const N = {
  hp: 40,
  w: 24,
  h: 172,
  dmg: 12,
  sp: 400,
  want: 420,
  far: 760,
  drift: 1500,
  pinned: 1.7,
  stuck: 20,
  notice: 'dance',
  cast: 'sky',
  as: 'gale',
  fig: { lamp: 0 },
  poses: { dance: 'guard', sleep: 'guard', glide: 'guard', walk0: 'guard', walk1: 'guard' },
};
const BLOW = {
  gust: { wind: 0.66, time: 0.4, rest: 0.8, d: 11, v: 760 }, // the blade of wind: what it costs her, how fast it comes
};
const AIR = [0.75, 0.95, 1, 1],
  CYAN = [0.35, 0.9, 1, 1];

export class Gale extends Soldier {
  static is = { name: '御风', moves: { gust: ['风刃', '弹'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.blown = 0;
  }

  get moves() {
    return ['gust'];
  }

  may() {
    return ['gust'];
  }

  get riding() {
    return this.awake && this.stun <= 0 && this.st !== 'notice';
  }

  onPass(p, a) {
    if (!this.riding) return super.onPass(p, a);
    const g = this.g,
      d = sign(p.d[0] || p.f);
    this.blown = 0.42;
    this.vx = d * N.drift;
    this.vy = 240;
    this.ground = false;
    this.to('fight');
    this.cool = Math.max(this.cool, 0.7);
    g.sfx('flap');
    g.sfx('swing', 3);
    for (let i = 0; i < 9; i++)
      g.fx.add({
        x: this.x + rnd(-20, 20),
        y: this.y + rnd(20, 160),
        vx: d * rnd(700, 1500),
        vy: rnd(-40, 90),
        drag: 3,
        life: rnd(0.2, 0.45),
        size: 3,
        c: AIR,
        e: 1.4,
        streak: 1,
        m: M.GLOW,
      });
    this.refuse('风');
    return false;
  }

  // there is nothing there to cut while the wind has him
  onCut(n, lines, ins, gold) {
    if (!this.riding) return super.onCut(n, lines, ins, gold);
    this.marks.length = 0;
    this.refuse('风');
    return false;
  }

  // and the blade itself mostly pushes him off
  onHit(a) {
    return super.onHit(this.riding ? { ...a, dmg: a.dmg * 0.5, push: a.push * 2.4 } : a);
  }

  pin(t = N.pinned) {
    this.blown = 0;
    this.stun = t;
    this.hp = Math.min(this.hp, N.stuck);
    this.to('hurt');
    this.vx = 0;
    this.vy = Math.min(this.vy, 0);
    this.rig.flash = 0.08;
    this.rig.squash(4);
  }

  // his own wind has come home
  gotBack(q) {
    const g = this.g;
    g.sfx('hitBig');
    g.fx.spark(q.x, q.y, rnd(6), 16, AIR, 900, 2);
    g.fx.petals(q.x, q.y, 8, AIR, 420, 0.4);
    this.pin();
    this.vx = sign(q.vx) * 260;
  }

  gust() {
    const g = this.g;
    this.do(BLOW.gust, {
      w: [
        [0.25, 'wind', { x: 0 }, { x: -12, r: 0.06 }],
        [0.7, 'wind', { x: -12, r: 0.06 }, { x: -24, r: 0.12 }],
      ],
      hit: [
        [0.1, 'throw', { sx: 1.16, x: 14 }, { x: 4 }],
        [0.5, 'throw', { x: 4 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        g.sfx('swing', 2);
        const p = g.player,
          x = this.x + this.f * 70,
          y = this.y + 96,
          a = clamp(Math.atan2(p.cy - y, Math.abs(p.x - x)), -0.6, 0.6),
          v = BLOW.gust.v;
        g.haz.push(new Sent(this, x, y, Math.cos(a) * v * this.f, Math.sin(a) * v, BLOW.gust.d, { paint: crescent }));
        this.vx = -this.f * 180;
      },
    });
  }

  update(dt) {
    const g = this.g;
    if (this.blown > 0 && !this.gone) {
      // carried: nothing under his feet, nothing he can do
      const ox = this.x;
      this.base(dt);
      this.blown -= dt;
      this.vx = damp(this.vx, 0, 1.6, dt);
      this.ground = false;
      const v = this.vx;
      this.fallTo(dt, 700);
      this.f = -sign(v || 1);
      this.rig.update(dt, this.x, this.y, this.f, 'glide', { r: 0.5, y: 10 }, 30);
      const [a, b] = g.bounds(this);
      if (
        Math.abs(v) > 300 &&
        Math.abs(this.x - ox) < Math.abs(v) * dt * 0.4 &&
        (this.x < a + 24 || this.x > b - 24 || !this.vx)
      ) {
        g.sfx('hitBig');
        g.shake(6, sign(v) * 6);
        g.fx.dust(this.x, this.cy, 9, -sign(v));
        this.pin();
      } else if (this.blown <= 0 || this.ground) {
        this.blown = 0;
        this.vx *= 0.3;
        this.to('fight');
      }
      return;
    }
    super.update(dt);
    if (this.gone) return;
    // while he rides he does not walk off an edge of his own accord
    if (this.riding && this.ground) {
      const a = this.x + sign(this.vx) * 46;
      if (g.level.floorAt(a, this.y + 14) === null) this.vx = 0;
    }
  }

  stroll() {
    const s = clamp(Math.abs(this.vx) / this.sp, 0, 1.4);
    return s > 0.2
      ? ['glide', { y: 20 + Math.sin(this.t * 4) * 6, r: -0.05 }]
      : ['guard', { y: 16 + Math.sin(this.t * 3) * 6, r: Math.sin(this.t * 2) * 0.02 }];
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone || !this.riding) return;
    // the wind he stands on: it leans the way he would go
    for (let i = 0; i < 3; i++) {
      const u = (this.t * 1.3 + i / 3) % 1,
        s = 0.35 * Math.sin(u * PI);
      b.quad(this.x, this.y + 8 + u * 26, 150 - u * 70, 16, 0, [AIR[0], AIR[1], AIR[2], s], M.RING, 0.8, 0.3);
    }
  }
}

// the blade of wind: three thin crescents, one behind the other
function crescent(b, q) {
  const s = sign(q.vx),
    c = q.back ? CYAN : PALE,
    k = clamp(q.t * 8);
  for (let i = 0; i < 3; i++) {
    const r = (70 - i * 14) * k,
      P = [];
    for (let j = 0; j <= 8; j++) {
      const u = (j / 8 - 0.5) * 2.2 + Math.sin(q.t * 20 + i) * 0.08;
      P.push([q.x - s * i * 26 + Math.cos(u) * r * 0.7 * s, q.y + Math.sin(u) * r]);
    }
    b.tube(
      P,
      P.map((_, j) => Math.sin((j / 8) * PI) * (12 - i * 2)),
      [0.02, 0.07, 0.14, 0.7 - i * 0.2],
      M.GLOW,
      0,
    ); // over white cloud it needs a dark edge
    b.tube(
      P,
      P.map((_, j) => Math.sin((j / 8) * PI) * (7 - i * 1.6)),
      [c[0], c[1], c[2], 0.95 - i * 0.25],
      M.GLOW,
      1.1 - i * 0.3,
    );
  }
  b.glow(q.x, q.y, 60, c, 0.5);
}
