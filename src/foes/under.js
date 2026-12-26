// Whoever is under the water of 罔两城: the people whose shadows walk about up there in their clothes.
// Drawn into the mirror (painter.js turns it over): v is how deep. They stand below, look up, and knock at the surface. Nothing of it can be heard.
import { clamp, hash, PI, TAU } from '../util.js';
import { M } from '../batch.js';

const SKIN = [0.86, 0.98, 1, 1],
  HAIR = [0.05, 0.09, 0.14, 1],
  HOLLOW = [0.02, 0.05, 0.08, 1],
  INK = [0.016, 0.016, 0.028, 1];

const oval = (at, x, y, rx, ry, k = 14) =>
  Array.from({ length: k }, (_, i) => at(x + Math.cos((i / k) * TAU) * rx, y + Math.sin((i / k) * TAU) * ry));

// robe: what is left of its colour. knock 0..1: how hard; it goes to and fro by itself
export function drowned(m, x, y, t, o = {}) {
  const { f = 1, robe = [0.34, 0.5, 0.56, 1], knock = 1, s = 1, a = 1 } = o,
    q = hash(x * 0.013 + (o.seed || 0)) * 9,
    sway = Math.sin(t * 0.9 + q) * 4,
    at = (u, v) => [x + (u * f + sway * (v / 170)) * s, y + v * s],
    c = (k) => [k[0], k[1], k[2], (k[3] ?? 1) * a],
    hit = (i) => Math.max(0, Math.sin(t * 5.4 + q + i * PI)) ** 3 * knock;
  // the robe spreads out below him, the way cloth does in water
  const hem = Array.from({ length: 9 }, (_, i) => at(-34 + i * 8.5, 164 + Math.sin(t * 1.3 + i * 1.7 + q) * 7));
  m.shape(
    [at(-15, 66), at(15, 66), at(21, 104), ...hem.reverse(), at(-21, 104)],
    c(robe),
    M.BODY,
    0.1,
    9,
    ...at(0, 110),
  );
  m.tube([at(-3, 70), at(-9, 118), at(-14, 158)], [2, 1.4, 1], c(HOLLOW), M.BODY, 0, 0);
  // his hair stands up off him towards the light, and to both sides
  for (let i = 0; i < 9; i++) {
    const e = (i - 4) / 4,
      w = Math.sin(t * 1.1 + i * 0.9 + q),
      l = 1 - Math.abs(e) * 0.3;
    m.tube(
      [at(e * 9, 40), at(e * 20 + w * 3, 40 - 17 * l), at(e * 33 + w * 8, 40 - 25 * l + Math.abs(w) * 5)],
      [5, 3.2, 0.5],
      c(HAIR),
      M.BODY,
      0,
      0,
    );
  }
  m.shape(oval(at, 0, 40, 14, 15), c(HAIR), M.BODY, 0, 3);
  m.shape(oval(at, 0, 46, 10.5, 13.5), c(SKIN), M.BODY, 0.2, 5);
  for (const e of [-1, 1]) m.shape(oval(at, e * 4.4, 43.5, 2.5, 3.4), c(HOLLOW), M.GLOW, 0, 1);
  // his mouth opens and shuts
  const say = clamp(0.5 + 0.5 * Math.sin(t * 6.3 + q) * Math.sin(t * 1.7 + q * 2));
  m.shape(oval(at, 0, 53, 2.6, 0.7 + 3 * say), c(HOLLOW), M.GLOW, 0, 0.6);
  for (const i of [0, 1]) {
    const e = i ? 1 : -1,
      k = hit(i),
      h = 17 - k * 13;
    m.tube([at(e * 15, 72), at(e * 29, 48), at(e * 19, h + 9)], [6, 5, 3.6], c(robe), M.BODY, 0.1);
    m.disc(...at(e * 18, h), 5.4 * s, c(SKIN), M.BODY, 0.3, 10);
  }
  return Math.max(hit(0), hit(1)) > 0.93;
}

// where a face should be: a wash of ink, thick at the brow, and it runs at the chin
export function blot(b, x, y, f, s = 1) {
  const p = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * TAU,
      c = Math.cos(a),
      v = Math.sin(a),
      k = 1 + 0.07 * Math.sin(a * 3 + 1.1) + 0.05 * Math.sin(a * 7);
    return [x + f * (1.5 + (c * 8.6 + (v < 0 ? v * 1.6 : 0)) * k) * s, y + (v * 11.5 * k - 0.5) * s, 0];
  });
  b.shape(p, INK, M.GLOW, 0, 2);
  for (const [u, l, r] of [
    [-2.6, 8, 1.1],
    [1.8, 13, 1.3],
    [5, 6, 0.9],
  ])
    b.tube(
      [
        [x + f * u * s, y - 8 * s],
        [x + f * (u + 0.4) * s, y - (10 + l) * s],
      ],
      [r * 1.5, r * 0.6],
      INK,
      M.GLOW,
      0,
    );
}

// one ring on the water, as somebody down there knocks
export const ripple = (g, x, y = 0, r = 34) => g.fx.ring(x, y - 3, r, [0.78, 0.95, 1, 1], 0.7, 0.6, 0.22);
