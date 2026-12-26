// 扶摇海 · 天穹母轴. A road of islands over the clouds, up to where the bells hang and down again; a broken bridge; the back of a dead fish; and at the end of it the axle everybody hangs from.
import { hash } from '../../util.js';
import { Level, PL, S } from '../../level.js';

export default function level() {
  const I = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'stone', float: true, root: true, h: 86, ...o }),
    EDGE = 19420, // here the wind lets nobody by
    AXLE = 19720,
    END = 21700,
    props = [];
  for (let i = 0; i < 12; i++)
    props.push({
      n: 'tree_spring',
      x: [-420, 1420, 3300, 4760, 6420, 8240, 10840, 12200, 13500, 18000, 19900, 22100][i],
      p: 0.95,
      w: [620, 420, 640, 560, 480, 620, 460, 600, 520, 640, 520, 560][i],
      y: [-30, 10, 30, 30, 30, 390, -30, -40, -40, -40, -40, -40][i],
      flip: i & 1,
      fog: 0.1,
      base: 0.15,
      tint: [0.62, 0.72, 0.95, 1],
    });
  for (const [n, x, p, w, y] of [
    ['gate', -40, 0.985, 560, -10],
    ['pavilion', 3820, 0.96, 460, 40],
    ['stage', 4560, 0.94, 900, 30],
    ['pavilion', 8700, 0.96, 480, 400],
    ['hall', 9060, 0.93, 720, 390],
    ['stage', 14980, 0.95, 1360, -14],
    ['pavilion', 14240, 0.9, 420, -14],
    ['pavilion', 15760, 0.9, 420, -14],
    ['gate', 20030, 0.985, 620, -10],
  ])
    props.push({ n, x, p, w, y, fog: 0.1, glow: 0.6, sway: 0, tint: [0.8, 0.85, 1, 1] });
  // islands nobody can get to
  for (let i = 0; i < 9; i++)
    props.push({
      n: ['pavilion', 'tree_spring', 'hall'][i % 3],
      x: 900 + i * 2360 + hash(i) * 500,
      p: 0.45 + hash(i + 5) * 0.2,
      w: 300 + hash(i * 3) * 220,
      y: 60 + hash(i * 7) * 240,
      flip: i & 1,
      fog: 0.34,
      base: 0.3,
      sway: 0,
      tint: [0.7, 0.8, 1, 1],
    });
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
      PL(5820, 6160, 262),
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
      PL(12470, 12730, 205),
      I(14080, 15900),
      { x0: 16050, x1: EDGE, y: 0, t: 'kun', h: 128, tint: [0.62, 0.7, 0.82, 1] },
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
        lock: [EDGE - 1000, EDGE + 40],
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
      { x: 1080, to: 1960, k: [['J'], '等它下来，格'], big: '你去，它就飞' },
      { x: 2120, to: 2660, k: [['K'], '穿过去，风带他下去'], big: '他不落地' },
      { x: 4000, to: 4700, k: [['W'], '加左右，再按', ['K'], '往上斜着穿', ['L'], '归鞘'], big: '线在她头上' },
      { x: 7800, to: 8500, k: [['J'], '音环到身前，打回去'], big: '先让钟哑了' },
      { x: 12420, to: 12860, k: [['K', 'K', 'K'], '从线上穿过去', ['L'], '一起断'] },
    ],
    writing: [
      { at: -520, x: -180, pale: 1 },
      { at: 3080, x: 3420, pale: 1 },
      { at: 7560, x: 7740, pale: 1 },
      { at: AXLE + 40, x: AXLE + 270, pale: 1 },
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
