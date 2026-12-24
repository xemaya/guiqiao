// Standing stones in a mulberry wood, then a hall. Every stone here has a line in it.
import { smooth, hash } from '../../util.js';
import { Level, PL, S } from '../../level.js';

export default function level() {
  const END = 12000,
    B = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'bone', h: 104, ...o }),
    props = [],
    things = [],
    W = (x, gap, o = {}) =>
      things.push({ k: 'wall', n: 'slab', x, y: -30, w: 196, h: 1010, gap: [gap[0], gap[1] + 30, gap[2]], ...o });
  for (let i = 0; i < 6; i++)
    props.push({
      n: 'tree_sang',
      x: -480 + i * 640 + hash(i + 3) * 220,
      p: 0.62,
      w: 560 + hash(i + 8) * 160,
      y: -92,
      flip: i & 1,
      fog: 0.34,
      base: 0.35,
    });
  for (let i = 0; i < 4; i++)
    props.push({
      n: 'tree_sang',
      x: -260 + i * 980 + hash(i + 40) * 260,
      p: 0.9,
      w: 900 + hash(i + 60) * 240,
      y: -66,
      flip: hash(i + 31) > 0.5,
      fog: 0.05,
      base: 0.16,
      tint: [0.86, 0.88, 0.86, 1],
    });
  for (let i = 0; i < 11; i++) {
    const x = 3900 + i * 820;
    props.push({ n: 'arch', x, p: 0.7, w: 640, y: -90, fog: 0.42, base: 0.3 });
  }
  for (let i = 0; i < 9; i++) {
    const x = 3700 + i * 1010;
    if (x > 6700 && x < 9100) continue;
    props.push({
      n: 'arch',
      x,
      p: 0.92,
      w: 900,
      y: -76,
      flip: i % 3 === 1,
      fog: 0.08,
      base: 0.2,
      tint: [0.78, 0.82, 0.82, 1],
    });
  }
  props.push({ n: 'knives', x: 11420, p: 1, w: 640, y: -4, fog: 0, sway: 0, tint: [0.9, 0.9, 0.9, 1] });
  props.sort((a, b) => a.p - b.p);
  W(860, [0, 86, 0]);
  W(1960, [0, 146, 24], { w: 176, flip: 1 });
  W(2620, [0, 86, 0], { bridge: 1 });
  for (const x of [4060, 4440, 4820])
    things.push({ k: 'chime', n: 'chime', x, y: 300, w: 372, h: 128, gap: [0, 70, 90] });
  for (const x of [5760, 6310]) things.push({ k: 'floor', n: 'beam', x, y: 274, w: 520, h: 36, gap: [0, 18, 90] });
  [
    [150, 14],
    [206, 10],
    [244, 5],
    [256, 0],
    [240, -6],
    [192, -12],
    [142, -12],
  ].forEach(([y, a], i) =>
    things.push({
      k: 'wall',
      n: 'pier',
      x: 7180 + i * 250,
      y: i > 5 ? -20 : -200,
      w: 88,
      h: i > 5 ? 1020 : 1200,
      gap: [0, y + (i > 5 ? 20 : 200), a],
      rib: 1,
    }),
  );
  return new Level({
    mid: END / 2,
    props,
    things,
    start: [-300, 0],
    x0: -480,
    x1: END + 860,
    end: END,
    top: 1050,
    lookAt: (x) => smooth(2900, 3700, x),
    plats: [B(-900, 2860), B(3560, 7020), PL(5230, 5430, 160, { t: 'bone' }), B(8600, END + 900)],
    lamps: [[3210, 250]],
    groups: [
      { at: 700, foes: [S('spear', 1260, { f: 1 }), S('spear', 1370, { f: 1 }), S('spear', 1480, { f: 1 })] },
      { at: 1500, foes: [S('chop', 1790, { f: -1 }), S('spear', 1690, { f: -1 })] },
      {
        at: 3950,
        lock: [3780, 5120],
        awake: 1,
        waves: [
          [S('chop', 4300), S('hook', 4700)],
          [S('spear', 3880, { f: 1 }), S('spear', 4440), S('spear', 4560), S('hook', 4980)],
          [S('chop', 4060), S('chop', 4820), S('hook', 3850, { f: 1 }), S('fan', 4600)],
        ],
      },
      {
        at: 5500,
        foes: [
          S('bow', 5650, { f: 1, y: 310 }),
          S('spear', 5850, { f: 1, y: 310 }),
          S('spear', 5700, { f: 1 }),
          S('spear', 5830, { f: 1 }),
          S('chop', 6260, { f: 1, y: 310 }),
          S('spear', 6380, { f: 1, y: 310 }),
          S('spear', 6240, { f: 1 }),
          S('hook', 6390, { f: 1 }),
        ],
      },
      {
        at: 8700,
        foes: [
          S('spear', 9190, { f: 1 }),
          S('chop', 9310, { f: 1 }),
          S('spear', 9420, { f: 1 }),
          S('spear', 9520, { f: 1 }),
        ],
      },
      {
        at: 9950,
        lock: [9760, 10960],
        awake: 1,
        waves: [[S('ward', 10560)], [S('ward', 10700), S('hook', 9900, { f: 1 }), S('spear', 10300)]],
      },
    ],
    boss: { cue: 'cook', at: END - 330, lock: [END - 760, END + 760], x: END + 300 },
    hints: [
      { x: 420, to: 760, k: [['K'], '顺着金线穿过去'], big: '石头里有一道缝' },
      { x: 958, to: 1130, k: [['L'], '归鞘，石头自己会散'] },
      { x: 1780, to: 1870, k: [['K'], '斜的缝，一样过得去'] },
      { x: 2040, to: 2200, k: [['L'], '归鞘'] },
      { x: 2380, to: 2530, k: [['K'], '过去'] },
      { x: 2716, to: 2860, k: [['L'], '倒下来，就是桥'] },
      { x: 3790, to: 4600, k: [['W', 'K'], '往上，穿过石磬', ['L'], '砸下去'] },
      { x: 5440, to: 6100, k: [['W', 'K'], '从底下穿上去', ['L'], '上下一起断'] },
      { x: 6800, to: 7100, k: [['K', 'K', 'K'], '一根接一根'], big: '七根，别停' },
      { x: 8760, to: 9000, k: [['L'], '归鞘'] },
      { x: 9760, to: 10900, k: [['K'], '砍不动，就从缝里过', ['L'], '三道缝，它就散了'] },
    ],
    writing: [
      { at: 60, x: 420 },
      { at: 3560, x: 3960, pale: 1 },
      { at: 6420, x: 6760, pale: 1 },
      { at: 10700, x: 11010, pale: 1 },
    ],
    slips: [
      [1500, 316],
      [5330, 226],
      [11060, 66],
    ],
    bottles: [
      [3640, 0],
      [6720, 0],
      [9060, 0],
      [11060, 0],
    ],
  });
}
