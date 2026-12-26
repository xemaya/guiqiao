// Faces look up at the surface. The mirror pass reverses the vertical
// coordinate, so the fingertips at v=0 must be nearest to the waterline.
import { clamp, hash, PI } from '../util.js';
import { frameOf, stamp } from '../figure.js';

const robes = ['under.rose', 'under.jade', 'under.gold'];
export function drowned(m, x, y, t, o = {}) {
  const { f = 1, wear = 0, knock = 1, s = 1, a = 1 } = o;
  const q = hash(x * 0.013 + (o.seed || 0)) * 9;
  const hit = (i) => Math.max(0, Math.sin(t * 5.4 + q + i * PI)) ** 3 * knock;
  const left = hit(0),
    right = hit(1);
  const [, , w, h] = frameOf('mirror', robes[wear]).r;
  stamp(
    m,
    'mirror',
    robes[wear],
    (u, v) => {
      const px = u / w - 0.5,
        depth = v / h;
      const sway = Math.sin(t * 1.45 + depth * 4 + q) * depth * 7;
      const lift = (px < 0 ? left : right) * 12 * clamp(1 - depth * 3);
      const voice =
        Math.sin(t * 6.3 + q) *
        Math.sin(t * 1.7 + q * 2) *
        Math.max(0, 1 - Math.abs(px) * 7 - Math.abs(depth - 0.245) * 12);
      return [x + (px * 104 * f + sway) * s, y + (14 + depth * 171 - lift + voice * 1.9) * s];
    },
    { alpha: a, tint: [0.86, 1.1, 1.18, 1], e: 0.045 },
  );
  return Math.max(left, right) > 0.93;
}

export const ripple = (g, x, y = 0, r = 34) => g.fx.ring(x, y - 3, r, [0.78, 0.95, 1, 1], 0.7, 0.6, 0.22);
