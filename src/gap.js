// 间: a line that can be gone through. A dash along it goes in at one end and out at the other, and costs no butterfly.
// Stones have them, and some people, and some blows: whoever has one keeps it as .gap or hands it over in a rule (rules/rule.js).
import { clamp, PI, segDist, smooth } from './util.js';
import { M } from './batch.js';

const GOLD = [1, 0.76, 0.34, 1];
// her seams that hang in the open; what lies inside stone is out of everybody's reach
export const hanging = (p) => p.seams.filter((s) => !s.gap);

// x y its middle, a its angle, len how long. src is told when she goes through: src.onThread(player, gap)
export const gapOf = (src, x, y, a, len) => ({ src, x, y, a, len });
export const turn = (a, b) => Math.abs(Math.atan2(Math.sin(2 * (a - b)), Math.cos(2 * (a - b)))) / 2; // angle between two lines, 0..90 degrees
export const lies = (s, q) =>
  turn(Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]), q.a) < 0.3 &&
  segDist(q.x, q.y, s.a[0], s.a[1], s.b[0], s.b[1]) < 46; // a seam in the joint, not across it
// the stretch of a line that is inside a box: [middle x, middle y, length]
export function chord(x, y, a, x0, y0, x1, y1) {
  const c = Math.cos(a),
    s = Math.sin(a);
  let lo = -1e9,
    hi = 1e9;
  for (const [p, d, A, B] of [
    [x, c, x0, x1],
    [y, s, y0, y1],
  ]) {
    if (Math.abs(d) < 1e-6) continue;
    const u = (A - p) / d,
      v = (B - p) / d;
    lo = Math.max(lo, Math.min(u, v));
    hi = Math.min(hi, Math.max(u, v));
  }
  const m = (lo + hi) / 2;
  return [x + c * m, y + s * m, hi - lo];
}

// the gold line: quiet far away, breathing when she is near, bright once a seam lies in it
export function joint(b, q, near, show, held, t, ink = 0) {
  if (!q.len) return;
  const c = Math.cos(q.a),
    s = Math.sin(q.a),
    L = Math.max(q.len / 2 + 10, 58),
    k = clamp(0.34 + near * 0.4 + show * 0.4 + (held ? 0.4 : 0)) * (0.86 + 0.14 * Math.sin(t * 5)),
    w = 5 + near * 2.5 + show * 3 + (held ? 3 : 0);
  for (const e of [-0.6, 0, 0.6]) b.glow(q.x + c * L * e, q.y + s * L * e, L * 0.36 + 16, GOLD, 0.12 * k);
  line(b, q.x - c * L, q.y - s * L, q.x + c * L, q.y + s * L, w * 0.47, clamp(k + 0.22));
  const u = (t * 0.65) % 1;
  for (const e of [-1, 1]) {
    const x = q.x + c * L * e,
      y = q.y + s * L * e;
    if (near > 0.1 && !held) b.glow(q.x + c * L * e * u, q.y + s * L * e * u, 14, GOLD, near * 0.65 * Math.sin(u * PI));
    b.quad(x, y, 12, 12, PI / 4 + q.a, [0.12, 0.044, 0.008, 0.94], M.GLOW, 0);
    b.quad(x, y, 8, 8, PI / 4 + q.a, [1, 0.59, 0.07, 0.99], M.GLOW, 0.14);
    b.quad(x, y, 3.8, 3.8, PI / 4 + q.a, [1, 0.96, 0.64, 1], M.GLOW, 0.4);
  }
}

export function line(b, x0, y0, x1, y1, w, a = 1) {
  const at = (u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u],
    P = [0, 0.08, 0.5, 0.92, 1].map(at),
    W = [0.2, 0.8, 1, 0.8, 0.2];
  b.tube(
    P,
    W.map((v) => v * (w + 2.4)),
    [0.113, 0.034, 0.002, 0.88 * a],
    M.GLOW,
    0,
  );
  b.tube(
    P,
    W.map((v) => v * w),
    [0.99, 0.387, 0.022, a],
    M.GLOW,
    0,
  );
  b.tube(
    P,
    W.map((v) => v * w * 0.34),
    [1, 0.9, 0.6, a],
    M.GLOW,
    0,
  );
}

// what a line looks like that somebody has to hold: both ends of it are being pulled outwards, and the break is red.
// The same everywhere, so that whoever has seen it once knows it again. pull: 0 at rest, 1 about to go; held: her seam is in it
export function strained(b, q, t, pull, held) {
  const c = Math.cos(q.a),
    s = Math.sin(q.a),
    L = q.len / 2,
    j = held ? Math.sin(t * 70) * 1.6 : Math.sin(t * 46) * 2.4 * pull;
  if (held) {
    const path = [-1, -0.56, 0, 0.56, 1].map((u) => [q.x + c * L * u, q.y + s * L * u - j * u]);
    b.tube(path, [0.9, 3, 4, 3, 0.9], [0.029, 0.102, 0.117, 0.84], M.GLOW, 0, 0);
    b.tube(path, [0.5, 1.8, 2, 1.8, 0.5], [0.28, 0.9, 0.94, 1], M.GLOW, 0.27, 0);
    return;
  }
  // A broken red silk cord has two separate ends, each under tension.
  // Paint opaque vermilion over ink, not over a continuous gold cut.
  const tension = 0.5 + 0.5 * Math.sin(t * 5.6);
  for (const side of [-1, 1]) {
    const path = [],
      width = [];
    const pinch = 6 + 7 * tension;
    for (let i = 0; i <= 13; i++) {
      const u = i / 13,
        d = side * (pinch + (L - pinch) * u);
      const sway = (1 - u) * ((3 + 1.8 * Math.sin(5 * u + t * 7)) * side + j * 0.53);
      path.push([q.x + c * d - s * sway, q.y + s * d + c * sway]);
      width.push((2.8 + Math.sin(PI * u) * 2.3 + u * 0.42) * (1 - 0.25 * u));
    }
    b.tube(
      path,
      width.map((r) => r + 1.8),
      [0.112, 0.008, 0.012, 0.91],
      M.GLOW,
      0,
      0,
    );
    b.tube(path, width, [0.95, 0.043, 0.018, 0.98], M.GLOW, 0.12, 0);
    const u = (t * 0.85) % 1;
    const shimmer = width.map((r, i) => r * 0.49 * smooth(0.24, 0.0, Math.abs(u - i / 13)));
    b.tube(path, shimmer, [1, 0.44, 0.085, 0.9], M.GLOW, 0.18, 0);
    b.glow(...path[0], 20, [1, 0.13, 0.05, 1], 0.28 + tension * 0.2);
    for (const z of [-1, 1]) {
      const [x, y] = path[0],
        dx = -side * pinch * 0.75,
        dy = z * (3.6 + 3 * tension);
      b.tube(
        [
          [x, y],
          [x + c * dx * 0.7 - s * dy * 0.2, y + s * dx * 0.7 + c * dy * 0.2],
          [x + c * dx - s * dy, y + s * dx + c * dy],
        ],
        [1.55, 1, 0.15],
        [0.78, 0.07, 0.025, 0.96],
        M.GLOW,
        0,
        0,
      );
    }
  }
}
