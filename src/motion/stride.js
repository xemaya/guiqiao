// Each half stride advances the same number of world units as the distance
// between footprints. The first half of that step is carried on one ankle.
// Locations are taken from the paintings before trimming, in atlas pixels.
import { clamp, smooth, TAU } from '../util.js';

const steps = [
  // pelvis, near knee, ankle, floor at ankle, sword hand, point
  [304, 135, 368, 187, 394, 278, 305, 177, 91, 12, 124],
  [278, 139, 279, 214, 221, 280, 306, 162, 89, 3, 119],
  [287, 126, 226, 242, 182, 294, 318, 171, 90, 6, 121],
  [281, 131, 138, 219, 76, 267, 301, 169, 86, 22, 113],
  [304, 135, 368, 184, 394, 276, 305, 178, 91, 14, 121],
  [278, 139, 278, 214, 219, 280, 307, 163, 89, 4, 117],
  [287, 126, 226, 242, 180, 294, 319, 171, 90, 6, 121],
  [281, 131, 144, 224, 75, 282, 321, 169, 86, 23, 113],
];

export const strideLength = 300;

export function runningFrame(distance) {
  const step = distance * 2 + 0.1,
    u = step - Math.floor(step);
  // Pass the hip before the other knee comes up. Extend the new heel
  // a fraction before its audible footfall, as it is still off the ground.
  const side = Math.floor(step + 0.06) & 1;
  const n = u < 0.249 || u >= 0.94 ? 0 : u < 0.477 ? 1 : u < 0.697 ? 2 : 3;
  return 'run' + (4 * side + n);
}

export function stride(r, q, p) {
  const i = Number(r.fr[3]);
  const [hx, hy, kx, ky, ax, ay, floor, wx, wy, tx, ty] = steps[i];
  const s = q.s,
    u = (p.run * 2 + 0.1) % 1,
    phase = TAU * (u - 0.22);
  const swing = i % 4 === 3;
  const beat = Math.cos(phase),
    up = Math.sin(phase);
  const hip = 71 - 5.5 * beat;
  const dx = 1.5 * up - (hx - q.o[0]) * s,
    dy = hip - (q.o[1] - hy) * s;
  const a = (ax - q.o[0]) * s,
    b = (q.o[1] - ay) * s;
  const toe = smooth(0.6, 0.763, u);
  const lift = u >= 0.94 ? (1 - u) * 117 : swing ? 7 + 4 * Math.sin((u - 0.697) * 12.9) : 7 * toe;
  const contactX = 46 - strideLength * 0.5 * (u >= 0.94 ? u - 1 : u);
  const footX = swing ? a + 8 * up : contactX;
  const footY = (floor - ay) * s + lift;
  // Solve the two links in the direction of the bent knee. The swing leg
  // disappears behind the skirt on release, then unfolds on the next side.
  const l0 = s * Math.hypot(kx - hx, ky - hy),
    l1 = s * Math.hypot(kx - ax, ky - ay);
  const x = footX - 1.5 * up,
    y = footY - hip;
  const d = Math.max(1, Math.hypot(x, y));
  const along = (d * d + l0 * l0 - l1 * l1) / (2 * d);
  const normal = Math.sqrt(Math.max(0, l0 * l0 - along * along));
  const kneeX = 1.5 * up + (along * x - normal * y) / d,
    kneeY = hip + (along * y + normal * x) / d;
  return {
    hip: [hx, hy],
    arm: [hx - 19, hy - 55, wx, wy, tx, ty],
    wrist: 0.04 * up,
    elbow: -0.045 * beat,
    dx,
    dy,
    tilt: 0.045 * up - 0.028 * beat,
    leg: {
      kx,
      ky,
      ax,
      ay,
      floor,
      swing,
      footX,
      footY,
      lift,
      kdx: swing ? dx : clamp(kneeX - (kx - q.o[0]) * s, -17, 17),
      kdy: swing ? dy : clamp(kneeY - (q.o[1] - ky) * s, -14, 14),
      adx: footX - a,
      ady: footY - b,
    },
  };
}

// Bind points in the boot travel together. The robe above the knee shares
// the change in direction but the trailing foot and the free hand do not.
export function bendLeg(q, m, px, py) {
  const {
    leg: t,
    hip: [hx, hy],
  } = m;
  const f = clamp((py - hy) / (t.ky - hy));
  const h = clamp((py - t.ky) / (t.ay - t.ky));
  const cx = hx + (t.kx - hx) * f + (t.ax - t.kx) * h;
  const r = (px - cx) * q.s,
    z = 1 - smooth(18, 94, Math.abs(r));
  const w = smooth(hy - 14, t.ky, py) * z;
  const k = smooth(t.ky - 32, t.ay - 5, py);
  const first = m.dx + (t.kdx - m.dx) * f,
    second = m.dy + (t.kdy - m.dy) * f;
  const dx = first + (t.adx - first) * k,
    dy = second + (t.ady - second) * k;
  return [w, dx, dy];
}
