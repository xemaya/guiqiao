// A road of islands over the clouds, then the back of something enormous.
import { Level, PL, S } from '../../level.js';

export default function level() {
  const I = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'stone', float: true, root: true, h: 86, ...o }),
    K = 5850,
    END = 11200,
    props = [];
  for (let i = 0; i < 6; i++)
    props.push({
      n: 'tree_spring',
      x: [-420, 1180, 2700, 4480, 6500, 9000][i],
      p: 0.95,
      w: [620, 420, 640, 620, 700, 640][i],
      y: [-30, 40, 60, 150, -40, -40][i],
      flip: i & 1,
      fog: 0.1,
      base: 0.15,
      tint: [0.62, 0.72, 0.95, 1],
    });
  props.push(
    { n: 'pavilion', x: 3000, p: 0.96, w: 420, y: 60, fog: 0.1, glow: 0.8, sway: 0, tint: [0.8, 0.85, 1, 1] },
    { n: 'pavilion', x: 7600, p: 0.93, w: 560, y: -30, fog: 0.12, glow: 0.8, sway: 0, tint: [0.8, 0.85, 1, 1] },
    { n: 'gate', x: 9420, p: 0.985, w: 620, y: -10, fog: 0.04, glow: 0.6, sway: 0, tint: [0.8, 0.85, 1, 1] },
  );
  props.sort((a, b) => a.p - b.p);
  return new Level({
    water: -99999,
    mid: END / 2,
    props,
    start: [-300, 0],
    x0: -760,
    x1: END,
    end: END,
    top: 1200,
    deep: -560,
    lookAt: () => 0,
    beasts: [
      { n: 'kun', p: 0.16, off: 120, w: 1500, y: -90, a: (x) => 1 - (x - 4600) / 900 },
      { n: 'peng', p: 0.18, off: 160, w: 1500, y: 20, a: (x, s) => (s - 0.35) * 2 },
    ],
    plats: [
      I(-900, 640),
      I(960, 1400, 60),
      I(1740, 2080, 170),
      I(2440, 3380, 80),
      PL(2620, 2900, 270),
      I(4240, 5000, 170),
      PL(4480, 4760, 360),
      I(5290, 5560, 330, { h: 60 }),
      { x0: K, x1: END + 900, y: 0, t: 'kun', h: 128, tint: [0.62, 0.7, 0.82, 1] },
      PL(6950, 7260, 200),
      PL(7560, 7870, 200),
    ],
    lamps: [
      [800, 230],
      [1570, 300],
      [2260, 330],
      [3560, 270],
      [3800, 360],
      [4040, 300],
      [5140, 420],
      [5700, 300],
      [7410, 380],
      [8420, 330],
    ],
    groups: [
      // 学鸠, alone: do not fly at it, let it come down
      { at: 700, foes: [S('dove', 1230, { f: 1, y: 60 })] },
      // 御风, alone, on a small island with an edge to it
      { at: 1500, foes: [S('gale', 1960, { f: -1, y: 170 })] },
      // 蜩, alone: the shell first
      { at: 2300, foes: [S('cicada', 2960, { f: -1, y: 80 })] },
      // the wind below, the archer above
      {
        at: 4000,
        foes: [
          S('gale', 4560, { f: -1, y: 170 }),
          S('bow', 4620, { f: -1, y: 360 }),
          S('dove', 4860, { f: -1, y: 170 }),
        ],
      },
      {
        at: 6850,
        lock: [6640, 8160],
        awake: 1,
        waves: [
          [S('cicada', 7700), S('cicada', 6760, { f: 1 })],
          [S('gale', 7900), S('dove', 7500), S('dove', 6900, { f: 1 })],
          [S('gale', 6780, { f: 1 }), S('cicada', 7900), S('bow', 7720, { y: 200 }), S('dove', 7500)],
        ],
      },
      // asleep on its back, all of them
      {
        at: 8300,
        foes: ['spear', 'cicada', 'spear', 'gale', 'cicada', 'spear', 'cicada'].map((k, i) =>
          S(k, 8700 + i * 98, { f: 1 }),
        ),
      },
    ],
    boss: { cue: 'dragon', at: 9950, lock: [9500, 11100], x: 11400 },
    hints: [
      { x: -400, to: 700, k: [['K'], '穿过天灯，路就接上了'] },
      { x: 860, to: 1420, k: [['J'], '等它下来，格'], big: '你去，它就飞' },
      { x: 1500, to: 2200, k: [['K'], '穿过去，风带他下去'], big: '他不落地' },
      { x: 2440, to: 3370, k: [['J'], '先砍破', ['K', 'L'], '再断'], big: '一上来就收刀，断不了它' },
      { x: 3380, to: 4200, k: [['K'], '一盏接一盏'], big: '别落地' },
    ],
    writing: [
      { at: 40, x: 420, pale: 1 },
      { at: 3260, x: 3760, pale: 1 },
      { at: 5980, x: 6340, pale: 1 },
      { at: 9000, x: 9330, pale: 1 },
    ],
    slips: [
      [2760, 312],
      [8560, 66],
      [9380, 66],
    ],
    bottles: [
      [2990, 80],
      [5430, 330],
      [8220, 0],
    ],
  });
}
