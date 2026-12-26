// 濠梁苇岸 along the first road: codex's pieces (haoliang/layout.js), laid out for a road twice as long as his own.
// His first two pictures, the stele on the bank and the great tree, stand as he composed them, only further to the left. After them: reeds and open water by turns,
// a willow where a lesson begins, his bridge where the planks are, and his wall with the round gate at the end.
import { layer, quay } from '../haoliang/layout.js';

export const TREE = -100, // where the old man sits
  O = TREE + 72 - 1620, // his table is at 1620
  STELE = O - 523,
  SWORD = O - 391,
  WATER = -26; // lower than his: one has to see where the stone ends
const DOWN = WATER + 3; // his pieces are drawn for water at -3

const put = (kind, focus, dx, foot, width, p, o) => layer(kind, focus, dx, foot + DOWN, width, p, o);
const reeds = (focus, dx, width, p, haze, heightScale = 1, flip = false) =>
  put('bank', focus, dx, -14, width, p, { haze, heightScale, flip, sway: 0.15, edge: 0.06 });
const tuft = (focus, dx, width, y, p, flip = false) =>
  layer('plumes', focus, dx, y, width, p, { flip, sway: 0.43, blur: 0.24, haze: 0.01 });

export default function place({ gap, planks, end }) {
  const wall = end - 330;
  return {
    water: WATER,
    threads: [
      [O + 1590, -900, 300],
      [planks[0], -650, 320],
      [wall, -525, 346],
    ],
    landscape: [
      // far away, on the other side of the water
      reeds(O, -801, 1190, 0.54, 0.025, 1.01),
      reeds(O, 545, 1060, 0.54, 0.05, 0.93),
      reeds(O + 1590, 254, 824, 0.54, 0.19, 0.76),
      put('bridge', O, -114, -5, 624, 0.54, { heightScale: 1.06, haze: 0.012 }),
      reeds(O, -561, 545, 0.54, 0.04, 0.72),
      reeds(O, 395, 613, 0.54, 0.06, 0.79),
      ...[
        [1900, 120, 1010, 0.06, 0.97],
        [3950, -420, 980, 0.09, 1.07],
        [5300, 90, 1190, 0.05, 0.9, true],
        [6400, 260, 824, 0.14, 0.8],
        [8650, -120, 1240, 0.05, 1],
        [10900, 60, 1120, 0.08, 1.05, true],
        [12500, 200, 1400, 0.14, 1],
      ].map(([f, dx, w, h, k, flip]) => reeds(f, dx, w, 0.54, h, k, flip)),
      put('bridge', 3275, 90, -5, 600, 0.54, { heightScale: 1.04, haze: 0.05 }),
      put('bridge', 7465, -160, -5, 560, 0.54, { heightScale: 1.05, haze: 0.08, flip: true }),
      // nearer
      put('willow', gap[1] + 380, 0, -20, 700, 0.94, { flip: true, haze: 0.12 }),
      put('willow', 5425, 40, -20, 760, 0.94, { haze: 0.1 }),
      put('willow', 8350, 120, -20, 820, 0.95, { haze: 0.05 }),
      put('chun', O + 1590, 95, -18, 971, 0.92, { haze: 0.015 }),
      put('bridge', (planks[0] + planks[1]) / 2, 0, -6, 1010, 0.93, { haze: 0.1 }),
      reeds(2050, 40, 760, 0.88, 0.1, 0.72),
      reeds(4650, -60, 900, 0.88, 0.08, 0.7, true),
      reeds(6100, 0, 700, 0.88, 0.08, 0.74),
      reeds(9120, 40, 860, 0.88, 0.05, 0.7),
      reeds(10560, -110, 680, 0.88, 0.025, 0.74),
      reeds(11060, 230, 981, 0.88, 0.04, 0.72, true),
      put('courtyard', wall, 0, -10, 1580, 0.971, { haze: 0.04 }),
      // what she walks on
      ...quay(O - 1000, gap[0]),
      ...quay(gap[1], planks[0]),
      ...quay(planks[1], end + 1300),
      layer('stele', 0, STELE, -4, 193, 1),
    ],
    furniture: [
      layer('sword', 0, SWORD, 0, 17.6, 1, { hidden: 'swordTaken' }),
      layer('cushion', 0, TREE - 2, -5, 128, 1),
      // The rim sits under the resting elbow, at the same height as the desk in the yard.
      layer('table', 0, TREE + 106, -3, 213, 1, { heightScale: 1.18 }),
      layer('letter', 0, planks[0] - 190, -4, 77, 1, { hidden: 'letterTaken' }),
    ],
    foreground: [
      tuft(O, -501, 586, -339, 1.25),
      tuft(O + 875, 110, 439, -310, 1.32),
      tuft(O + 1590, 543, 549, -362, 1.19, true),
      ...[1500, 2900, 4500, 6000, 7300, 8900, 10500, 11900].map((f, i) =>
        tuft(f, i % 2 ? 560 : -520, 440 + ((i * 53) % 120), -345 + ((i * 31) % 40), 1.25 + (i % 3) * 0.06, i % 2 === 1),
      ),
    ],
  };
}
