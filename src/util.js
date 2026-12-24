export const PI = Math.PI,
  TAU = PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, v) => clamp((v - a) / (b - a));
export const smooth = (a, b, v) => {
  const t = inv(a, b, v);
  return t * t * (3 - 2 * t);
};

export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const approach = (a, b, d) => (a < b ? Math.min(a + d, b) : Math.max(a - d, b));
export const sign = (v) => (v < 0 ? -1 : 1);
export const hyp = Math.hypot;
export const wrap = (a) => {
  a = (a + PI) % TAU;
  return a < 0 ? a + PI : a - PI;
};

export const near = (a, ref) => ref + wrap(a - ref); // the same angle, unwrapped to sit next to ref
export const E = {
  lin: (t) => t,
  out: (t) => 1 - (1 - t) ** 3,
  out5: (t) => 1 - (1 - t) ** 5,
  in: (t) => t * t * t,
  io: (t) => t * t * (3 - 2 * t),
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};

let s0 = 0x2f6e2b1;
export const seed = (n) => {
  s0 = n | 0;
};

export function rnd(a = 1, b) {
  s0 = (s0 + 0x6d2b79f5) | 0;
  let t = Math.imul(s0 ^ (s0 >>> 15), 1 | s0);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return b === undefined ? r * a : a + (b - a) * r;
}

export const pick = (arr) => arr[Math.floor(rnd(arr.length)) % arr.length];
export const chance = (p) => rnd() < p;
export const hash = (n) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

export const wob = (t, s = 0) =>
  Math.sin(t * 1.0 + s) * 0.5 + Math.sin(t * 2.3 + s * 1.7) * 0.3 + Math.sin(t * 4.1 + s * 0.6) * 0.2;
// distance from a point to a segment, and the closest parameter
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    l = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l);
  return hyp(px - ax - dx * t, py - ay - dy * t);
}

export function segBox(ax, ay, bx, by, x0, y0, x1, y1) {
  // segment touches box
  let t0 = 0,
    t1 = 1;
  const dx = bx - ax,
    dy = by - ay;
  for (const [p, q] of [
    [-dx, ax - x0],
    [dx, x1 - ax],
    [-dy, ay - y0],
    [dy, y1 - ay],
  ]) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return true;
}

export function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [],
    up = [];
  for (const q of p) {
    while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (const q of p.reverse()) {
    while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  lo.pop();
  up.pop();
  return lo.concat(up); // counter-clockwise
}

export function inHull(h, x, y, pad = 0) {
  for (let i = 0; i < h.length; i++) {
    const a = h[i],
      b = h[(i + 1) % h.length],
      ex = b[0] - a[0],
      ey = b[1] - a[1],
      l = hyp(ex, ey) || 1;
    if ((ex * (y - a[1]) - ey * (x - a[0])) / l < -pad) return false;
  }
  return h.length > 2;
}

export const hex = (h, a = 1) =>
  [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255, a].map((v, i) => (i < 3 ? v ** 2.2 : v));
export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
// ---- numbers as one writes them
const D = '零一二三四五六七八九';
export const cn = (n) => {
  n = Math.round(n);
  if (n < 10) return D[n];
  if (n < 20) return '十' + (n % 10 ? D[n % 10] : '');
  if (n < 100) return D[Math.floor(n / 10)] + '十' + (n % 10 ? D[n % 10] : '');
  if (n < 1000) {
    const r = n % 100;
    return D[Math.floor(n / 100)] + '百' + (r ? (r < 10 ? '零' + D[r] : (r < 20 ? '一' : '') + cn(r)) : '');
  }
  return '数不清';
};

export const HAN = '零一二三四五六七八九十'; // one figure at a time: HAN[3]
