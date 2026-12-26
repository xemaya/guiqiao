// S01 濠梁苇岸. Art only. Coordinates are world units at HALF_H = 376.
// Each source rect is [left, top, width, height] in PNG/WebP pixels, top-left origin.
// Subframes are views into the same texture, not copies. Keep a margin for mipmaps.
export const sizes = {
  dawn: [2022, 778],
  bank: [2172, 724],
  bridge: [2172, 724],
  willow: [1448, 1086],
  stele: [1278, 1230],
  plumes: [1774, 887],
  shoal: [2172, 724],
  chun: [1536, 1024],
  courtyard: [2172, 724],
  sword: [724, 2172],
  props: [1254, 1254],
};

export const artKeys = Object.keys(sizes).map((k) => 'haoliang/' + k);
const rects = {
  bank: [0, 80, 2172, 500],
  bridge: [60, 188, 2050, 350],
  willow: [0, 0, 1448, 1068],
  stele: [0, 235, 1278, 773],
  plumes: [0, 0, 1470, 887],
  shoal: [0, 305, 2172, 144],
  chun: [0, 0, 1536, 1000],
  courtyard: [0, 80, 2172, 516],
  sword: [240, 40, 244, 2090],
  // the shoal in three: its two ends, and a middle that goes on for ever when every other one is turned round
  quayL: [0, 305, 560, 144],
  quayM: [560, 305, 1000, 144],
  quayR: [1560, 305, 612, 144],
  table: [28, 222, 564, 216],
  basin: [682, 200, 518, 264],
  letter: [40, 791, 555, 306],
  cushion: [666, 783, 546, 307],
};
export const pieces = Object.fromEntries(
  Object.entries(rects).map(([key, box]) => {
    const name = sizes[key] ? key : key.startsWith('quay') ? 'shoal' : 'props';
    const [W, H] = sizes[name], [x, y, w, h] = box;
    return [key, { texture: 'haoliang/' + name, box, ratio: h / w, uv: [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H] }];
  }),
);

// Preview [label, camera x, optional zoom, optional camera y], not encounter triggers.
export const stops = [
  ['碑岸', 0], ['取刀', -413, 2.45, 86], ['大椿树下', 1590], ['桥头旧信', 3050],
  ['守渡浅滩', 4100], ['大椿庭院', 5650],
];
export const anchors = {
  stele: [-523, -6], sword: [-391, -2], table: [1620, -5], letter: [3400, -6],
  guard: [4260, 0], court: [5600, -6],
};
export const initial = {
  swordTaken: false, letterTaken: false, seals: 6, showThreads: true,
  inscription: '濠', foreground: true, props: true, mist: true,
};

// Local x is measured from the centre of a particular shot. A compass fixed to the
// shore (p=1) tracks the player, while trees slide slowly and near reeds move faster.
export const layer = (kind, focus, dx, foot, width, p, options = {}) => ({
  kind, x: focus * p + dx, y: foot, width, p, ...options,
});
// A walk of stone from x0 to x1, its top at 0. For a road whose water lies lower than the stone
export const quay = (x0, x1, wide = 0.62) => {
  const ends = pieces.quayL.box[2] + pieces.quayR.box[2] - 330, // the slopes at both ends lie outside
    mid = pieces.quayM.box[2],
    n = Math.max(1, 2 * Math.round(((x1 - x0) / wide - ends) / mid / 2 - 0.5) + 1),
    k = (x1 - x0) / (ends + n * mid),
    out = [];
  let x = x0 - 150 * k;
  const lay = (kind, flip) => {
    const w = pieces[kind].box[2] * k;
    out.push(layer(kind, 0, x + w / 2, 2 - 57 * k, w + 0.8, 1, { flip }));
    x += w;
  };
  lay('quayL');
  for (let i = 0; i < n; i++) lay('quayM', i % 2 === 1);
  lay('quayR');
  return out;
};
const b = (focus, dx, width, p, fog, h = 1) =>
  layer('bank', focus, dx, -14, width, p, { haze: fog, heightScale: h, sway: .15, edge: .06 });
const shelf = (x, y, w) => layer('shoal', 0, x, y, w, 1);
const reed = (focus, dx, w, y, p, flip = false) =>
  layer('plumes', focus, dx, y, w, p, { flip, sway: .43, blur: .24, haze: .01 });

// The dry-ground plates are behind the feet. A level still owns its own collision geometry.
export const landscape = [
  b(0, -801, 1190, .54, .025, 1.01),
  b(0, 545, 1060, .54, .05, .93),
  b(1590, 254, 824, .54, .19, .76),
  b(3140, 678, 1010, .54, .06, .97),
  b(4520, 818, 980, .54, .09, 1.07),
  b(5600, 944, 1400, .54, .14),
  layer('bridge', 0, -114, -5, 624, .54, { heightScale: 1.06, haze: .012 }),
  b(0, -561, 545, .54, .04, .72),
  b(0, 395, 613, .54, .06, .79),
  layer('courtyard', 5650, -4, -10, 1580, .971, { haze: .04 }),
  layer('willow', 0, 336, -20, 862, .96, { haze: .01 }),
  layer('chun', 1590, 95, -18, 971, .92, { haze: .015 }),
  layer('willow', 3060, -351, -15, 612, .94, { flip: true, haze: .21 }),
  layer('chun', 5650, -167, -14, 858, .95, { haze: .04 }),
  // The second crossing is seen up close on the approach to the guard.
  layer('bridge', 3050, -12, -6, 1010, .91, { haze: .14 }),
  b(2230, 0, 810, .88, .12, .75),
  b(3810, -110, 680, .88, .025, .74),
  b(4470, 194, 981, .88, .04, .76),
  layer('stele', 0, ...anchors.stele, 193, 1),
  shelf(-489, -8, 348),
  shelf(1590, -22, 970),
  shelf(3430, -9, 323),
  shelf(5570, -37, 1480),
];
export const furniture = [
  layer('sword', 0, ...anchors.sword, 17.6, 1, { hidden: 'swordTaken' }),
  layer('cushion', 0, 1486, -5, 91, 1),
  layer('table', 0, ...anchors.table, 162, 1),
  layer('basin', 0, 1645, 35, 74, 1),
  layer('letter', 0, ...anchors.letter, 77, 1, { hidden: 'letterTaken' }),
  layer('cushion', 0, 5410, -5.5, 96, 1),
  layer('table', 0, ...anchors.court, 190, 1),
  layer('basin', 0, 5576, 41, 76, 1),
];

export const foreground = [
  reed(0, -501, 586, -339, 1.25), reed(875, 110, 439, -310, 1.32),
  reed(1590, 543, 549, -362, 1.19, true), reed(3040, -560, 448, -293, 1.39),
  reed(4100, 584, 437, -317, 1.25, true), reed(5650, -583, 382, -294, 1.36),
];
