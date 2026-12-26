// 学鸠: it never stands and fights. It starts up in a flurry, hangs just out of reach and stoops at her.
// What it asks: go up to it, or turn its stoop (J). Then it cannot get back into the air by itself, and one touch ends it.
// A dash only makes it flit higher: whatever she draws below it cuts nothing.
import { clamp, damp, rnd, sign } from '../util.js';
import { M } from '../batch.js';
import { Soldier } from './soldier.js';
import { PALE } from './foe.js';

// up: how high above the ground it hangs; side: how far beside her; down: how long it lies once it has been brought down
const N = {
  hp: 24,
  w: 30,
  h: 96,
  dmg: 11,
  sp: 360,
  up: 285,
  side: 210,
  far: 420,
  down: 2.4,
  cast: 'sky',
  as: 'dove',
  fig: { lamp: 0, hip: 40 },
  notice: 'up',
  poses: { walk0: 'sleep', walk1: 'sleep', hurt: 'sleep', wind: 'up', hop: 'up' },
};
const BLOW = {
  // v: how fast it comes down. That takes a while, so the flash comes late: it has to be as far from the bite as everybody's
  stoop: { wind: 0.62, time: 0.6, rest: 0.5, lead: 0.15, v: 1180 },
};
const FEATHER = [0.95, 0.8, 0.6, 1];

export class Dove extends Soldier {
  static is = { name: '学鸠', moves: { stoop: ['扑下来', '白'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.ph = rnd(6);
  }

  get aloft() {
    return this.awake && this.st !== 'notice' && !this.felled;
  }

  onPass(p, a) {
    if (!this.aloft || this.st === 'hit') return super.onPass(p, a);
    // the wind of her passing lifts it
    this.flit = 0.5;
    this.vy = 1150;
    this.vx = -sign(p.d[0] || 1) * 160;
    if (this.st === 'wind') this.to('fight');
    this.cool = Math.max(this.cool, 0.35);
    this.g.sfx('flap');
    this.g.fx.petals(this.x, this.cy, 7, FEATHER, 260, 0.1);
    this.refuse('飞');
    return false;
  }

  // the seam she drew by dashing at it is below it now. Only another one, or a ring round it, counts
  onCut(n, lines, ins, gold, L = []) {
    if (!this.aloft) return super.onCut(n, lines, ins, gold);
    const k = L.filter((s) => !s.hits.has(this)).length,
      held = this.ringed;
    this.marks.length = 0;
    return k || held ? super.onCut(Math.max(1, k), lines, held, gold) : false;
  }

  onHit(a) {
    const r = super.onHit(a);
    if (r && !this.gone) this.fall(a.dir);
    return r;
  }

  onParry(p, fine) {
    this.rig.flash = 0.05;
    this.fall(sign(this.x - p.x || 1));
  }

  // 控于地: it lies there and only its wings go
  fall(dir) {
    this.felled = true;
    this.hp = Math.min(this.hp, 8);
    this.stun = N.down;
    this.to('hurt');
    this.ground = false;
    this.vx = dir * 200;
    this.vy = Math.min(this.vy, 180);
    this.g.fx.petals(this.x, this.cy, 12, FEATHER, 380, 0.1);
    this.g.sfx('flap');
  }

  get hoverY() {
    const { cam, player, r, t } = this.g;
    const base = player.safeY + N.up;
    // Leave space for the head, the lifted wings and the white cue on
    // the high causeway. A passing blade may still drive it out of reach.
    const top = cam.y + r.halfH / cam.zoom - this.h - 26;
    const high = this.flit > 0 ? base + 130 : clamp(top, player.safeY + 165, base);
    return high + Math.sin(t * 1.9 + this.ph) * 22;
  }

  ready(d) {
    return Math.abs(this.hoverY - this.y) < 70 && super.ready(d);
  }

  begin() {
    this.stoop();
  }

  stoop() {
    const g = this.g;
    this.melee(BLOW.stoop, {
      w: [
        [0.3, 'up', {}, { y: 10, r: 0.1 }],
        [0.6, 'up', { y: 10, r: 0.1 }, { y: 18, r: 0.2, sy: 1.08 }],
      ],
      hit: [
        [0.27, 'dive', { r: -0.61, sx: 1.1, y: 6 }, { r: -0.81, sx: 1.16, y: 0 }],
        [1.73, 'dive', { r: -0.81, sx: 1.16 }, { r: -0.7, sx: 1.07 }],
      ],
      aim: () => {
        const p = g.player;
        this.f = sign(p.x - this.x || 1);
        if (this.t < 0.5) this.a = Math.atan2(p.cy - 20 - this.cy, p.x + p.vx * 0.12 - this.x);
      },
      go: () => {
        this.vx = Math.cos(this.a) * BLOW.stoop.v;
        this.vy = Math.min(-500, Math.sin(this.a) * BLOW.stoop.v);
        g.sfx('swing', 3);
      },
      tick: () => {
        this.hitbox(20, 46, 44, 44);
      },
    });
  }

  update(dt) {
    if (!this.aloft) {
      if (this.felled && this.st !== 'hurt') {
        // it has got its breath back
        this.felled = false;
        this.hp = N.hp;
        this.cool = 0.9;
        this.vy = 500;
      } else return super.update(dt);
    }
    this.base(dt);
    const g = this.g,
      p = g.player,
      r = this.rig,
      dx = p.x - this.x,
      fl = g.level.floorAt(this.x, this.y + 20);
    this.ground = false;
    this.cool -= dt;
    this.flit = Math.max(0, (this.flit || 0) - dt);
    r.air = true;
    r.lampOff = false;
    if (r.move && r.done) r.stop();
    const beat = Math.sin(this.t * 13 + this.ph);
    if (this.st === 'fight' || this.st === 'rest' || this.st === 'hurt') {
      this.stun = 0;
      if (this.st !== 'fight') this.to('fight');
      this.f = sign(dx || 1);
      this.hang = this.hang || sign(this.x - p.x || 1); // the side of her it is already on
      const s = this.hang,
        mine = g.token(this),
        tx = p.x + s * (N.side + (this.slot || 0) * 90),
        ty = this.hoverY;
      this.vx = damp(this.vx, clamp((tx - this.x) * 3, -this.sp, this.sp), 5, dt);
      this.vy = damp(this.vy, clamp((ty - this.y) * 4, -420, 560), 7, dt);
      if (this.cool <= 0 && mine && !p.dead && Math.abs(dx) < 420 && Math.abs(ty - this.y) < 70) this.begin();
    } else if (this.st === 'wind') {
      const a = this.act;
      this.vx = damp(this.vx, 0, 9, dt);
      this.vy = damp(this.vy, 0, 9, dt);
      a.aim(dt);
      if (!this.glinted) g.combat.prepare(this, a.wind - this.t, a.lead);
      if (!this.glinted && this.t > a.wind - a.lead) {
        this.glinted = 1;
        this.glint(false);
      }
      if (this.t >= a.wind) {
        this.to('hit');
        this.hits = 0;
        r.play('h', a.hit);
        a.go();
      }
    } else if (this.st === 'hit') {
      this.act.tick(dt);
      if (this.felled) return; // she has turned it
      if (fl !== null && this.y <= fl + 6 && this.vy < 0) {
        // it missed, and the ground was nearer than it thought
        this.y = fl;
        g.sfx('hit');
        g.fx.dust(this.x, this.y, 8, 0);
        this.fall(this.f);
        this.stun = 1.3;
      } else if (this.t >= this.act.time || this.hits) {
        this.vy = 620;
        this.vx = -this.f * 200;
        this.hang = -this.hang;
        this.cool = rnd(0.3, 0.5);
        this.to('fight');
      }
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const [a, b] = g.bounds(this);
    this.x = clamp(this.x, a + 20, b - 20);
    r.update(
      dt,
      this.x,
      this.y,
      this.f,
      beat > -0.08 ? 'up' : 'beat',
      { y: beat * 7, sy: 1 + beat * 0.05, r: clamp(-this.vx * this.f * 0.0004, -0.3, 0.3) },
      22,
    );
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone) return;
    // The bird's short silk ends with a twig. It never reaches the sky axle.
    if (!this.aloft || this.felled) return;
    const { x, y, f, t } = this;
    const sway = Math.sin(t * 5.2 + this.ph) * 6,
      X = x - f * (51 + sway),
      Y = y + 94 + sway;
    b.tube(
      [
        [x - f * 12, y + 55],
        [x - 33 * f, y + 63],
        [X, Y],
      ],
      [0.65, 0.65, 0.4],
      [0.93, 0.83, 0.64, 0.8],
      M.PAPER,
      0.15,
    );
    b.tube(
      [
        [X - 8, Y - 4],
        [X, Y],
        [X + 9, Y + 7],
      ],
      [1.2, 1.3, 0.4],
      [0.29, 0.15, 0.09, 0.9],
      M.BODY,
      0,
    );
    if (this.st === 'wind') b.glow(this.x, this.cy, 60, PALE, 0.4 * clamp(this.t / this.act.wind));
  }
}
