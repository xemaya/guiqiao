// 最后一星灯芯: what 宵烛 has left behind in 蝶's lapel. From the bronze door on she carries it, and it is the only warm thing in the picture.
import { M } from '../batch.js';

export const FLAME = [1, 0.62, 0.24, 1];
const KNOT = [1, 0.9, 0.62, 1];

// where it sits on her
export const lapel = (p) => {
  const [x, y] = (p.rig && p.rig.j && p.rig.j.head) || [p.x, p.y + 150];
  return [x + p.f * 2, y - 40];
};

export function wick(b, x, y, t, a = 1) {
  const k = a * (0.92 + 0.08 * Math.sin(t * 2.1));
  b.glow(x, y, 88, FLAME, 0.34 * k);
  b.glow(x, y, 26, FLAME, 0.9 * k);
  b.quad(x, y, 7, 10, 0, [KNOT[0], KNOT[1], KNOT[2], a], M.DISC, 1.4);
}
