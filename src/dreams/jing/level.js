// 罔两城 · 水镜长街. The street is water, and she walks on it. What is painted above is the lie, what the water shows is the city.
import { smooth, hash } from '../../util.js';
import { Level, PL, S } from '../../level.js';

export default function level() {
  const END = 16700,
    SPAN = [6110, 7150], // the bridge: above it is painted, below it is real (boards.js)
    WATER = -8,
    // the street: nothing to see but the water itself
    W = (x0, x1) => ({ x0, x1, y: 0, t: 'stone', h: 250, hide: true, bare: true }),
    // slabs that lie on it, thin enough for the water to begin right under them
    SLAB = (x0, x1, t = 'mirror') => ({ x0, x1, y: 0, t, h: 8, bare: true, float: true }),
    // the real boards: nobody sees them up here. How high they are; the first is too far off and too high to be walked onto by accident
    RISE = [66, 90, 106, 106, 88, 58],
    BOARD = (y, i) => {
      const x = SPAN[0] + 178 + i * 154;
      return PL(x - 62, x + 62, y, { h: 16, hide: true, glass: true, seen: 0 });
    },
    HIGH = (x0, x1, y) => ({ x0, x1, y, t: 'wood', h: 30, thin: true, float: true }),
    props = [];
  // the houses on both sides of it
  for (let i = 0; i < 26; i++) {
    const p = 0.4 + hash(i + 3) * 0.42,
      x = -1300 + i * 700 + hash(i + 13) * 260;
    if (x > 9900 && x < 11100) continue; // between the mirrors there is nothing
    if (x > 13900 || Math.abs(x) < 1080 || (x > 4550 && x < 5500) || (x > 5800 && x < 7160)) continue; // nor on the lake
    props.push({
      n: ['jing_gallery', 'jing_house', 'jing_gallery', 'jing_house', 'jing_house'][i % 5],
      x,
      p,
      w: [610, 312, 550, 322, 335][i % 5] * (0.6 + p * 0.7),
      y: -14,
      flip: i & 1,
      fog: 0.83 - p * 0.4,
      base: 0.3,
      sway: 0,
    });
  }
  for (const [n, x, w, o] of [
    ['jing_gate', 55, 702, {}],
    ['jing_house', 11280, 764, {}],
    ['jing_gallery', 12230, 968, { flip: 1 }],
    ['jing_stage', 13430, 840, {}],
  ])
    props.push({ n, x, p: 0.96, w, y: -10, fog: 0.16, base: 0.28, sway: 0, tint: [0.72, 0.78, 0.94, 1], ...o });
  for (const [x, w, flip] of [
    [-636, 175, 0],
    [500, 234, 1],
    [3840, 121, 0],
    [5900, 157, 1],
    [7530, 190, 0],
    [10810, 226, 0],
    [15830, 113, 1],
    [17500, 198, 0],
  ])
    props.push({
      n: 'bank_bud',
      x,
      w,
      flip,
      p: 0.968,
      y: WATER - 3,
      fog: 0.18,
      base: 0.22,
      sway: 0.11,
      tint: [0.65, 0.84, 0.88, 1],
    });
  props.sort((a, b) => a.p - b.p);
  return new Level({
    mid: END / 2,
    props,
    start: [-1150, 0],
    x0: -1350,
    x1: END + 1900,
    end: END,
    top: 980,
    deep: -150,
    water: WATER,
    // 0 the mirrors, 1 the lanterns, 2 the street, 3 the lake
    lookAt: (x) =>
      2 - smooth(6900, 7600, x) - smooth(9900, 10150, x) + 2 * smooth(10950, 11300, x) + smooth(13900, 14500, x),
    span: SPAN,
    plats: [
      W(-1900, SPAN[0]),
      W(SPAN[1], END + 2900),
      SLAB(-260, 520),
      SLAB(SPAN[0] - 190, SPAN[0]),
      SLAB(SPAN[1], SPAN[1] + 190),
      ...RISE.map(BOARD),
      SLAB(12780, 14080, 'wood'),
      // the upper floor of the tea house
      HIGH(11010, 11390, 290),
    ],
    groups: [
      // 替名贵人, alone
      { at: 2160, lock: [2000, 3240], awake: 1, waves: [[S('ti', 2760, { wear: 0 })]] },
      // 影刺, alone, on the stillest and brightest piece of water in the city; and then with one that stands on top of it
      {
        at: 4860,
        lock: [4700, 5860],
        awake: 1,
        waves: [[S('ci', 5440, { first: 1 })], [S('ci', 5600), S('ti', 4880, { wear: 2, f: 1 })]],
      },
      // whoever stands in the light twice
      {
        at: 8560,
        lock: [8400, 9640],
        awake: 1,
        waves: [[S('deng', 9400)], [S('deng', 9460), S('ti', 9040, { wear: 0 }), S('ti', 8480, { wear: 1, f: 1 })]],
      },
      // ten of them with their backs to her, combing their hair over the water
      { at: 11480, foes: Array.from({ length: 10 }, (_, i) => S('ti', 11640 + i * 88, { f: 1, wear: i % 3 })) },
      {
        at: 14760,
        lock: [14600, 15800],
        awake: 1,
        waves: [[S('ci', 15260), S('ci', 14680, { f: 1 }), S('deng', 15600)]],
      },
    ],
    mids: [{ k: 'nong', at: 12960, lock: [12800, 14060], x: 13640 }],
    boss: { cue: 'ying', at: END - 330, lock: [END - 760, END + 760], x: END + 300 },
    hints: [
      { x: 2000, to: 2620, k: [['站住不动', ''], '它也得站住，这时才砍得着'], big: '它只会学你' },
      { x: 4700, to: 5500, k: [['S'], '加左右，再按', ['K'], '斜着穿过红线'], big: '看水里' },
      { x: 8400, to: 9100, k: [['guard'], '把灯火打回去'], big: '先灭灯' },
      { x: 11480, to: 11760, k: [['K', 'K', 'K', 'K'], '从街头穿到街尾', ['L'], '一起断'] },
    ],
    writing: [
      { at: -760, x: -420 },
      { at: 1320, x: 1660 },
      { at: 7760, x: 8100 },
      { at: END - 2630, x: END - 2370 },
    ],
    slips: [
      [1000, 92],
      [8260, 92],
      [END + 960, 92],
    ],
    bottles: [
      [4400, 0],
      [7420, 0],
      [12620, 0],
      [16060, 0],
    ],
  });
}
