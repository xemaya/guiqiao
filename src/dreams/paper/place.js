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
    ['jade_cluster', -575, 0.51, 405, { y: -90 }],
    ['jade_kiln', 198, 0.51, 655, { y: 24 }],
    ['jade_arch', -324, 0.74, 534, { fog: 0.36 }],
  ]),
  ...wash('sha', [
    ['marsh_barge', -210, 0.56, 832, { y: 106, fog: 0.32 }],
    ['marsh_yacht', 549, 0.49, 472, { y: 65, flip: 1 }],
    ['marsh_wreck', 321, 0.8, 724, { y: -64 }],
  ]),
  ...wash('deng', [
    ['jing_house', -620, 0.65, 540],
    ['jing_gallery', 576, 0.76, 754, { flip: 1 }],
    ['jing_gate', 0, 0.72, 728, { fog: 0.36 }],
  ]),
  ...wash('yun', [
    ['sky_island', -566, 0.52, 672, { y: 116 }],
    ['sky_chime', 455, 0.56, 382, { y: 130, flip: 1 }],
    ['sky_rib', 18, 0.76, 894, { y: -67, fog: 0.32 }],
  ]),
  ...wash('cheng', [
    ['qiao_wall', -490, 0.62, 858],
    ['qiao_street', 570, 0.64, 790, { flip: 1 }],
    ['qiao_gate', 22, 0.76, 946, { fog: 0.3 }],
    ['qiao_bough', 650, 0.85, 607, { y: 290, flip: 1 }],
  ]),
].sort((a, b) => a.p - b.p);
