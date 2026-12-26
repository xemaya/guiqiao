// 无厚谷. Standing stones in a mulberry wood, then a hall. Every stone here has a line in it.
import { smooth, hash } from '../../util.js';
import { Level, S } from '../../level.js';

export default function level() {
  const END = 19100,
    RIVER = [7760, 8720], // the gold that runs from the furnace. There is a dial over it, and no bridge (sun.js)
    RIBS = 12680,
    B = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'bone', h: 104, ...o }),
    props = [],
    things = [],
    W = (x, gap, o = {}) =>
      things.push({ k: 'wall', n: 'slab', x, y: -30, w: 196, h: 1010, gap: [gap[0], gap[1] + 30, gap[2]], ...o });
  for (let i = -2; i < 6; i++)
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
  for (let i = -1; i < 4; i++)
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
  for (let i = 0; i < 19; i++) {
    const x = 3900 + i * 820;
    props.push({ n: 'arch', x, p: 0.7, w: 640, y: -90, fog: 0.42, base: 0.3 });
  }
  for (let i = 0; i < 16; i++) {
    const x = 3700 + i * 1010;
    if ((x > RIBS - 480 && x < RIBS + 1920) || (x > RIVER[0] - 100 && x < RIVER[1] + 100)) continue;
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
  // the hollow tree: 支离疏 sits at the mouth of it (beats.js)
  props.push({ n: 'tree_hollow', x: 10503, p: 1, w: 854, y: -41, sway: 0.05 });
  props.push({ n: 'knives', x: END - 450, p: 1, w: 640, y: -4, fog: 0, sway: 0, tint: [0.9, 0.9, 0.9, 1] });
  props.sort((a, b) => a.p - b.p);
  W(860, [0, 86, 0]);
  W(1960, [0, 146, 24], { w: 176, flip: 1 });
  W(2620, [0, 86, 0], { bridge: 1 });
  for (const x of [4060, 4440, 4820])
    things.push({ k: 'chime', n: 'chime', x, y: 300, w: 372, h: 128, gap: [0, 70, 90] });
  for (const x of [6660, 7210]) things.push({ k: 'floor', n: 'beam', x, y: 274, w: 520, h: 36, gap: [0, 18, 90] });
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
      x: RIBS + i * 250,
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
    start: [-1150, 0],
    x0: -1350,
    x1: END + 860,
    end: END,
    top: 1050,
    lookAt: (x) => smooth(2900, 3700, x),
    river: RIVER,
    plats: [B(-1900, 2860), B(3560, RIVER[0]), B(RIVER[1], RIBS - 160), B(RIBS + 1420, END + 900)],
    lamps: [[3210, 250]],
    groups: [
      { at: 700, foes: [S('spear', 1260, { f: 1 }), S('spear', 1370, { f: 1 }), S('spear', 1480, { f: 1 })] },
      // 斫, alone: a seam left hanging is a seam lost
      { at: 1500, foes: [S('chop', 1760, { f: -1 })] },
      {
        at: 3950,
        lock: [3780, 5120],
        awake: 1,
        waves: [
          [S('hook', 4560)], // 曳, alone: what she left behind comes after her
          [S('hook', 3880, { f: 1 }), S('hook', 4980), S('spear', 4440)], // from both sides, one under the stone
          [S('chop', 4060), S('chop', 4820), S('fan', 4600)], // now nothing may be left hanging
        ],
      },
      {
        at: 6400,
        foes: [
          S('bow', 6550, { f: 1, y: 310 }),
          S('hook', 6750, { f: 1, y: 310 }),
          S('chop', 6600, { f: 1 }),
          S('spear', 6730, { f: 1 }),
          S('chop', 7160, { f: 1, y: 310 }),
          S('hook', 7280, { f: 1, y: 310 }),
          S('spear', 7140, { f: 1 }),
          S('chop', 7290, { f: 1 }),
        ],
      },
      // 流金司炉, alone; then with somebody who comes along her own seams
      {
        at: 9280,
        lock: [9120, 10280],
        awake: 1,
        waves: [[S('lu', 9920)], [S('lu', 10000), S('hook', 9240, { f: 1 })]],
      },
      // an empty shell of jade before the hollow tree: nobody in it, for whoever wants to try the heavy blade
      { at: 10390, foes: [S('jian', 10690, { f: -1, husk: 1 })] },
      // 玉骨剑侍, alone; then with 斫: now neither a crack nor a seam may be left waiting
      {
        at: 11040,
        lock: [10880, 11960],
        awake: 1,
        waves: [[S('jian', 11640)], [S('jian', 11730), S('chop', 11020, { f: 1 })]],
      },
      // behind the seven ribs, a row of them asleep
      {
        at: 14200,
        foes: [
          S('chop', 14690, { f: 1 }),
          S('hook', 14810, { f: 1 }),
          S('chop', 14920, { f: 1 }),
          S('hook', 15020, { f: 1 }),
        ],
      },
      // before the cook's door: one who wants weight and one who wants distance. Then the stone that stands in it
      {
        at: 17020,
        lock: [16840, 18100],
        awake: 1,
        waves: [[S('jian', 17580), S('lu', 17820)], [S('ward', 17660)]],
      },
    ],
    mids: [{ k: 'hai', at: 15560, lock: [15280, 16720], x: 16280 }],
    boss: { cue: 'cook', at: END - 330, lock: [END - 760, END + 760], x: END + 300 },
    hints: [
      { x: 420, to: 760, k: [['K'], '顺着金线穿过去'], big: '石头里有一道缝' },
      { x: 958, to: 1130, k: [['L'], '归鞘，石头自己会散'] },
      { x: 1470, to: 1770, k: [['K', 'L'], '留下就收，别等'], big: '他只砍刀痕' },
      { x: 1780, to: 1870, k: [['K'], '斜的缝，一样过得去'] },
      { x: 2040, to: 2200, k: [['L'], '归鞘'] },
      { x: 2380, to: 2530, k: [['K'], '过去'] },
      { x: 2716, to: 2860, k: [['L'], '倒下来，就是桥'] },
      { x: 3790, to: 4600, k: [['W', 'K'], '往上，穿过石磬', ['L'], '砸下去'] },
      { x: 6340, to: 7000, k: [['W', 'K'], '从底下穿上去', ['L'], '上下一起断'] },
      { x: 9120, to: 9900, k: [['红光', ''], '让金池隔在中间，等他冲'], big: '他看不见自己泼的金' },
      {
        x: 10540,
        to: 10820,
        k: [['J', 'J', 'J'], '轻的只留裂纹', ['S', 'J'], '按住，压满自己会劈'],
        big: '里头没有人，尽管试',
      },
      {
        x: 10880,
        to: 11600,
        k: [['J', 'J', 'J'], '裂纹连成片', ['S', 'J'], '按住，压满，一记压碎'],
        big: '刀痕挂不住玉',
      },
      { x: RIBS - 380, to: RIBS - 80, k: [['K', 'K', 'K'], '一根接一根'], big: '七根，别停' },
      { x: RIBS + 1580, to: RIBS + 1820, k: [['L'], '归鞘'] },
      { x: 16840, to: 18000, k: [['K'], '砍不动，就从缝里过', ['L'], '三道缝，它就散了'] },
    ],
    writing: [
      { at: -500, x: 60 },
      { at: RIBS - 760, x: RIBS - 420, pale: 1 },
      { at: 14740, x: 15110, pale: 1 },
      { at: END - 1300, x: END - 990, pale: 1 },
    ],
    slips: [
      [1500, 316],
      [10800, 92],
      [END - 940, 66],
    ],
    bottles: [
      [3640, 0],
      [9090, 0],
      [14150, 0],
      [END - 940, 0],
    ],
  });
}
