// The pose used for collisions is the original Figure. Only the visible
// painting gets a second pass: plant the feet, turn at the waist and carry the
// weapon with the hands. A death cut still calls Figure.draw on the original
// mesh, so fragment counts and subsequent world randoms cannot change.
import { Figure } from '../figure.js';
import { M } from '../batch.js';
import { clamp, damp, lerp, PI, smooth } from '../util.js';

const PAINTINGS = { spear: 'foes', bow: 'foes', chan: 'festival', actor: 'boss', cook: 'carve', lei: 'festival' };

export function fighter(e, cast, who, settings) {
  return PAINTINGS[who] === cast && (e.boss || e.kind === who)
    ? new Fighter(e, cast, who, settings)
    : new Figure(cast, who, settings);
}

export function paint(e, b, alpha = 1) {
  const r = e.rig;
  if (!(r instanceof Fighter) || !r.active) return r.draw(b, alpha);
  r.sheet(b, r.body.frame, r.body, alpha);
  if (r.role === 'bow' && (r.fr === 'draw' || r.fr === 'loose')) r.string(b);
}

const arc = (x) => Math.sin(PI * clamp(x));
const pulse = (t, peak, end) => smooth(0, peak, t) * smooth(end, peak, t);

class Fighter extends Figure {
  constructor(owner, cast, who, settings) {
    super(cast, who, settings);
    this.owner = owner;
    this.role = who;
    this.body = {};
    this.age = this.land = this.hit = 1;
    this.stride = this.walking = this.kick = 0;
  }

  update(dt, x, y, f, frame, mod, k) {
    const e = this.owner,
      prev = this.fr,
      fresh = this.fresh || Math.abs(x - this.x) > 180,
      distance = fresh ? 0 : x - this.x;
    super.update(dt, x, y, f, frame, mod, k);
    this.active =
      dt > 0 &&
      !e.over &&
      !e.parting &&
      !e.gone &&
      !e.g.lesson &&
      (e.g.player.ctl || !!e.g.seq) &&
      e.st !== 'intro' &&
      e.st !== 'calm' &&
      e.st !== 'gone';
    if (!this.active) {
      this.artHead = null;
      return;
    }

    this.age = prev === this.fr ? this.age + dt : 0;
    if (this.flash > (this.wasFlash || 0) || (e.st === 'hurt' && this.state !== e.st)) {
      this.hit = 0;
      this.kick = (this.flash > 0.07 ? 1.2 : 1) * (e.boss ? 0.76 : 1);
    } else this.hit += dt;
    this.land = this.wasAir && !this.air ? 0 : this.land + dt;
    this.wasAir = this.air;
    this.wasFlash = this.flash;
    this.state = e.st;
    const stepping = !this.air && (this.fr.startsWith('walk') || this.fr === 'stand' || e.lastMove === 'charge');
    const length = e.boss ? 138 : 104;
    if (stepping) this.stride += (distance * f) / length;
    this.walking = fresh ? 0 : damp(this.walking, stepping ? clamp(Math.abs(distance) / (240 * dt)) : 0, 22, dt);
    this.compose();
    const q = this.frame(this.body.frame);
    if (q?.h) this.artHead = this.to(q, this.body, q.h[0], q.h[1], 0);
  }

  compose() {
    const e = this.owner,
      d = this.body,
      t = this.age,
      m = this.m,
      impact = this.kick * (pulse(this.hit, 0.045, 0.23) - 0.22 * pulse(this.hit - 0.16, 0.09, 0.29)),
      land = pulse(this.land + 0.025, 0.08, 0.28);
    // The drummer's ground marker is independent of his hand. During the last
    // few falling frames the sweep painting carries the mallet through the
    // space between the raised and planted positions.
    const through = this.role === 'lei' && e.mark && this.fr === 'over' && e.mark.T - e.mark.t < 0.072;
    d.frame = through ? 'sweep' : this.fr;
    const q = this.frame(d.frame);
    if (!q) return;
    const step = this.stride * 2 * PI,
      lift = Math.sin(step) * this.walking;
    d.step = -Math.cos(step) * this.walking * (e.boss ? 21 : 16);
    d.front = 0;
    d.heels = lift * 10;
    d.bend = -6 * Math.abs(lift) - 11 * land;
    d.shift = 0;
    d.tilt = 0;
    d.hand = 0;
    d.flick = 0;
    d.drive = 0;
    d.draw = 0;
    d.swing = 0;
    const tip = q.t || q.h;
    d.tx = (tip[0] - q.o[0]) * q.s;
    d.ty = (q.o[1] - tip[1]) * q.s;
    d.hip = Math.min(this.HIP, Math.max(40, (q.o[1] - q.h[1]) * q.s * 0.55));
    // A bow flashes directly through Foe.glint, outside the melee clock.
    d.lock = e.g.combat.tells.has(e) || (this.role === 'bow' && e.st === 'wind' && e.act.wind - e.t <= 0.4);
    // A painted spin turns on the beat. The maid turns her shoulders instead.
    d.flip = this.fr === 'spin' || (this.role === 'cook' && this.move === 's') ? (m.sx < 0 ? -1 : 1) : 1;

    if (this.role === 'spear') this.spear(d, e);
    if (this.role === 'bow') this.bow(d, e);
    if (this.role === 'chan') this.cicada(d, e);
    if (e.boss) this.keeper(d, e);

    // A hit displaces the ribs first, the knees buckle a beat later.
    // The second tap of a combo restarts the recoil even in the same pose.
    d.shift -= impact * 13;
    d.bend -= this.kick * pulse(this.hit, 0.105, 0.39) * 10;
    d.tilt += impact * 0.112;
    d.flick -= impact * 0.1;
    if (this.air) {
      d.heels += clamp(this.vy / 650, -1, 1) * 13;
      d.bend *= 0.42;
    }
    if (this.fr === 'hurt' || this.fr === 'kneel') {
      d.bend -= 4 * arc((t % 1.14) / 1.14);
      d.tilt += 0.04 * Math.sin(t * 6);
    }

    // The broad scale keys authored for a one-piece sprite become a hip
    // shift and knee flexion. Never interpolate a turn through zero width.
    d.shift += clamp(m.x * 0.65 + m.k * d.hip, -30, 32);
    d.bend = Math.max(-d.hip * 0.29, d.bend + clamp((m.sy - 1) * 50 + m.y * 0.55, -14, 10));
    d.tilt += m.r * 0.65 - m.k * 0.5;
    d.c = Math.cos(d.tilt);
    d.s = Math.sin(d.tilt);
    d.ca = Math.cos(d.flick);
    d.sa = Math.sin(d.flick);
    // Project rigid parts around the authored tip, where the combat layer
    // draws the flash and the cook attaches his plumb line.
    const pin =
      d.lock ||
      (this.role === 'cook' && this.fr !== 'dance') ||
      (this.role === 'actor' && e.lash.length) ||
      (this.role === 'chan' && this.fr === 'throw');
    d.gripX = pin ? ((this.j.tip[0] - this.x) * this.f) / this.S : d.flip * d.tx + d.shift + d.hand;
    d.gripY = pin ? (this.j.tip[1] - this.y) / this.S : d.ty + d.bend * 0.55;
    if (!pin) {
      if (this.fr === 'crush' || this.fr === 'slam') d.gripY = d.ty;
      if (d.drive) {
        d.gripX = lerp(d.gripX, e.lastMove === 'charge' ? 200 : 228, d.drive);
        d.gripY = lerp(d.gripY, 92, d.drive);
      }
      if (this.role === 'lei' && d.frame === 'sweep' && through) {
        d.gripX -= 12 * d.swing;
        d.gripY += 54 * d.swing;
      }
    }
    // Keep Figure's hand-painted cloth weights and its inertial lag, without
    // applying the old whole-sprite squash to the planted foot or the weapon.
    d.sx = d.flip / (1 - this.sq * 0.7);
    d.sy = 1 / (1 + this.sq + (this.still ? 0 : 0.011 * Math.sin(this.t * 2.1)));
    d.drape = Math.min(0.8, 4.5 / (1 + Math.abs(this.lx) + Math.abs(this.ly)));
    d.hold = pin || this.role === 'spear' || this.role === 'lei' || this.role === 'bow';
    d.neck = this.role === 'actor' && this.fr === 'draw' && d.lock;
    d.x = d.y = d.r = d.k = 0;
  }

  spear(d, e) {
    if (this.fr === 'wind' && (e.st === 'wind' || e.st === 'hit')) {
      const remaining = e.st === 'wind' ? e.act.wind - e.t : 0.24 - (e.t % 0.24),
        brace = smooth(0.28, 0.08, remaining),
        spring = smooth(0.105, 0, remaining);
      d.bend -= brace * 10;
      d.tilt -= spring * 0.12;
      d.heels += arc(spring) * 10;
      d.front = 22 * spring;
      d.shift += spring * 24;
      d.flick = 0.068 * (1 - spring);
    } else if (this.fr === 'thrust') {
      const t = this.age,
        charge = e.lastMove === 'charge',
        hold = charge ? smooth(0.84, 0.65, t) : smooth(e.lastMove === 'triple' && e.n < 2 ? 0.12 : 0.28, 0.035, t);
      d.drive = charge ? hold : smooth(e.lastMove === 'triple' && e.n < 2 ? 0.115 : 0.19, 0.065, t);
      d.front = hold * 21;
      if (!charge) d.heels += 7 * arc(hold);
      d.shift += hold * (charge ? 14 : 28);
      d.bend -= hold * 7;
      d.tilt -= hold * 0.105;
      d.hand = hold * 21;
      d.flick = hold * (e.lastMove === 'triple' ? 0.04 * (1 - e.n) : -0.03);
    }
  }

  bow(d, e) {
    if (this.fr === 'draw' || this.fr === 'up') {
      const u = e.st === 'wind' ? clamp(e.t / e.act.wind) : 1,
        pull = smooth(0.05, 0.76, u);
      d.bend -= 8 * arc(u);
      d.shift += 10 - 13 * pull;
      d.tilt += 0.115 * pull - 0.05;
      d.hand = -14 * (1 - pull) + 7;
      d.flick = -0.25 * (1 - pull);
      d.draw = 1 - pull;
    } else if (this.fr === 'loose') {
      const release = pulse(this.age + 0.02, 0.067, 0.36);
      d.tilt += release * 0.1;
      d.bend -= release * 4;
      d.hand = 14 * release;
      d.flick = 0.1 * release;
    }
  }

  // Painted limb tips and nock in local world units. The nock follows
  // the drawing hand, then the string rings down between the two tips.
  string(b) {
    const q = this.frame(),
      at = (x, y) => this.to(q, this.body, q.o[0] + x / q.s, q.o[1] - y / q.s, 0),
      drawn = this.fr === 'draw',
      a = drawn ? at(46, 194) : at(42, 208),
      z = drawn ? at(43, 61) : at(31, 65),
      spring = Math.sin(this.age * 108) * Math.exp(-this.age * 22),
      n = drawn ? at(-1, 132) : [(a[0] + z[0]) / 2 + this.f * 15 * spring, (a[1] + z[1]) / 2];
    b.tube([a, n, z], [0.65, 0.8, 0.65], [0.27, 0.13, 0.045, 0.84], M.BODY, 0, 0);
  }

  cicada(d, e) {
    if (e.st === 'wind') {
      const u = clamp(e.t / e.act.wind),
        turn = arc(u);
      d.shift += Math.sin(u * 2 * PI) * 9;
      d.bend -= 8 * turn;
      d.tilt += 0.12 * turn - 0.14 * smooth(0.76, 1, u);
      d.front = 14 * smooth(0.76, 1, u);
      d.heels += arc((u - 0.66) / 0.34) * 9;
      d.swing = Math.sin(2 * PI * u);
    } else if (this.fr === 'throw') {
      const reach = smooth(0.21, 0.03, this.age);
      d.front = 16 * reach;
      d.swing = -reach;
      d.tilt -= 0.095 * reach;
      d.bend -= 6 * reach;
    } else if (this.fr === 'dance' && this.move === 'h') {
      d.tilt += 0.14 * arc(this.age / 0.23);
      d.bend -= 9 * arc(this.age / 0.23);
    }
  }

  keeper(d, e) {
    if (this.move === 'w') {
      const left = e.g.combat.tells.get(e)?.left,
        load = smooth(0, 0.22, this.mt),
        launch = left === undefined ? 0 : smooth(0.14, 0, left);
      d.bend -= 12 * load;
      d.tilt += 0.095 * load - 0.16 * launch;
      d.shift += 13 * launch;
      d.front = 14 * launch;
      d.heels += 8 * arc(launch);
      d.flick = 0.14 * load - 0.19 * launch;
    } else if (this.move === 's' || this.move === 'h') {
      const snap = smooth(0.29, 0.035, this.mt);
      d.front = 16 * snap;
      d.shift += 12 * snap;
      d.tilt -= 0.11 * snap;
      d.bend -= 7 * snap;
      d.flick = -0.17 * snap;
    }
    if (this.role === 'lei' && this.fr === 'over') {
      const fall = e.mark ? smooth(0.25, 0, e.mark.T - e.mark.t) : 0;
      d.tilt -= 0.12 * fall;
      d.swing = d.frame === 'sweep' ? smooth(0, 0.07, e.mark.T - e.mark.t) : 0;
      d.flick = d.frame === 'sweep' ? 0.28 * d.swing : -0.18 * fall;
      if (this.air) d.heels += 14 * (1 - fall);
    } else if (this.role === 'actor') {
      // Head, sleeve and hem reach the accent on separate counts.
      if (e.aimAt) {
        const u = clamp(e.aimAt.t / e.aimAt.T);
        d.tilt += 0.095 * Math.sin(u * PI * 2);
        d.swing = Math.sin(u * PI * 2);
      } else if (this.fr === 'strike') d.swing = -smooth(0.48, 0.07, this.mt);
      else if (e.fold) d.tilt += 0.095 * arc(e.fold.t / 0.42);
    } else if (this.role === 'cook') {
      // The ruler pivots around its measured end. He shifts his weight
      // toward the high cut, sinks into the return and steps out to wipe.
      if (this.fr === 'rise') {
        d.bend += 10 * arc(this.age / 0.37);
        d.tilt += 0.14 * smooth(0.36, 0, this.age);
      } else if (this.fr === 'cut') d.flick -= 0.12 * smooth(0.26, 0, this.age);
      else if (this.move === 'fold') {
        d.heels -= 12 * arc(this.mt / 0.33);
        d.shift -= 10 * arc(this.mt / 0.42);
      }
    }
  }

  // Only sheet() receives this.body. place(), the combat anchors, and a
  // cut's repaint all pass the original mod and go through Figure unchanged.
  to(q, m, px, py, w) {
    if (m !== this.body) return super.to(q, m, px, py, w);
    const d = m,
      x = (px - q.o[0]) * q.s,
      y = (q.o[1] - py) * q.s,
      foot = smooth(0, d.hip, y),
      front = smooth(-44, 44, x),
      chest = smooth(d.hip * 0.68, d.hip + 40, y),
      swing = (d.heels > 0 ? front : 1 - front) * Math.abs(d.heels),
      groundX = d.step * (front * 2 - 1) + d.front * front,
      waistX = d.shift * 0.73 + (d.shift * 0.27 + x * (d.c - 1) - (y - d.hip) * d.s) * chest,
      waistY = d.bend + (x * d.s + (y - d.hip) * (d.c - 1)) * chest,
      hem = d.swing * smooth(80, 12, y) * smooth(0, -61, x),
      X = lerp(groundX, waistX, foot) + hem * 14,
      Y = lerp(swing, waistY, foot) + Math.abs(hem) * 6,
      dx = x - d.tx,
      dy = y - d.ty,
      grip = d.hold ? smooth(112, 30, Math.sqrt(dx * dx + dy * dy)) : 0,
      P = super.to(q, m, px, py, w * d.drape * (1 - grip) * smooth(6, 32, y));
    P[0] += this.S * this.f * lerp(X, d.gripX - d.flip * d.tx + (d.ca - 1) * dx * d.flip - d.sa * dy, grip);
    P[1] += this.S * lerp(Y, d.gripY - d.ty + (d.ca - 1) * dy + d.sa * dx * d.flip, grip);
    if (d.neck) {
      // The actor's three spears cue from a point relative to his head.
      const keep = smooth(145, 22, Math.hypot(px - q.h[0], py - q.h[1]) * q.s);
      P[0] = lerp(P[0], this.j.head[0] + this.f * (px - q.h[0]) * q.s * this.S, keep);
      P[1] = lerp(P[1], this.j.head[1] + (q.h[1] - py) * q.s * this.S, keep);
    }
    if (this.role === 'bow' && this.fr === 'draw') {
      const hand = smooth(60, 0, Math.abs(x)) * smooth(32, 4, Math.abs(y - 132));
      P[0] += this.f * 18 * hand * d.draw;
    }
    return P;
  }
}
