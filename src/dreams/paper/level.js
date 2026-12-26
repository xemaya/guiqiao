// Nothing but paper, and someone with your face.
import { hash } from '../../util.js';
import { Level, G, PL, S } from '../../level.js';

export default function level() {
  const END = 6900,
    frames = [],
    props = [];
  for (let i = 0; i < 7; i++)
    props.push({
      n: 'tree_winter',
      x: 200 + i * 1080 + hash(i + 70) * 300,
      p: 0.9,
      w: 800 + hash(i) * 260,
      y: -70,
      flip: i & 1,
      fog: i % 3 ? 0.12 : 0.5,
      base: 0.1,
      tint: [0.07, 0.065, 0.07, 1],
    });
  return new Level({
    mid: END / 2,
    props,
    frames,
    start: [-260, 0],
    x0: -520,
    x1: END,
    end: END,
    top: 1050,
    plats: [G(-1100, END + 900), PL(1180, 1480, 200), PL(1820, 2120, 200)],
    lamps: [
      [1650, 420],
      [4350, 430],
    ],
    groups: [
      {
        at: 1050,
        lock: [860, 2420],
        awake: 1,
        waves: [
          [S('shade', 1700)], // 景: what she does, it does. Stand still
          [S('skull', 1900)], // 髑髅: her blade finds nothing till it lies in a heap
          [S('penumbra', 2280), S('spear', 1900), S('fan', 2060)], // 罔两: whom she kills it draws again
          [S('penumbra', 960, { f: 1 }), S('shade', 1160, { f: 1 }), S('skull', 2200), S('shade', 2320)],
        ],
      },
      {
        at: 2700,
        foes: Array.from({ length: 13 }, (_, i) =>
          S(['shade', 'spear', 'shade', 'fan', 'shade', 'brute'][i % 6], 3300 + i * 104, { f: i % 4 === 3 ? -1 : 1 }),
        ),
      },
    ],
    boss: { cue: 'self', at: 5560, lock: [4980, 6640], x: 6380 },
    hints: [{ x: 2700, to: 3900, k: [['K', 'K', 'K', 'L'], '一个也别吵醒'] }],
    slips: [
      [420, 66],
      [2560, 66],
      [4640, 66],
    ],
    bottles: [
      [2620, 0],
      [4700, 0],
    ],
  });
}
