// Painted parts use the normal scene triangles. They can move, be reflected
// or be cut with their owner. Coordinates here are world units at the centre.
import { frameOf, stamp } from '../figure.js';

export function cutout(b, sheet, key, x, y, width, height, options = {}) {
  const q = frameOf(sheet, key);
  if (!q || options.alpha <= 0) return;
  const [, , w, h] = q.r,
    angle = options.angle || 0,
    c = Math.cos(angle),
    s = Math.sin(angle),
    W = width ?? (height * w) / h,
    H = height ?? (width * h) / w;
  stamp(
    b,
    sheet,
    key,
    (u, v) => {
      const dx = (u / w - 0.5) * W,
        dy = (0.5 - v / h) * H;
      return [x + dx * c - dy * s, y + dx * s + dy * c];
    },
    options,
  );
}
