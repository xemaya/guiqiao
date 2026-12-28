// 扶摇海 · 天穹母轴. A road of islands over the clouds, up to where the bells hang and down again; a broken bridge; the back of a dead fish; and at the end of it the axle everybody hangs from.
import { hash } from '../../util.js';
import { Level, PL, S } from '../../level.js';

export default function level() {
  const I = (x0, x1, y = 0, o = {}) => ({
      x0,
      x1,
      y,
      t: 'reef',
      float: true,
      skin: 'sky_island',
      bare: true,
      h: 86,
      ...o,
    }),
    EDGE = 19420, // here the wind lets nobody by
    AXLE = 19720,
    END = 21700,
    props = [];
  // The roofs and rib reefs belong to separate parallax planes. Nothing
  // enters the vertical lane above the broken bridge or the vane.
  for (const [n, x, p, w, y] of [
    ['sky_chime', 210, 0.68, 492, 0],
    ['sky_walk', 2130, 0.52, 720, 75],
    ['sky_rib', 3380, 0.78, 537, -23],
    ['sky_walk', 4930, 0.66, 884, -165],
    ['sky_chime', 6125, 0.55, 385, 106],
    ['sky_rib', 6990, 0.68, 665, -7],
    ['sky_walk', 8600, 0.76, 944, 208],
    ['sky_chime', 9530, 0.69, 670, 254],
    ['sky_rib', 10820, 0.58, 694, -176],
    ['sky_walk', 12700, 0.76, 816, -130],
    ['sky_chime', 13600, 0.54, 482, 30],
    ['sky_walk', 15100, 0.66, 1050, -210],
    ['sky_rib', 16660, 0.84, 1380, -84],
    ['sky_rib', 18140, 0.73, 1130, -180],
    ['sky_chime', 19060, 0.51, 425, 128],
    ['sky_walk', 20500, 0.47, 570, 60],
    ['sky_rib', 22650, 0.58, 812, -110],
  ])
    props.push({ n, x, p, w, y, flip: x % 3 === 0, fog: 0.68 - 0.42 * p, base: 0.2, sway: 0, tint: [0.9, 0.86, 1, 1] });
  for (let i = 0; i < 8; i++)
    props.push({
      n: i % 2 ? 'sky_walk' : 'sky_chime',
      x: 680 + i * 3010 + hash(i) * 600,
      p: 0.22 + hash(i + 7) * 0.15,
      w: 190 + hash(i + 4) * 148,
      y: 168 + hash(i + 8) * 260,
      flip: i & 1,
      fog: 0.57,
      base: 0.2,
      sway: 0,
    });
  for (const [x, top, w, flip] of [
    [-898, 0, 308, 0],
    [836, 0, 241, 1],
    [1248, 40, 133, 0],
    [5060, 60, 234, 1],
    [6834, 60, 129, 0],
    [9635, 250, 204, 1],
    [10596, 0, 155, 0],
    [13840, 0, 157, 1],
  ])
    props.push({ n: 'bank_maple', x, w, flip, p: 1, y: top - 4, base: 0.23, fog: 0.05, sway: 0.12 });
  props.sort((a, b) => a.p - b.p);
  return new Level({
    water: -99999,
    mid: END / 2,
    props,
    start: [-700, 0],
    x0: -900,
    x1: END + 900,
    end: END,
    top: 1200,
    deep: -560,
    lookAt: () => 0,
    beasts: [
      { n: 'kun', p: 0.16, off: 120, w: 1500, y: -90, a: (x) => 1 - Math.abs(x - 16700) / 1300 },
      { n: 'peng', p: 0.18, off: 160, w: 1500, y: 20, a: (x, s) => (s - 0.35) * 2 },
    ],
    // the vane: where it stands, between where it blows, from what height to what
    updraft: { x: 7110, a: 7220, b: 7560, y0: 60, y1: 620, top: 440 },
    // from one bank to the other; where it has parted; where they stand when they are over
    crossing: { from: 11000, to: 11780, a: 11290, b: 11490, home: 10780 },
    edge: EDGE,
    plats: [
      I(-1300, 1000),
      I(1180, 1960, 40),
      I(2260, 2640, 130),
      I(2960, 5220, 60),
      I(5440, 6560, 60),
      PL(5820, 6160, 262, { t: 'reef', bare: true, skin: 'sky_island' }),
      I(6780, 7520, 60),
      // up there the bells hang
      I(7570, 9320, 420),
      I(9500, 9860, 250, { h: 60 }),
      I(10040, 10360, 120, { h: 60 }),
      I(10520, 11000),
      { x0: 11000, x1: 11290, y: 0, t: 'wood', h: 16, hide: true, thin: true, float: true },
      { x0: 11490, x1: 11780, y: 0, t: 'wood', h: 16, hide: true, thin: true, float: true },
      I(11780, 13920),
      // a gallery to look down from, on eight strings in a row
      PL(12470, 12730, 205, { t: 'reef', bare: true, skin: 'sky_island' }),
      I(14080, 15900),
      { x0: 16050, x1: EDGE, y: 0, t: 'kun', bare: true, h: 128, tint: [0.62, 0.7, 0.82, 1] },
      I(AXLE, END + 1300, 0),
    ],
    lamps: [
      [2110, 250],
      [2800, 300],
    ],
    groups: [
      // 学鸠, alone: do not fly at it, let it come down
      { at: 1100, foes: [S('dove', 1680, { y: 40 })] },
      // 御风, alone, on a small island with an edge to it
      { at: 1900, foes: [S('gale', 2520, { y: 130 })] },
      // 飞仙, alone: over her head
      { at: 4160, y: 60, lock: [4000, 5160], awake: 1, waves: [[S('xian', 4760, { y: 60 })]] },
      // the wind below, the archer above
      {
        at: 5500,
        foes: [S('gale', 6060, { y: 60 }), S('bow', 6010, { y: 262 }), S('dove', 6360, { y: 60 })],
      },
      // 钟官, alone; and then with those he keeps under his bells
      {
        at: 7960,
        y: 420,
        lock: [7800, 9200],
        awake: 1,
        waves: [
          [S('zhong', 8860, { y: 420 })],
          [S('zhong', 8960, { y: 420 }), S('dove', 8500, { y: 420 }), S('dove', 7900, { y: 420, f: 1 })],
        ],
      },
      // eight of them, asleep on their strings
      { at: 12420, foes: Array.from({ length: 8 }, (_, i) => S('xian', 12880 + i * 98, { f: i & 1 ? 1 : -1 })) },
      {
        at: 17560,
        lock: [17400, 18560],
        awake: 1,
        waves: [[S('zhong', 18300), S('xian', 17960), S('xian', 17480, { f: 1 })]],
      },
      // out of the wind, when she has knocked on her scabbard (beats.js)
      {
        at: 1e7,
        cliff: 1,
        lock: [EDGE - 1000, EDGE - 20], // threaded dashes obey the same limit as the wind
        awake: 1,
        waves: [
          [
            S('xian', EDGE - 230),
            S('dove', EDGE - 330),
            S('dove', EDGE - 140),
            S('dove', EDGE - 860, { f: 1 }),
            S('xian', EDGE - 780, { f: 1 }),
          ],
        ],
      },
    ],
    mids: [{ k: 'niao', at: 14420, lock: [14240, 15740], x: 15260 }],
    boss: { cue: 'dragon', at: 20260, lock: [20080, 21600], x: 21900 },
    hints: [
      { x: 1080, to: 1960, k: [['guard'], '等它下来，格'], big: '你去，它就飞' },
      { x: 2120, to: 2660, k: [['K'], '穿过去，风带他下去'], big: '他不落地' },
      { x: 4000, to: 4700, k: [['W'], '加左右，再按', ['K'], '往上斜着穿', ['L'], '归鞘'], big: '线在她头上' },
      { x: 7800, to: 8500, k: [['guard'], '音环到身前，打回去'], big: '先让钟哑了' },
      { x: 12420, to: 12860, k: [['K', 'K', 'K'], '从线上穿过去', ['L'], '一起断'] },
    ],
    writing: [
      { at: -520, x: -180, pale: 1 },
      { at: 3080, x: 3420, pale: 1 },
      { at: 6640, x: 6960, pale: 1 },
      { at: AXLE - 240, x: AXLE, pale: 1, top: 480, size: 58 },
    ],
    slips: [
      [640, 92],
      [3960, 152],
      [AXLE + 130, 92],
    ],
    bottles: [
      [5080, 60],
      [9240, 420],
      [13800, 0],
      [17200, 0],
      [18700, 0],
    ],
  });
}
