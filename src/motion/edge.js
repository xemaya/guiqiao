// Sword trails use the gold/blue fibres of the existing brush. The start
// stays where the blade left the windup. The leading end follows the point
// only while it is cutting, so turning or cancelling cannot reverse a stroke.
import { M } from '../batch.js';
import { clamp, smooth, lerp, PI, E } from '../util.js';

// Local cubic: origin, two handles, fallback tip and widest pressure.
const sweeps = {
  a1: [-48, 176, 65, 232, 190, 121, 119, 12, 26],
  a2: [54, 1, 146, 17, 185, 129, 93, 176, 25],
  a3: [-131, 61, -119, 120, 65, 133, 134, 108, 27],
  a4: [-43, 202, 86, 246, 211, 122, 100, 3, 38],
  charged: [-72, 202, 101, 263, 222, 118, 100, 3, 46],
  up: [3, 15, 106, -5, 170, 175, 32, 214, 29],
  j1: [-69, 158, 46, 219, 174, 129, 142, 9, 27],
  j2: [62, 9, 165, 28, 143, 137, 72, 158, 25],
  j3: [-92, 71, -89, 202, 173, 171, 123, 96, 31],
};
const silver = [0.35, 0.87, 0.93, 1],
  gold = [1, 0.78, 0.43, 1];

export function drawEdge(b, o) {
  const p = o.follow,
    { f, x, y, sd, stroke } = o;
  const age = clamp(o.t / o.life);
  const arc = sweeps[stroke.n];
  if (!arc || age >= 1) return;
  const warm = stroke.heavy && stroke.charged !== false;
  const c = warm ? gold : silver;
  const alpha = (1 - smooth(0.18, 0.94, age)) * (p.st === 'hurt' || p.g.seq ? 0.32 : 1);
  if (alpha < 0.015) return;
  const [ax, ay, bx, by, cx, cy, ex, ey, width] = arc;
  // Windup to impact is deliberately very short. At hitstop the tip must
  // already be at the contact, even on the first frame of a slow display.
  const from = 0.54 * smooth(0.25, 1, age);
  const to = stroke.hits?.size ? 1 : 0.87 + 0.13 * E.out(clamp(age / 0.24));
  const drift = E.out(age);
  const X = o.edgeX ?? ex,
    Y = o.edgeY ?? ey;
  const wide = o.stroke.n === 'a3' || o.stroke.n === 'j3';
  const reach = (wide ? 12 : 6) * drift;
  const direction = wide ? -1 : Math.sign(ay - ey);
  const sample = (t) => {
    const r = 1 - t,
      k = 3 * t * r;
    const U = ax * r * r * r + k * (r * bx + t * (cx + reach)) + t * t * t * X;
    const V = ay * r * r * r + k * (r * by + t * cy) + t * t * t * Y;
    const dx = (bx - ax) * r * r + 2 * (cx + reach - bx) * t * r + (X - cx - reach) * t * t;
    const dy = (by - ay) * r * r + 2 * (cy - by) * t * r + (Y - cy) * t * t;
    const l = Math.hypot(dx, dy) || 1;
    const pressure = width * (0.29 + 0.71 * Math.pow(Math.max(0, Math.sin(t * PI)), 0.72)) * (1 - 0.32 * age);
    return { x: x + U * f, y: y + V, nx: (direction * f * dy) / l, ny: (-direction * dx) / l, w: pressure, t };
  };
  const segments = wide ? 16 : 21;
  if (b.n + segments * 12 > b.max) return;
  b.brushed = true;
  const ink = [c[0], c[1], c[2], alpha * 0.94];
  const light = [0.84, 0.99, 1, 0.34 * alpha];
  const draw = (P, Q, gloss) => {
    const at = (pt, v) => {
      const t = (pt.t - from) / (to - from);
      const k = gloss ? 0.24 * v - 0.21 : v;
      b.v(
        pt.x + k * pt.nx * pt.w,
        pt.y + k * pt.ny * pt.w,
        sd,
        wide ? 285 : 338,
        t,
        v,
        gloss ? light : ink,
        gloss ? M.FAN : warm ? M.TRACE : M.BEAM,
        gloss ? 1.1 : alpha * 0.86,
      );
    };
    at(P, -1);
    at(P, 1);
    at(Q, 1);
    at(P, -1);
    at(Q, 1);
    at(Q, -1);
  };
  let prev = sample(from);
  for (let i = 1; i <= segments; i++) {
    const q = sample(lerp(from, to, i / segments));
    draw(prev, q, false);
    draw(prev, q, true);
    prev = q;
  }
  b.glow(prev.x, prev.y, (warm ? 41 : 29) * alpha, c, 0.55 * alpha * (1 - age));
}

export function followEdge(o) {
  const p = o.follow;
  if (!o.stroke || p.atk !== o.stroke || p.f !== o.f || p.rig.move === 'guard' || o.t > 0.082) return;
  const j = p.rig.j;
  if (!p.rig.pose?.arm || p.rig.fr === 'tuck') return;
  const x = (j.tip[0] - o.x) * p.f,
    y = j.tip[1] - o.y;
  const arc = sweeps[o.stroke.n];
  if (!arc || !Number.isFinite(x + y)) return;
  // A lunge displaces the hand. Share that displacement with the last
  // control point, leaving the start fixed in the world.
  o.edgeX = clamp(x, arc[6] - 28, arc[6] + 66);
  o.edgeY = clamp(y, arc[7] - 36, arc[7] + 64);
}

// A short breath of air under the second step or the brass collar of
// a parry. Unlike a red area warning it never closes to form a ring.
export function feather(b, o) {
  const u = clamp(o.t / o.life),
    k = E.out(u),
    a = 1 - smooth(0.1, 1, u);
  const spark = o.kind === 'guard';
  const ink = spark ? [1, 0.77, 0.35, a] : [0.42, 0.84, 0.93, 0.74 * a];
  for (const side of [-1, 1]) {
    const len = side * (spark ? 79 : 59) * k;
    const dx = len * (spark ? 0.69 : 1),
      dy = spark ? 0.83 * len * o.face : -11 * k;
    b.seam(
      o.x + 0.08 * dx,
      o.y + 0.08 * dy,
      o.x + dx,
      o.y + dy + 4 * side,
      (spark ? 12 : 7) * a,
      ink,
      M.TRACE,
      a,
      1,
      side + o.x * 0.017,
    );
  }
}
