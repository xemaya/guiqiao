// Painted blades, marks, missiles and bursts share the play-plane batch.
// UVs run bottom to top. Each pivot is the point the move actually tests.
import { M } from '../batch.js';
import { PI, clamp, lerp, smooth } from '../util.js';
import plate from './strikes.json' with { type: 'json' };

const uv = {};
for (const [name, [x, y, w, h]] of Object.entries(plate.cells)) {
  uv[name] = [x / plate.width, 1 - (y + h) / plate.height, w / plate.width, h / plate.height];
}
export const STRIKES = 'close/strikes';
export function strikeUV(key) {
  const [s, t, w, h] = uv[key];
  return [s, t, s + w, t + h];
}

export const ICE = [0.46, 1.23, 1.42];

export function mark(b, name, x, y, w, h, rot = 0, alpha = 1, glow = 0, tint = null, px = 0.5, py = 0.5) {
  if (!(alpha > 0) || !w || !h || !Number.isFinite(x + y + w + h + rot) || b.n + 6 > b.max) return;
  const [s, t, du, dv] = uv[name],
    cs = Math.cos(rot),
    sn = Math.sin(rot);
  const c = tint ? [tint[0], tint[1], tint[2], alpha] : [1, 1, 1, alpha];
  const mat = name === 'loop' ? M.RETURN : M.STRIKE;
  b.stamped = true;
  function point(u, v) {
    const X = w * (u - px),
      Y = h * (v - py);
    b.v(x + X * cs - Y * sn, y + Y * cs + X * sn, 2 * u - 1, 2 * v - 1, s + du * u, t + dv * v, c, mat, glow);
  }
  point(0, 0);
  point(1, 0);
  point(1, 1);
  point(0, 0);
  point(1, 1);
  point(0, 1);
}

// The handle and tip follow the arc recorded by the actual move. The
// bristles trail inside the edge, so the painted reach stays at rout.
export function sweep(b, o) {
  const age = clamp(o.t / o.life);
  const a = (1 - smooth(0.18, 1, age)) * o.c[3];
  const cs = Math.cos(o.rot),
    sn = Math.sin(o.rot);
  const red = o.c[0] - o.c[1] > 0.48;
  const kind = red ? 'scarlet' : o.brush || (o.c[2] > o.c[0] ? 'foam' : o.rout - o.rin >= 145 ? 'ore' : 'silver');
  const [s, t, du, dv] = uv[kind];
  const thick = clamp((o.rout - o.rin) * 0.59 + 14, 29, 105) * (1 - 0.26 * age);
  const stop = 1;
  const tail = 0.75 * smooth(0.08, 1, age);
  const steps = clamp(Math.ceil(Math.abs(o.a1 - o.a0) * 10), 10, 44);
  if (!(a > 0) || b.n + 6 * steps > b.max) return;
  const color = [1, 1, 1, a];
  b.stamped = true;
  const bright = (red ? 0.52 : 0.44) * (1 - age);
  const point = (u, v) => {
    const phase = lerp(tail, stop, u);
    const angle = lerp(o.a0, o.a1, phase);
    const r = o.rout - thick * (1 - v) * (0.64 + 0.36 * Math.sin(PI * u));
    const dx = Math.cos(angle) * r,
      dy = Math.sin(angle) * r * o.sq;
    b.v(o.x + dx * cs - dy * sn, o.y + dx * sn + dy * cs, u, v, s + du * u, t + dv * v, color, M.STRIKE, bright);
  };
  for (let i = 0; i < steps; i++) {
    const l = i / steps,
      r = (i + 1) / steps;
    point(l, 0);
    point(l, 1);
    point(r, 1);
    point(l, 0);
    point(r, 1);
    point(r, 0);
  }
}

// A point on a launched arrow gets a tiny sharp reflection. The request to
// return it is a separate hollow ring, issued only once it is within reach.
export function missile(b, name, x, y, a, len, back = false, alpha = 1) {
  const height = name === 'arrow' ? 0.245 : name === 'pinion' ? 0.29 : 0.32;
  mark(
    b,
    name,
    x,
    y,
    len,
    len * height,
    a,
    alpha,
    back ? 0.42 : 0.14,
    back ? ICE : null,
    0.971,
    name === 'pinion' ? 0.56 : 0.5,
  );
}

export function split(b, x, y, width, k, alpha = 1) {
  if (!(width > 0) || !(alpha > 0)) return;
  k = clamp(k);
  // The visible endpoints stay at the same two bounds throughout the
  // warning. Only the central wedge comes down as the hit approaches.
  mark(
    b,
    'crack',
    x,
    y + 2,
    width * 1.09,
    Math.min(64, 17 + width * 0.102),
    0,
    alpha * (0.8 + 0.2 * k),
    0.35 + 0.5 * k,
  );
  mark(
    b,
    'fang',
    x,
    y + 7 + 16 * (1 - k),
    Math.max(51, width * (0.72 - 0.35 * k)),
    20 + 13 * k,
    0,
    alpha * (0.68 + 0.32 * k),
    0.28,
  );
  if (width >= 125)
    for (const s of [-1, 1]) {
      mark(b, 'scarlet', x + s * width * 0.5, y + 3, 18 + 21 * k, 12, s > 0 ? -1.14 : -2, alpha, 0.27, null, 0.95, 0.5);
    }
}

// Sew UVs into a world-space path instead of stretching an entire sash
// along a straight chord. The simulation owns the original path.
export function satin(b, key, path, width, alpha = 1, glow = 0.12, tint = null, trim = 0) {
  ribbonMesh(b, M.STRIKE, uv[key], path, width, alpha, glow, tint, trim);
}

export function ribbonMesh(b, material, cell, path, width, alpha, glow, tint, trim) {
  const count = path.length - 1;
  if (count < 1 || b.n + 6 * count > b.max || alpha <= 0) return;
  const [s, t, du, dv] = cell,
    color = tint ? [tint[0], tint[1], tint[2], alpha] : [1, 1, 1, alpha];
  if (material === M.RELIC) b.relics = true;
  else b.stamped = true;
  const point = (i, v) => {
    const p = path[i],
      lo = path[Math.max(0, i - 1)],
      hi = path[Math.min(count, i + 1)];
    const dx = hi[0] - lo[0],
      dy = hi[1] - lo[1],
      k = ((v - 0.5) * (Array.isArray(width) ? width[i] : width)) / (Math.hypot(dx, dy) || 1);
    b.v(
      p[0] - k * dy,
      p[1] + k * dx,
      i / count,
      v,
      s + du * (trim + ((1 - 2 * trim) * i) / count),
      t + dv * v,
      color,
      material,
      glow,
    );
  };
  for (let i = 0; i < count; i++) {
    point(i, 0);
    point(i, 1);
    point(i + 1, 1);
    point(i, 0);
    point(i + 1, 1);
    point(i + 1, 0);
  }
}

// These arrive at the body like a sword. Only a shot the blade can
// knock away in flight uses the closed silver return loop.
export function incoming(b, q, p, distance = 310) {
  if (!p || q.spent || q.down || q.back) return;
  const dx = p.x - q.x,
    dy = p.cy - q.y,
    d = Math.hypot(dx, dy);
  if (d > distance || (q.vx !== undefined && dx * q.vx + dy * q.vy < 0)) return;
  const near = clamp(1 - d / distance);
  const r = 31 + 13 * (1 - near);
  const k = clamp(near * 5);
  for (const f of [-1, 1]) mark(b, 'brow', q.x, q.y + f * r, 1.46 * r, r * 0.42, f === 1 ? 0 : PI, k * 0.91, 0.22);
}
