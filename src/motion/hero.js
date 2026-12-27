import { Figure } from '../figure.js';
import { smooth, clamp, lerp } from '../util.js';
import { balance } from './balance.js';
import { bendLeg } from './stride.js';

// Influence falls off across the sleeve. The hand and every point along
// the blade are rigid, including the piece crossing the character's robe.
function limb(px, py, x, y, a, b, inner, outer) {
  const vx = a - x,
    vy = b - y;
  const u = clamp(((px - x) * vx + (py - y) * vy) / (vx * vx + vy * vy));
  const dx = px - x - vx * u,
    dy = py - y - vy * u;
  return 1 - smooth(inner * inner, outer * outer, dx * dx + dy * dy);
}

export class HeroFigure extends Figure {
  constructor() {
    super('hero');
    this.driver = null;
    this.pose = null;
    this.brake = 0;
  }

  brace(f, time, slide = false) {
    this.brakeFace = f;
    this.brake = this.brakeLength = time;
    this.slide = slide;
  }

  // Story and 化蝶 have their own authored views and timings.
  update(dt, x, y, f, frame, mod, k) {
    this.driver = null;
    this.brake = 0;
    this.step = null;
    super.update(dt, x, y, f, frame, mod, k);
  }

  perform(p, dt, frame, mod, k, f = p.f) {
    if ((!p.ctl && this.move !== 'bind') || p.g.combat?.ultimate || p.g.pro)
      return this.update(dt, p.x, p.y, p.f, frame, mod, k);
    this.driver = p;
    if (this.move && (this.move === p.atk?.n || this.move === 'heavy' || this.move === 'charge')) this.mt = p.t - dt;
    super.update(dt, p.x, p.y, f, frame, mod, k);
  }

  place() {
    const p = this.driver;
    const m = (this.pose = p ? balance(this, p) : null);
    const j = this.j;
    j.foot = j.mouth = null;
    if (!m) return super.place();
    const q = m.q;
    const socket = (x, y) => this.to(q, this.m, x, y);
    j.head = socket(...q.h);
    j.hip = socket(...m.hip);
    if (m.arm) {
      const [, , wx, wy, tx, ty] = m.arm;
      j.hF = socket(wx, wy);
      j.tip = socket(tx, ty);
    } else {
      j.hF = j.hip;
      j.tip = socket(...q.t);
    }
    if (m.mouth) j.mouth = socket(...m.mouth);
    if (m.feet && m.ground) j.foot = socket(...m.feet.slice(-2));
    if (m.leg) j.foot = socket(m.leg.ax, m.leg.floor);
    j.wd = Math.atan2(j.tip[1] - j.hF[1], j.tip[0] - j.hF[0]);
  }

  to(q, mod, px, py, w) {
    const m = this.pose;
    if (!m || q !== m.q || mod !== this.m) return super.to(q, mod, px, py, w);
    const { s } = q;
    const x = (px - q.o[0]) * s,
      y = (q.o[1] - py) * s;
    const u = (px - m.hx) * s,
      v = (m.hy - py) * s;
    let X = u,
      Y = v;
    let iron = 0;
    if (m.arm) {
      const [sx, sy, wx, wy, tx, ty] = m.arm;
      iron = m.plant
        ? limb(px, py, wx, wy, tx, ty, 16, 48) * (1 - smooth(20, 45, py - wy - ((px - wx) * (ty - wy)) / (tx - wx)))
        : limb(px, py, wx, wy, tx, ty, 26, 86);
      if (m.elbow || m.wrist) {
        const grip = Math.max(iron, limb(px, py, sx, sy, wx, wy, 25, 81));
        // Wrist turns inside the forearm frame, then both turn about
        // the shoulder. Rotate around the grip so the edge cannot telescope.
        if (grip > 0) {
          const a = (px - wx) * s,
            b = (wy - py) * s;
          const dx = iron * ((m.edgeCos - 1) * a - m.edgeSin * b);
          const dy = iron * (m.edgeSin * a + (m.edgeCos - 1) * b);
          const c = (px - sx) * s + dx,
            d = (sy - py) * s + dy;
          X += dx + grip * ((m.armCos - 1) * c - m.armSin * d);
          Y += dy + grip * (m.armSin * c + (m.armCos - 1) * d);
        }
      }
    }
    let dx = X * m.cos - Y * m.sn - u + m.dx;
    let dy = X * m.sn + Y * m.cos - v + m.dy;
    let loose = 1;
    if (m.leg) {
      const [weight, sx, sy] = bendLeg(q, m, px, py);
      dx = lerp(dx, sx, weight);
      dy = lerp(dy, sy, weight);
      loose = 1 - weight;
    } else if (m.ground) {
      const [bx, by, fx = bx, fy = by] = m.feet;
      const floor = fx === bx ? by : lerp(by, fy, smooth(bx + 20, fx - 20, px));
      const pressure = m.mouth ? smooth(256, floor - 9, py) : smooth(m.hy - 15, floor - 46, py) * (1 - iron);
      dx = lerp(dx, m.mouth && this.fr === 'sh2' ? 6.6 : 0, pressure);
      dy = lerp(dy, (floor - q.o[1]) * s, pressure);
      loose = 1 - pressure;
    }
    if (m.closing) {
      // Give the right and left hands opposing travel along the steel.
      // Only the exposed silver between the guard and the scabbard shortens.
      const shift = (10.4 - 23 * clamp((px - 183) / 92)) * m.closing;
      const along = shift * limb(px, py, 146, 180, 385, 241, 29, 103);
      dx += along;
      dy -= along * 0.226;
    }
    if (m.plant && iron) {
      const a = m.plant;
      const tx = (px - m.arm[4]) * s,
        ty = (m.arm[5] - py) * s;
      dx = lerp(dx, a.x + (a.c - 1) * tx - a.s * ty, iron);
      dy = lerp(dy, a.y + a.s * tx + (a.c - 1) * ty, iron);
    }
    if (m.spring) dy += m.spring * smooth(167, 467, py) * smooth(18, 105, px) * (1 - iron);
    if (m.shift) {
      const transfer = smooth(m.hy + 8, m.feet[3] - 40, py);
      dx += m.shift * (m.plant ? 1 : 0.27 + 0.73 * transfer * (1 - iron));
    }
    if (w !== undefined) {
      const i = Math.round((px * q.g[0]) / q.r[2]) + Math.round((py * q.g[1]) / q.r[3]) * (1 + q.g[0]);
      w = m.cloth[i];
    }
    if (w > 0.02) {
      const phase = this.t * 3.5 - px * 0.021 + py * 0.013;
      // Shorter response at the roots, long follow-through on loose silk.
      const sw = w * (1 - iron) * (0.07 + 0.93 * loose);
      dx += sw * (Math.sin(phase) * 3.7 - clamp(this.lx * 0.52, -15, 15));
      dy += sw * (Math.sin(phase + 1.1) * 4.9 - clamp(this.ly * 0.49, -12, 12));
    }
    return [this.x + this.f * (x + dx), this.y + y + dy];
  }

  draw(b, alpha = 1) {
    // Never superimpose the two different silhouettes of a changing grip.
    if (this.pose) this.sheet(b, this.fr, this.m, alpha);
    else super.draw(b, alpha);
  }
}
