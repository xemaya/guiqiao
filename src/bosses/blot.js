// A red light where the picture is red already (blossom, curtains, sunset): an ink blot goes behind it, and it stays a little longer.
import { M } from '../batch.js';

const VER = [1, 0.12, 0.05, 1];

export function blot(g, x, y, r = 1) {
  g.fx.add({ x, y, size: 104 * r, c: [0.07, 0.01, 0.015, 0.95], m: M.INK, life: 0.4 });
  for (const [a, w] of [
    [0.12, 118],
    [1.69, 74],
  ])
    g.fx.add({ x, y, w: w * r, size: 6 * r, r: a, c: VER, e: 1, life: 0.32, star: 1, m: M.GLOW });
}
