// 水闸. The chain that carries the gate has parted between two rings. She goes through the break, and her seam holds the two ends together: as long as it hangs
// there the gate stays up a hand's breadth, water comes in under it, and timber floats up in the slots and wedges it. Then, and not before, she may sheathe.
// Too early: the seam goes, the gate comes down, and winds itself up again. Nobody is hurt, and it can be tried for ever.
import { chance, clamp, damp, PI, smooth } from '../../util.js';
import { cutout } from '../../drawings/cutout.js';
import { M } from '../../batch.js';
import { gapOf, joint, strained } from '../../gap.js';
import { Rule } from '../../rules/rule.js';

const LOW = 46, // so far it is up while nothing holds it but its own winch: a fish gets through
  HIGH = 322,
  FILL = 3.1, // seconds until the timber is home
  HALF = 38, // half as thick as the gate is
  TALL = 560;
const IRON = [0.17, 0.15, 0.14, 1],
  WATER = [0.3, 0.74, 0.9, 1];

export class Sluice extends Rule {
  constructor(g, level) {
    super(g, level);
    const { x, ring } = level.sluice;
    this.x = x;
    this.y = LOW;
    this.vy = 0;
    this.st = 'hang'; // hang, drop, rise, wedged
    this.flow = 0; // how much water is through
    this.t = 0;
    this.falls = 0;
    this.gap = Object.assign(gapOf(this, ring, 92, 0, 190), { bearing: true });
    this.seam = null;
    this.chain = 1; // 0: there is nothing left between the rings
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
      if (seam && chance(dt * 14)) g.fx.spark(this.x + 30, 12, 0.35, 2, [0.6, 0.92, 1, 1], 460, 0.5);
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
    this.water(b, flow, t);
    const y = this.y + this.shook * Math.sin(t * 60) * 3,
      top = y + TALL;
    for (const s of [-1, 1]) {
      cutout(b, 'delta', 'lock.post', X + 96 * s, 317, 66 * s, 774);
      if (this.wood > 4) cutout(b, 'delta', 'lock.timber', X + s * 58, (this.wood - 36) / 2, 32, this.wood + 36);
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
    cutout(b, 'delta', 'lock.post', l - 56, 76, 56, 231);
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
    if (this.wedged) {
      if (this.seam) joint(b, q, near, 0.6, true, t, ink);
      return;
    }
    if (!this.seam) joint(b, q, near, 0.25, false, t, ink);
    strained(b, q, t, 1, !!this.seam);
  }

  // it runs down to her, thin and quite clear
  water(b, k, t) {
    if (k < 0.02) return;
    const X = this.x,
      far = X + 1100,
      a = X + 40 - 760 * k,
      h = 4 + 20 * k,
      n = 26,
      top = [];
    for (let i = 0; i <= n; i++) {
      const x = a + ((far - a) * i) / n,
        e = clamp(Math.min(x - a, far - x) / 160);
      top.push([x, -4 + h * e + Math.sin(x * 0.024 - t * 3.4) * 2 * e]);
    }
    b.shape([...top, [far, -14], [a, -14]], [...WATER.slice(0, 3), 0.52], M.GLOW, 0.12, 3, X, -8);
    for (let i = 0; i < n; i += 2) b.seam(...top[i], ...top[i + 1], 3.4, [0.86, 1, 1, 0.8 * k], M.SEAM, 0.7, 1, i);
    if (!this.wedged) b.glow(X, 14, 100, WATER, 0.5 * k);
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
