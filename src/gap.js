// 间: a line that can be gone through. A dash along it goes in at one end and out at the other, and costs no butterfly.
// Stones have them, and some people, and some blows: whoever has one keeps it as .gap or hands it over in a rule (rules/rule.js).
import { clamp, PI, segDist } from './util.js';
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
  for (const e of [-0.66, -0.22, 0.22, 0.66])
    b.glow(q.x + c * L * e, q.y + s * L * e, L * 0.42 + 16, [1, 0.6, 0.16, 1], (0.16 + near * 0.2 + show * 0.2) * k);
  b.seam(q.x - c * L, q.y - s * L, q.x + c * L, q.y + s * L, w * 2.1, [1, 0.55, 0.1, 0.55 * k], M.SEAM, 0, 1, 7);
  b.seam(
    q.x - c * L,
    q.y - s * L,
    q.x + c * L,
    q.y + s * L,
    w,
    [GOLD[0], GOLD[1], GOLD[2], k],
    M.SEAM,
    0.35 + show * 0.5,
    1,
    3,
  );
  if (ink > 0.4) line(b, q.x - c * L, q.y - s * L, q.x + c * L, q.y + s * L, w * 0.5, k * ink);
  const u = (t * 0.55) % 1;
  if (near > 0.1 && !held)
    for (const e of [-1, 1]) b.glow(q.x + c * L * e * u, q.y + s * L * e * u, 13, GOLD, 1.5 * near * Math.sin(u * PI));
  for (const e of [-1, 1]) b.quad(q.x + c * L * e, q.y + s * L * e, 9, 9, PI / 4 + q.a, [1, 0.84, 0.5, k], M.GLOW, 1.4);
}

export function line(b, x0, y0, x1, y1, w, a = 1) {
  const at = (u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u],
    P = [0, 0.08, 0.5, 0.92, 1].map(at),
    W = [0.2, 0.8, 1, 0.8, 0.2];
  b.tube(
    P,
    W.map((v) => v * (w + 2.4)),
    [0.42, 0.2, 0.02, 0.5 * a],
    M.GLOW,
    0,
  );
  b.tube(
    P,
    W.map((v) => v * w),
    [0.93, 0.6, 0.1, a],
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
  if (!held) {
    b.glow(q.x, q.y, 70, [1, 0.2, 0.08, 1], 0.4 + 0.2 * Math.sin(t * 6));
    for (const e of [-1, 1])
      for (let i = 0; i < 3; i++) {
        // red strokes that run outwards, away from each other
        const u = (t * 0.9 + i / 3) % 1,
          a = 12 + u * (L - 8);
        b.seam(
          q.x + c * a * e,
          q.y + s * a * e,
          q.x + c * (a + 26) * e,
          q.y + s * (a + 26) * e,
          6,
          [1, 0.22, 0.08, 0.95 * Math.sin(u * PI)],
          M.SEAM,
          0.9,
        );
      }
  } else
    for (const [w, a] of [
      [16, 0.35],
      [6, 1],
    ])
      b.seam(q.x - c * L, q.y - s * L + j, q.x + c * L, q.y + s * L - j, w, [0.5, 0.96, 1, a], M.SEAM, 0.9);
}
