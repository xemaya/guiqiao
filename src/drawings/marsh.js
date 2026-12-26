// The leading wall of water follows the hit column. Its tail and the low
// foam can fall behind without moving the actual point of contact.
import { PI, clamp, hash, smooth } from '../util.js';
import { M } from '../batch.js';
import { stamp, frameOf } from '../figure.js';
import { cutout } from './cutout.js';

const WHITE = [0.89, 1, 1, 1],
  AQUA = [0.12, 0.93, 1, 1],
  RED = [1, 0.087, 0.033, 1];

export function pearl(b, x, y, r, a = 1, tint = [0.55, 0.89, 0.99, 1]) {
  if (r < 0.4 || a < 0.01) return;
  cutout(b, 'delta', 'water.pearl', x, y, 2 * r, 2 * r, { alpha: a * 0.83, tint });
}

// A white glint faces the player. The cold side leads once she sends it back.
export function chaseBubble(b, q, r) {
  if (r <= 0.01) return;
  const { x, y, t, ph, back, vx, vy } = q,
    a = back ? 1 : 0.77 + 0.19 * Math.sin(5 * t + ph),
    c = back ? AQUA : WHITE,
    wobble = 1 + 0.034 * Math.sin(4.7 * t + ph);
  if (back) {
    const d = Math.max(1, Math.hypot(vx, vy));
    b.seam(x - (vx / d) * r * 3.3, y - (vy / d) * r * 3.3, x, y, r * 0.72, [0.09, 0.76, 1, 0.42], M.SEAM, 0, 1, ph);
  }
  b.glow(x, y, r * 1.78, c, back ? 0.52 : 0.22);
  cutout(b, 'delta', 'water.pearl', x, y, r * 2 * wobble, (r * 2) / wobble, {
    alpha: 0.99,
    angle: 0.14 * Math.sin(t * 3 + ph),
    tint: back ? [0.19, 1.35, 2.18, 1] : [0.74, 1.08, 1.24, 1],
  });
  const u = 2.2 + Math.sin(t * 3 + ph) * 0.13;
  b.glow(x + r * 0.74 * Math.cos(u), y + r * 0.74 * Math.sin(u), r * 0.39, c, a * 1.6);
  // Keep the specular edge legible against both sand and the deep sea.
  for (const s of [0, 1]) {
    const line = [],
      width = [];
    for (let i = 0; i <= 9; i++) {
      const k = i / 9,
        v = u + s * PI + (k - 0.5) * (s ? 0.95 : 1.82);
      line.push([x + Math.cos(v) * r * wobble, y + (Math.sin(v) * r) / wobble]);
      width.push((0.12 + 0.88 * Math.sin(k * PI)) * r * (s ? 0.035 : 0.052));
    }
    b.tube(line, width, [...c.slice(0, 3), a], M.GLOW, 0.39, 0);
  }
}

// The generic projectile circle would draw a second, opaque rim inside a
// transparent bubble. Let its highlight sweep along the approaching side.
export function pearlCue(b, q, near) {
  const { x, y, vx, vy, r, k } = q;
  if (k < 0.2) return;
  const u = Math.atan2(vy, vx);
  const pts = [],
    widths = [];
  for (let i = 0; i < 13; i++) {
    const t = i / 12,
      v = u + (t - 0.5) * (0.94 + near * 1.32);
    const radius = r * k * (1.23 - 0.16 * near);
    pts.push([x + Math.cos(v) * radius, y + Math.sin(v) * radius]);
    widths.push((0.25 + Math.sin(PI * t)) * (1 + near));
  }
  const ink = [0.012, 0.096, 0.12, 0.64 * near];
  b.tube(
    pts,
    widths.map((w) => w * 1.7),
    ink,
    M.GLOW,
    0,
    0,
  );
  b.tube(pts, widths, [0.93, 1, 1, 0.61 + 0.39 * near], M.GLOW, 0.36 + near * 0.78, 0);
  b.glow(...pts[6], r * 0.65, WHITE, 0.56 * near);
}

export function tide(b, q) {
  const { x, y, dir: f, h, t, sd } = q;
  const fall = q.down ? clamp(q.down / 0.4) : 0,
    k = q.k * (1 - fall);
  if (k < 0.005) return;
  const tall = h * k,
    w = h * (1.28 + fall * 0.33),
    age = t - q.wait;
  const [, , tw, th] = frameOf('delta', 'water.crest').r;
  const point = (u, v) => {
    const push = Math.sin(v * 6.5 - sd + age * 10 + u * 2) * v;
    return [
      x + f * ((u - 0.737) * w + push * w * 0.034 + fall * w * 0.08),
      y - 6 + tall * (v + 0.025 * Math.sin(u * 15 + age * 7) * v),
    ];
  };
  const player = q.from.g.player;
  // Leave a clear silhouette while she is inside the wave. The warning is
  // independent of the opacity of the water.
  const offset = (q.x - player.x) * f;
  const overlap =
    smooth(-w * 0.29, 0, offset) *
    (1 - smooth(w * 0.36, w * 0.89, offset)) *
    (1 - smooth(tall, tall + 94, player.y - y));
  const alpha = clamp(k * 1.43) * (1 - 0.72 * overlap);
  cutout(b, 'delta', 'water.swell', x - f * w * 0.54, y + 9, w * 1.77 * -f, Math.min(tall * 0.42, 56), {
    alpha: alpha * 0.63,
  });
  stamp(b, 'delta', 'water.crest', (u, v) => point(u / tw, 1 - v / th), {
    alpha: alpha * 0.96,
    tint: [0.74, 1, 1.16, 1],
  });
  const foot = x + f * w * 0.098;
  cutout(
    b,
    'delta',
    'water.swell',
    foot,
    y + 8,
    -f * w * 0.93,
    Math.min(tall * 0.37, 42) * (1 + 0.18 * Math.sin(age * 17)),
    { alpha: alpha * 0.92 },
  );
  if (k > 0.26) {
    const curl = 0.5 + 0.5 * Math.sin(9 * age + sd);
    cutout(b, 'delta', 'water.spray', x + f * w * 0.175, y + tall * 0.12, -f * h * 0.67, tall * (0.2 + curl * 0.084), {
      alpha: alpha * 0.73,
    });
    for (let i = 0; i < 9; i++) {
      const p = (hash(i + sd) + age * 1.61) % 1;
      const [a, c] = point(0.73, 0.93);
      const size = (2.4 + hash(i + 2) * 5.4) * k;
      b.quad(
        a + f * w * (0.16 - p * 0.85),
        c + tall * (0.24 * 4 * p * (1 - p) - p * 0.17) * hash(i + 7),
        size * 1.4,
        size * 0.54,
        f * (p - 0.46),
        [0.81, 0.99, 1, Math.sin(p * PI) * 0.76],
        M.GLOW,
        0.03,
      );
    }
  }
  // The warning is bound to the real leading face, not to the trailing spray.
  if (q.done || q.down) return;
  const pressure = q.lit ? 1 : 0.42,
    warning = clamp(k * 1.43) * pressure;
  const lip = [
    [0.99, 0.038],
    [0.837, 0.126],
    [0.753, 0.257],
    [0.721, 0.407],
    [0.729, 0.549],
    [0.754, 0.615],
    [0.824, 0.658],
    [0.91, 0.64],
    [0.956, 0.581],
    [0.924, 0.509],
    [0.88, 0.507],
  ];
  const line = lip.map(([u, v]) => point(u, v));
  const width = [0.26, 0.64, 1, 0.9, 0.74, 1, 1.26, 0.96, 0.5, 0.32, 0.1].map((v) => v * (1.65 + 1.22 * pressure) * k);
  b.tube(
    line,
    width.map((v) => v * 3.3),
    [1, 0.083, 0.015, 0.22 * warning],
    M.GLOW,
    0.29,
    0,
  );
  b.tube(line, width, [1, 0.07, 0.018, 0.96 * warning], M.GLOW, 0.73, 0);
  const [a, c] = line[6];
  b.glow(a, c, 74, RED, warning * 0.87);
}
