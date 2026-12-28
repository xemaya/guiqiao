// The sheet holds twelve objects and four horizontal brush marks. Angles, displacement and fading are bound
// to simulation clocks so a frozen impact remains identical on a redraw.
import { M } from '../batch.js';
import { clamp, smooth } from '../util.js';
import { mark, ribbonMesh } from './strikes.js';

const relics = ['seal', 'slips', 'crane', 'lantern', 'ink', 'silk', 'drum', 'jade', 'sleeve', 'wave', 'carp', 'mirror'];
const tiles = Object.fromEntries(
  relics.map((key, i) => [key, [((i % 3) + 0.025) / 3, (5 - Math.floor(i / 3) + 0.025) / 6]]),
);
export function relic(b, key, x, y, w, h = w, angle = 0, alpha = 1, glow = 0, tint = null, px = 0.5, py = 0.5) {
  if (!(alpha > 0.003) || !w || !h || !Number.isFinite(x + y + w + h + angle) || b.n + 6 > b.max) return;
  const [u, v] = tiles[key];
  const cs = Math.cos(angle),
    sn = Math.sin(angle);
  const c = tint ? [...tint.slice(0, 3), alpha] : [1, 1, 1, alpha];
  const point = (s, t) => {
    const a = (s - px) * w,
      d = (t - py) * h;
    b.v(x + a * cs - d * sn, y + a * sn + d * cs, s, t, u + (s * 0.95) / 3, v + (t * 0.95) / 6, c, M.RELIC, glow);
  };
  b.relics = true;
  point(0, 0);
  point(1, 0);
  point(1, 1);
  point(0, 0);
  point(1, 1);
  point(0, 1);
}

// Transparent gutters keep dry pigment away from the neighbouring row.
const pigment = Object.fromEntries(
  ['cinnabar', 'moon', 'soot', 'celadon'].map((k, i) => [k, [0.03, (3 - i + 0.023) / 12, 0.94, 0.953 / 12]]),
);
export function brush(b, key, points, width, alpha = 1, glow = 0.14) {
  ribbonMesh(b, M.RELIC, pigment[key], points, width, alpha, glow, null, 0);
}

// High pressure at the wrist dissipates into dry bristles. Keep the
// boundary straight enough to read the true jump / crouch height.
export function inkPath(b, x, y, X, Y, time, red = true, thickness = 1) {
  const dx = X - x,
    dy = Y - y,
    length = Math.hypot(dx, dy);
  if (length < 8) return;
  const k = clamp(time),
    a = 0.33 + 0.48 * k;
  const width = clamp(length * 0.086, 26, 68) * thickness * (0.59 + 0.41 * k);
  const tilt = Math.atan2(dy, dx),
    P = [],
    W = [];
  for (let i = 0; i <= 13; i++) {
    const u = i / 13,
      shift = (1 - k) * Math.sin(u * 3.14) * Math.cos(u * 8 + k * 6) * 6;
    P.push([x + dx * u - (shift * dy) / length, y + dy * u + (shift * dx) / length]);
    W.push((0.74 + 0.24 * Math.sin(3.14 * u) + 0.09 * Math.cos(19 * u + k * 11)) * width);
  }
  brush(b, red ? 'cinnabar' : 'moon', P, W, a, 0.18);
  // One bevel remains visible even where the underlying bristles split.
  mark(
    b,
    red ? 'scarlet' : 'silver',
    x + dx * 0.5,
    y + dy * 0.5,
    length,
    Math.max(9, width * 0.23),
    tilt,
    0.72 * a,
    0.12,
  );
  const head = 0.19 + 0.71 * k;
  mark(b, red ? 'ore' : 'foam', x + head * dx, y + head * dy, Math.min(115, length * 0.27), 11, tilt, 0.84 * a, 0.29);
}

// Short radial ink stroke at a real point of contact. Echo fragments
// separate tangentially; they do not imply an expanding damage radius.
export function rupture(b, x, y, size, age, dir = 1, key = 'ink') {
  if (age < 0 || age >= 1) return;
  const u = clamp(age),
    a = 1 - smooth(0.08, 1, u);
  const r = size * (0.48 + 0.64 * (1 - (1 - u) ** 3));
  relic(b, key, x, y, dir * r, r, -dir * (0.52 - u * 1.21), a * 0.82, 0.13);
  for (let i = 0; i < 6; i++) {
    const q = i * 2.4 + 0.37,
      d = (0.25 + u * (0.38 + 0.23 * Math.sin(i * 2))) * size;
    mark(
      b,
      i % 3 === 0 ? 'silver' : 'ore',
      x + dir * d * Math.cos(q),
      y + d * Math.sin(q) - size * 0.19 * u * u,
      size * (0.13 + 0.06 * Math.sin(i + 2)),
      size * 0.043,
      dir * (q + 0.35 + u),
      a,
      0.36,
    );
  }
}
