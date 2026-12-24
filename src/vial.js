// One painted bottle, for everyone who draws one.
import { stamp, frameOf } from './figure.js';

export const CELADON = [0.45, 1, 0.82, 1];
// laid through any place, size and lean: used by the ones that stand, the one that falls, and the empty one she throws away
export function bottle(b, x, y, r = 0, k = 1, o = {}) {
  const q = frameOf('foes', 'yao'),
    S = q.s * k,
    c = Math.cos(r),
    s = Math.sin(r),
    H = 21 * k;
  stamp(
    b,
    'foes',
    'yao',
    (px, py) => {
      const u = (px - q.o[0]) * S,
        v = (q.o[1] - py) * S - H;
      return [x + u * c - v * s, y + H + u * s + v * c];
    },
    o,
  );
}
