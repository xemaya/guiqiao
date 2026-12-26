// 濠梁, the old bridge. The road begins on a white page and ends where the first road began: the same bank, the same bridge (haoliang/layout.js).
// As long as the page is white only a few strokes of it can be seen; when the morning comes, all of it.
import { layer, quay } from '../haoliang/layout.js';

export const BANK = 160, // the first stone, 濠. Nobody sees it on the way in
  STONE = 3400, // the second one, 梁
  LOCK = [3760, 5280],
  SEAT = 4600, // where he sits, and has sat for a hundred years
  MOUTH = SEAT - 88, // where the blade comes out of the sheath, beside his hand
  BREAK = SEAT + 430, // and behind him the place where it gives way
  BESIDE = SEAT - 176, // where she stands when he goes down
  FAR = 6100, // the end of the paper
  WATER = -26;
const DOWN = WATER + 3,
  put = (kind, focus, dx, foot, width, p, o) => layer(kind, focus, dx, foot + DOWN, width, p, o),
  reeds = (focus, dx, width, p, haze, heightScale = 1, flip = false) =>
    put('bank', focus, dx, -14, width, p, { haze, heightScale, flip, sway: 0.15, edge: 0.06 }),
  tuft = (focus, dx, width, y, p, flip = false, shore = 0) =>
    layer('plumes', focus, dx, y, width, p, { flip, sway: 0.43, blur: 0.24, haze: 0.01, shore });

// ink: how much of a thing can be seen on the white page; shore: it belongs to the other bank, where the first stone stands
export default {
  water: WATER,
  threads: [],
  landscape: [
    reeds(SEAT, -801, 1190, 0.54, 0.025, 1.01),
    reeds(SEAT, 645, 1060, 0.54, 0.05, 0.93),
    reeds(SEAT, -261, 545, 0.54, 0.04, 0.6),
    reeds(BREAK + 700, 200, 1010, 0.54, 0.06, 0.97, true),
    { ...reeds(BANK, -380, 900, 0.54, 0.05, 1), shore: 1, ink: 0.6 },
    { ...reeds(BANK, 420, 760, 0.54, 0.08, 0.86, true), shore: 1, ink: 0.6 },
    put('willow', SEAT, -560, -20, 760, 0.92, { haze: 0.1 }),
    { ...put('bridge', SEAT, 60, -6, 1080, 0.93, { haze: 0.06 }), ink: 0.42 },
    reeds(SEAT, 820, 860, 0.9, 0.05, 0.62, true),
    ...quay(LOCK[0] - 900, FAR + 500),
    { ...put('stele', STONE, 0, 19, 193, 1), ink: 0.9, mark: '梁' },
    { ...put('stele', BANK, 0, 19, 193, 1), ink: 0.9, mark: '濠', shore: 1 },
  ],
  furniture: [],
  foreground: [tuft(SEAT, -700, 586, -339, 1.25), tuft(SEAT + 700, 160, 549, -350, 1.19, true)],
};

// What the page remembers of the seven roads. show: which of them; n: a painting, seen only as thinned ink
const wash = (show, L) =>
  L.map(([n, dx, p, w, o]) => ({ show, n, x: SEAT + dx, p, w, y: -40, fog: 0.5, base: 0.2, sway: 0, ...o }));
export const memories = [
  ...wash('tai', [
    ['tree_spring', -620, 0.7, 620, { sway: 0.6 }],
    ['tree_autumn', 640, 0.7, 620, { sway: 0.6 }],
    ['stage', 0, 0.76, 980, { fog: 0.36 }],
  ]),
  ...wash('yu', [
    ['arch', -420, 0.66, 460],
    ['tree_winter', 420, 0.62, 640],
    ['arch', 120, 0.74, 560],
  ]),
  ...wash('sha', [
    ['mid_ribs', -300, 0.5, 1300, { y: -90 }],
    ['mid_ribs', 520, 0.6, 1200, { y: -110, flip: 1 }],
  ]),
  ...wash('deng', [
    ['pavilion', -520, 0.72, 420],
    ['pavilion', 560, 0.66, 520, { flip: 1 }],
    ['gate', 40, 0.6, 700, { fog: 0.6 }],
  ]),
  ...wash('yun', [
    ['cloud_a', -260, 0.5, 1500, { y: -120, sway: 0.5 }],
    ['cloud_a', 420, 0.68, 1500, { y: -190, sway: 0.5, flip: 1 }],
  ]),
  ...wash('cheng', [
    ['hall', -520, 0.64, 620],
    ['hall', 540, 0.64, 620, { flip: 1 }],
    ['gate', 20, 0.74, 820, { fog: 0.4 }],
  ]),
].sort((a, b) => a.p - b.p);
