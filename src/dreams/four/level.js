// One road through spring, summer, autumn and winter, to a stage.
import { smooth, hash, clamp } from '../../util.js';
import { Level, G, PL, S } from '../../level.js';

const SEG = 5200; // one season

export default function level() {
  const props = [],
    frames = [],
    T = ['tree_spring', 'tree_summer', 'tree_autumn', 'tree_winter'],
    F = ['fore_spring', 'fore_summer', 'fore_autumn', 'fore_winter'],
    END = SEG * 3 + 4300;
  // trees: a far rank and a near rank, never on a beat
  for (let i = 0; i < 25; i++) {
    const x = -700 + i * 850 + hash(i) * 420,
      k = clamp(Math.floor(x / SEG), 0, 3);
    if (x < END - 700)
      props.push({
        n: T[k],
        x,
        p: 0.62,
        w: 520 + hash(i + 50) * 190,
        y: -92,
        flip: hash(i + 9) > 0.5,
        fog: 0.26,
        base: 0.4,
      });
  }
  for (let i = 0; i < 22; i++) {
    const x = -330 + i * 930 + hash(i + 200) * 430,
      k = clamp(Math.floor(x / SEG), 0, 3);
    if (Math.abs(((x + SEG / 2) % SEG) - SEG / 2) < 420 || x > END - 1100) continue;
    props.push({
      n: T[k],
      x,
      p: 0.9,
      w: 860 + hash(i + 80) * 330,
      y: -70,
      flip: hash(i + 31) > 0.5,
      fog: 0.03,
      base: 0.16,
      tint: [0.8, 0.8, 0.84, 1],
    });
  }
  for (let k = 1; k < 4; k++)
    props.push({ n: 'gate', x: SEG * k, p: 1, w: 640, y: -8, fog: 0, tint: [0.8, 0.8, 0.84, 1], glow: 0.5, sway: 0 });
  props.push(
    { n: 'pavilion', x: 7500, p: 0.97, w: 620, y: -20, fog: 0.05, glow: 0.8, sway: 0 },
    { n: 'pavilion', x: 2350, p: 0.8, w: 480, y: -60, fog: 0.22, glow: 0.4, sway: 0 },
    { n: 'hall', x: 12900, p: 0.84, w: 1500, y: -60, fog: 0.16, glow: 0.8, sway: 0 },
    { n: 'hall', x: 9500, p: 0.7, w: 1200, y: -70, fog: 0.3, glow: 0.8, sway: 0 },
    { n: 'pavilion', x: 17300, p: 0.86, w: 560, y: -50, fog: 0.16, glow: 0.8, sway: 0 },
  );
  props.push({ n: 'stage', x: END, p: 0.985, w: 1780, y: -46, fog: 0, glow: 0.9, sway: 0, tint: [0.92, 0.9, 0.9, 1] });
  props.sort((a, b) => a.p - b.p);
  for (let i = 0; i < 17; i++) {
    const x = 500 + i * 1230 + hash(i + 400) * 300,
      k = clamp(Math.floor(x / SEG), 0, 3);
    if (x > END - 1500) continue;
    const low = k === 1;
    frames.push({ n: F[k], x, p: 1.35, w: 980, low, y: -345, flip: k === 2 ? hash(i) > 0.5 : hash(i) > 0.5 });
  }
  const lv = new Level({
    mid: END / 2,
    props,
    frames,
    start: [-250, 0],
    x0: -420,
    x1: END + 860,
    end: END,
    top: 1050,
    lookAt: (x) => {
      let s = 0;
      for (let k = 1; k < 4; k++) s += smooth(SEG * k - 560, SEG * k + 560, x);
      return s;
    },
    plats: [
      G(-900, 5480),
      PL(3060, 3400, 190),
      PL(3560, 3860, 330),
      PL(4380, 4640, 210),
      // summer: broken causeway over the lotus lake
      PL(5640, 5820, 40, { t: 'wood' }),
      PL(6180, 6360, 110),
      G(6760, 8250, 0, { t: 'wood' }),
      PL(8330, 8560, 130),
      PL(8640, 8880, 280),
      PL(8960, 9180, 140),
      G(9040, 10800, 0, { t: 'wood' }),
      PL(9500, 9740, 210),
      PL(10000, 10240, 210),
      // autumn: terraces
      G(10800, 12050),
      G(12200, 13700, 0),
      PL(12420, 12760, 200),
      PL(13060, 13420, 200),
      PL(13800, 13990, 90),
      PL(14080, 14280, 230),
      PL(14380, 14580, 370),
      PL(14700, 14920, 220),
      G(14640, END + 900),
      PL(15060, 15320, 230),
    ],
    lamps: [
      [5560, 250],
      [6000, 210],
      [6520, 260],
      [8440, 420],
      [8820, 470],
      [9640, 470],
      [9870, 520],
      [13890, 420],
      [14180, 480],
      [13260, 470],
      [12600, 470],
      [3300, 480],
    ],
    groups: [
      { at: 900, foes: [S('spear', 1250, { f: 1 })] },
      { at: 1500, foes: [S('spear', 2060, { f: 1 }), S('spear', 2230, { f: 1 })] },
      { at: 2500, foes: [S('spear', 3110, { f: 1 }), S('spear', 3400, { f: -1 }), S('spear', 3230, { f: 1, y: 190 })] },
      {
        at: 3900,
        lock: [3760, 5080],
        awake: 1,
        waves: [
          [S('spear', 4420), S('spear', 4760), S('spear', 4900)],
          [S('spear', 3850, { f: 1 }), S('spear', 4860), S('fan', 4700)],
        ],
      },
      { at: 6500, foes: [S('fan', 7280, { f: 1 }), S('spear', 7500, { f: 1 }), S('spear', 7690, { f: -1, pat: 60 })] },
      { at: 7900, foes: [S('bow', 8760, { y: 280, arrows: 1 }), S('spear', 8100, { f: -1 })] },
      {
        at: 9330,
        lock: [9080, 10420],
        awake: 1,
        waves: [
          [S('fan', 9900), S('spear', 10100), S('bow', 10120, { y: 210 })],
          [S('fan', 9200, { f: 1 }), S('fan', 10200), S('spear', 10300), S('bow', 9620, { y: 210, f: 1 })],
        ],
      },
      {
        at: 10750,
        foes: [
          S('spear', 11280, { f: 1 }),
          S('spear', 11400, { f: 1 }),
          S('fan', 11520, { f: 1 }),
          S('spear', 11640, { f: 1 }),
          S('spear', 11760, { f: 1 }),
        ],
      },
      {
        at: 12420,
        lock: [12230, 13640],
        awake: 1,
        waves: [[S('brute', 13250)], [S('spear', 12330, { f: 1 }), S('spear', 13500), S('bow', 13240, { y: 200 })]],
      },
      { at: 13700, foes: [S('bow', 14480, { y: 370 })] },
      {
        at: 14950,
        lock: [14700, 16000],
        awake: 1,
        waves: [
          [S('brute', 15700), S('fan', 15500)],
          [S('spear', 14800, { f: 1 }), S('spear', 15850), S('fan', 15760), S('bow', 15190, { y: 230 })],
        ],
      },
      {
        at: 16200,
        foes: [
          S('spear', 16900, { f: 1 }),
          S('fan', 17010, { f: 1 }),
          S('spear', 17130, { f: -1 }),
          S('brute', 17290, { f: 1 }),
          S('spear', 17450, { f: 1 }),
          S('fan', 17560, { f: -1 }),
          S('spear', 17680, { f: 1 }),
        ],
      },
    ],
    boss: { cue: 'boss', at: END - 330, lock: [END - 760, END + 760], x: END + 260 },
    hints: [
      { x: 700, to: 1600, k: [['灯黄', ''], '他还在梦里', ['灯红', ''], '他看见你了'] },
      { x: 1600, to: 2300, k: [['K', 'L'], '一个都不惊醒，叫无声'], big: '从背后穿过去' },
      { x: 2650, to: 3500, k: [['K', 'K', 'L'], '两道刀痕加上自己，圈成界'] },
      { x: 3900, to: 5000, k: [['白光', ''], ['J'], '格', ['红光', ''], ['K'], '穿'] },
      { x: 5380, to: 6600, k: [['K'], '穿过天灯，蝶会回来'] },
      { x: 9200, to: 10000, k: [['W', 'J'], '挑起', ['J'], '空中连斩不落地', ['S', 'J'], '落斩'] },
      { x: 12250, to: 13200, k: [['K', 'K', 'L'], '重甲只怕刀痕'], big: '他的锤都带红光' },
    ],
    writing: [
      { at: 560, x: 960 },
      { at: 5780, x: 6120, pale: 1 },
      { at: 11150, x: 11560 },
      { at: 15960, x: 16420, pale: 1 },
    ],
    slips: [
      [3710, 372],
      [8760, 322],
      [14810, 262],
    ],
    bottles: [
      [2430, 0],
      [7060, 0],
      [10900, 0],
      [14100, 230],
    ],
  });
  for (const g of lv.groups) for (const w of g.waves || [g.foes]) for (const f of w) f.y = f.y || 0;
  return lv;
}
