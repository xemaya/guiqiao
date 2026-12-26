// 水闸. The chain that carries the gate has parted between two rings. She goes through the break, and her seam holds the two ends together: as long as it hangs
// there the gate stays up a hand's breadth, water comes in under it, and timber floats up in the slots and wedges it. Then, and not before, she may sheathe.
// Too early: the seam goes, the gate comes down, and winds itself up again. Nobody is hurt, and it can be tried for ever.
import { clamp, damp, lerp, PI, smooth } from '../../util.js';
import { cutout } from '../../drawings/cutout.js';
import { M, STRIDE } from '../../batch.js';
import { gapOf, joint, strained } from '../../gap.js';
import { spillway } from './water.js';
import { Rule } from '../../rules/rule.js';

const LOW = 46, // so far it is up while nothing holds it but its own winch: a fish gets through
  HIGH = 322,
  FILL = 3.1, // seconds until the timber is home
  HALF = 38, // half as thick as the gate is
  TALL = 560;
const IRON = [0.17, 0.15, 0.14, 1];

export class Sluice extends Rule {
  constructor(g, level) {
    super(g, level);
    const { x, ring } = level.sluice;
    this.x = x;
    this.y = LOW;
    this.vy = 0;
    this.st = 'hang'; // hang, drop, rise, wedged
    this.stream = 0;
    this.flow = 0; // how much water is through
    this.t = 0;
    this.falls = 0;
    this.bonks = 0; // how often she has run into it
    this.gap = Object.assign(gapOf(this, ring, 92, 0, 190), { bearing: true });
    this.seam = null;
    this.chain = 1; // 0: there is nothing left between the rings
  }

  get front() {
    return this.x + 40 - 760 * this.flow;
  }

  get pier() {
    return this.gap.x - this.gap.len / 2 - 62;
  }

  get wedged() {
    return this.st === 'wedged';
  }

  // what says how far it is: for the lamp, who comments on it
  tell(name) {
    this.g.beat && this.g.beat('sluice:' + name, this);
  }

  enter(at) {
    if (at.x < this.x) return;
    this.st = 'wedged';
    this.flow = 1;
    this.y = HIGH;
    this.chain = 0;
    this.gap.bearing = false;
  }

  gaps(list) {
    if (this.st === 'hang' && !this.seam) list.push(this.gap);
  }

  onThread() {
    this.g.sfx('perfect');
  }

  // the way she comes there is stone from this height up
  block(ox, x, y, w) {
    if (this.y > y + 150) return null;
    const { x: X } = this,
      r = HALF + w;
    if (ox <= X - r + 1 && x > X - r) return { x: X - r, by: this };
    if (ox >= X + r - 1 && x < X + r) return { x: X + r, by: this };
    return null;
  }

  onBonk() {
    this.shook = 1;
    this.bonks++;
  }

  // the seam was all that was left of the chain: once the timber carries, cutting it is a pleasure
  sheath(seams) {
    if (!this.wedged || !this.chain || !seams.some((s) => s.gap === this.gap)) return null;
    return true;
  }

  click(seq, mine) {
    if (!mine) return;
    const g = this.g;
    this.chain = 0;
    g.sfx('break');
    g.sfx('splash');
    g.shake(6);
    for (const s of [-1, 1])
      g.fx.spark(this.gap.x + s * 80, this.gap.y, s > 0 ? 0 : PI, 14, [1, 0.8, 0.4, 1], 760, 0.7);
  }

  step(dt) {
    const g = this.g,
      p = g.player;
    this.t += dt;
    this.stream += dt * (this.wedged ? 56 : 124);
    this.shook = damp(this.shook || 0, 0, 7, dt);
    const seam = p.seams.find((s) => s.gap === this.gap) || null;
    if (this.st === 'hang') {
      if (seam && !this.seam) {
        g.sfx('snag');
        g.shake(4);
      }
      if (this.seam && !seam) this.drop();
      this.flow = clamp(this.flow + (seam ? dt / FILL : -dt / 0.7));
      if (this.st === 'hang') this.y = Math.max(LOW, this.wood - 6) + (seam ? 0 : Math.sin(this.t * 31) * 1.2);
      if (this.flow >= 1) {
        this.st = 'wedged';
        this.gap.bearing = false;
        this.y = HIGH;
        g.sfx('slam');
        g.sfx('wood');
        g.shake(9, 0, 6);
        g.fx.ring(this.x, HIGH, 200, [1, 0.8, 0.44, 1], 1.4, 0.4);
        this.tell('held');
      }
    } else if (this.st === 'drop') {
      this.vy -= 3400 * dt;
      this.y += this.vy * dt;
      this.flow = clamp(this.flow - dt / 0.5);
      if (this.y <= 0) {
        this.y = 0;
        this.st = 'rise';
        this.wait = 1.1;
        g.sfx('beng');
        g.shake(13, 0, -8);
        for (const s of [-1, 1]) g.fx.dust(this.x + s * 40, 0, 10, s);
        this.tell('drop' + ++this.falls);
      }
    } else if (this.st === 'rise') {
      this.flow = clamp(this.flow - dt / 0.5);
      if ((this.wait -= dt) > 0) return;
      if (!this.wound) {
        this.wound = 1;
        g.sfx('wood');
      }
      this.y = Math.min(LOW, this.y + 40 * dt);
      if (this.y >= LOW) {
        this.wound = 0;
        this.st = 'hang';
        this.gap.bearing = true;
      }
    } else this.flow = 1;
    this.seam = seam;
  }

  drop() {
    this.st = 'drop';
    this.vy = 0;
    this.g.sfx('break');
  }

  // how high the timber has come up in its slots
  get wood() {
    return HIGH * smooth(0.3, 1, this.flow);
  }

  draw(b, x, hw) {
    const { x: X, t, flow } = this;
    if (Math.abs(X - x) > hw + 1500) return;
    this.foam(b, flow, t);
    const y = this.y + this.shook * Math.sin(t * 60) * 3,
      top = y + TALL;
    for (const s of [-1, 1]) {
      this.upright(b, 'lock.post', X + 96 * s, 317, 66 * s, 774);
      if (this.wood > 4) this.upright(b, 'lock.timber', X + s * 58, (this.wood - 36) / 2, 32, this.wood + 36);
    }
    cutout(b, 'delta', 'lock.post', X, 714, 54, 339, { angle: PI / 2 });
    cutout(b, 'delta', 'lock.door', X, y + TALL / 2, 2 * HALF + 2, TALL);
    for (const s of [-1, 1]) {
      cutout(b, 'delta', 'lock.timber', X + s * 53, y + 39, 21 * s, 65, { angle: PI / 2 });
      cutout(b, 'delta', 'lock.ring', X + s * 57, y + 36, 26 * s, 24);
    }
    this.chains(b, top);
  }

  chains(b, top) {
    const { gap: q, x: X, t } = this,
      l = q.x - q.len / 2 - 6,
      r = q.x + q.len / 2 + 6,
      sag = this.st === 'drop' ? 30 : 0;
    this.upright(b, 'lock.post', this.pier, 76, 56, 231);
    link(b, [l - 40, q.y], [l - 12, q.y]);
    ring(b, l, q.y, 17);
    if (this.chain || !this.wedged) {
      link(b, [r + 12, q.y - sag], [X - 104, q.y + 6]);
      link(b, [X - 112, q.y + 6], [X - 112, 716]);
      link(b, [X - 112, 716], [X, 716]);
      ring(b, r, q.y - sag, 17, -1);
    }
    link(b, [X, 716], [X, top]);
    ring(b, X - 112, 716, 13);
  }

  overlay(b, x, hw) {
    const { gap: q, x: X, t } = this;
    if (Math.abs(X - x) > hw + 400 || this.st === 'drop' || this.st === 'rise') return;
    const p = this.g.player,
      near = clamp(1 - Math.abs(p.x - q.x) / 420),
      ink = this.g.env ? this.g.env.ink : 0;
    if (this.seam) {
      // Painter already draws the taut cut. Keep both copper rings visible
      // and light the actual point where the timber reaches the stop.
      const k = this.wedged ? 0.82 : 0.32;
      for (const s of [-1, 1]) {
        b.glow(q.x + s * (q.len / 2 + 6), q.y, 29, [1, 0.59, 0.17, 1], k);
        if (this.wood > 8) b.glow(X + s * 55, this.wood, 35, [1, 0.68, 0.21, 1], k);
      }
      return;
    }
    if (this.wedged) return;
    joint(b, q, near, 0.25, false, t, ink);
    strained(b, q, t, 1, false);
  }

  upright(b, name, x, y, w, h) {
    const start = b.n;
    cutout(b, 'delta', name, x, y, w, h);
    const wet = clamp(this.flow * 4) * smooth(0, 84, x - this.front);
    if (wet < 0.01) return;
    // The same column is dry, submerged or reflected depending on the current.
    for (let i = start * STRIDE; i < b.n * STRIDE; i += STRIDE) {
      const v = b.d[i + 1];
      if (v < 4) b.d[i + 9] *= 1 - wet * smooth(4, -24, v);
    }
    const foam = 0.61 + 0.19 * Math.sin(this.t * 4 + x);
    cutout(b, 'delta', 'water.swell', x - 8, -3, Math.abs(w) + 55, 14 + 6 * foam, { alpha: wet * foam });
  }

  waterLayer(r) {
    spillway(r, this);
  }

  foam(b, k, t) {
    if (k < 0.015) return;
    const left = this.front,
      alpha = clamp(k * 5);
    const a = this.wedged ? 0.43 : 1;
    cutout(b, 'delta', 'water.swell', left + 118, 3 + 6 * k, 234, 22 + 16 * k, { alpha: alpha * a });
    for (let i = 0; i < 3; i++) {
      const u = (this.stream / 218 + i / 3) % 1;
      cutout(
        b,
        'delta',
        'water.swell',
        lerp(this.x + 168, left + 80, u),
        8 - i * 9 + 3 * Math.sin(5 * t + i),
        192 + i * 43,
        21 + i * 5,
        { alpha: alpha * Math.sin(u * PI) * 0.8 * a },
      );
    }
    const burst = (t * 1.94) % 1;
    if (!this.wedged)
      cutout(b, 'delta', 'water.spray', this.x - 58, 20 + burst * 16, -98, 27 + 31 * burst, {
        alpha: Math.sin(burst * PI) * alpha * 0.74,
      });
  }
}

function ring(b, x, y, r, f = 1) {
  cutout(b, 'delta', 'lock.ring', x + 2 * f, y, (2 * r + 8) * f, 2 * r + 4);
}
function link(b, p, q) {
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]),
    n = Math.max(1, Math.round(d / 22));
  for (let i = 0; i < n; i++) {
    const at = (u) => [p[0] + ((q[0] - p[0]) * u) / n, p[1] + ((q[1] - p[1]) * u) / n];
    b.tube([at(i + 0.06), at(i + 0.94)], i & 1 ? [2.6, 2.6] : [4.6, 4.6], IRON, M.BODY, 0.05);
  }
}
