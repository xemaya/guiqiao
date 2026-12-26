// The mouth is a combat socket: bubbles, reflected shots and the last
// raindrop all use it. Both paintings meet there. The seven spine joints
// come from the travelled path, not from a snapshot of the previous frame.
import { frameOf, stamp } from '../figure.js';
import { clamp, lerp, smooth } from '../util.js';

export function paintCarp(b, fish) {
  const open = fish.jaw > 0.5,
    name = open ? 'carp.open' : 'carp.closed';
  const [, , w, h] = frameOf('delta', name).r;
  const [mx, my] = fish.mouth,
    c = Math.cos(fish.ang),
    s = Math.sin(fish.ang),
    side = c >= 0 ? 1 : -1;
  const mouthU = open ? 0.971 : 0.975,
    mouthV = open ? 0.582 : 0.63;
  const width = open ? 1014 : 986,
    height = open ? 289 : 284;
  const head = fish.px,
    rise = fish.py,
    a = fish.J;
  const nose = (mx - head) * c + (my - rise) * s;
  const lift = ((my - rise) * c - (mx - head) * s) * side;
  // Cubic Hermite interpolation, each tangent follows the adjacent joints.
  // Sample one moving rib for each vertex column and reuse it for all rows.
  const rails = new Map();
  const centre = (u) => {
    if (rails.has(u)) return rails.get(u);
    const dx = (u / w - mouthU) * width + nose;
    let X = head + dx * c,
      Y = rise + dx * s,
      A = c,
      B = s;
    if (dx < 0) {
      const pos = clamp(-dx / (width * mouthU - nose)) * (a.length - 1);
      const i = Math.min(a.length - 2, Math.floor(pos)),
        q = pos - i;
      const start = a[i],
        end = a[i + 1],
        m = a[Math.max(0, i - 1)],
        z = a[Math.min(a.length - 1, i + 2)];
      const rail = (k) => {
        const t0 = i === 0 ? -(k ? s : c) * Math.hypot(end[0] - head, end[1] - rise) : (end[k] - m[k]) * 0.5;
        const t1 = (z[k] - start[k]) * 0.5;
        return lerp(start[k], end[k], q * q * (3 - 2 * q)) + t0 * q * (q - 1) * (q - 1) + t1 * q * q * (q - 1);
      };
      X = rail(0);
      Y = rail(1);
      const tx = lerp(i ? m[0] - end[0] : c * 160, start[0] - z[0], q);
      const ty = lerp(i ? m[1] - end[1] : s * 160, start[1] - z[1], q);
      const len = Math.hypot(tx, ty);
      if (len > 1) {
        A = tx / len;
        B = ty / len;
      }
      const sweep = Math.sin(fish.t * 4 + (u / w) * 6) * 22 * (1 - smooth(0.04, 0.32, u / w));
      X -= B * sweep;
      Y += A * sweep;
    }
    const rail = [X, Y, A, B, dx];
    rails.set(u, rail);
    return rail;
  };
  stamp(
    b,
    'delta',
    name,
    (x, y) => {
      const [X, Y, A, B, dx] = centre(x);
      const v = lerp((0.535 - y / h) * height, (mouthV - y / h) * height + lift, smooth(-78, nose, dx)) * side;
      return [X - B * v, Y + A * v];
    },
    { e: fish.fl > 0 ? 0.75 : 0 },
  );
}

export function tailAboveSand(b, fish) {
  const [, , w, h] = frameOf('delta', 'carp.tail').r;
  const a = lerp(-0.55, 1.5, 1 - (1 - (fish.swing || 0)) ** 3) * fish.f;
  const s = Math.sin(a),
    c = Math.cos(a),
    k = fish.tail;
  stamp(
    b,
    'delta',
    'carp.tail',
    (x, y) => {
      const u = (1 - x / w) * 238 * k,
        v = (0.48 - y / h) * 194 * k;
      return [fish.tx + u * s + v * c, -14 + u * c - v * s];
    },
    { e: fish.fl > 0 ? 0.78 : 0 },
  );
}
