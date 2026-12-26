// 七窍京 · 凝雪皇城. Outside the gate, the road of honour, a street of shops; the chancellor's house and the wall behind it; the masters of works; the steps of the hall, and two swords before a bronze door.
// Behind the door is another world, lower down, and it stands in water (door.js puts her there). At the end of that the land stops.
import { hash, smooth } from '../../util.js';
import { Level, PL, S, WATER } from '../../level.js';

export default function level() {
  const DOOR = 13900,
    IN = 14900, // where one comes out behind it
    END = 17100,
    WET = -8, // how high the water lies down there
    COLD = [0.86, 0.78, 0.9, 1],
    G = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'stone', float: true, h: 62, ...o }),
    W = (x0, x1) => ({ x0, x1, y: 0, t: 'stone', h: 250, hide: true, bare: true }),
    props = [];
  // the streets behind this one
  for (let i = 0; i < 30; i++) {
    const p = 0.42 + hash(i + 3) * 0.42,
      x = -1200 + i * 520 + hash(i + 13) * 220;
    props.push({
      n: ['hall', 'pavilion', 'hall', 'arch', 'hall', 'tree_winter'][i % 6],
      x,
      p,
      w: [640, 330, 560, 320, 700, 420][i % 6] * (0.6 + p * 0.7),
      y: -24,
      flip: i & 1,
      fog: 0.52 - p * 0.44,
      base: 0.3,
      sway: 0,
      tint: COLD,
    });
  }
  // and what stands at the road itself. Nothing in this town sways
  for (const [n, x, w, o] of [
    ['gate', 40, 900, {}],
    ['hall', 860, 980, {}], // porridge
    ['hall', 3260, 900, { flip: 1 }], // the pawnbroker
    ['pavilion', 3900, 420, { p: 0.93 }],
    ['gate', 5620, 760, {}], // the chancellor's
    ['hall', 6060, 1000, {}],
    ['tree_winter', 8480, 760, {}],
    ['hall', 9240, 1200, { p: 0.93 }],
    ['stage', 10700, 1240, { p: 0.94 }],
    ['pavilion', 11760, 460, {}],
    ['stage', 12520, 1500, { p: 0.95 }],
  ])
    props.push({ n, x, p: 0.965, w, y: -12, fog: 0.05, base: 0.12, sway: 0, tint: COLD, ...o });
  props.sort((a, b) => a.p - b.p);
  const lv = new Level({
    mid: 8200,
    props,
    start: [-700, 0],
    x0: -900,
    x1: END + 1100,
    end: END,
    top: 1050,
    deep: -240,
    door: DOOR,
    inner: IN,
    inside: false, // which side of the door she is on (door.js)
    // 2 the city, 1 under it, 0 where the land ends
    lookAt: (x) => (lv.inside ? 1 - smooth(END - 120, END + 420, x) : 2),
    plats: [
      G(-1500, 2700),
      G(2890, 7760),
      G(7930, IN - 100, 0, { city: true }),
      // the roofs of the chancellor's gatehouse
      PL(5840, 6150, 224, { t: 'stone', h: 30 }),
      W(IN - 100, END + 2300),
    ],
    // tiles that were coming off this roof when it stopped: [x, y, how many]
    tiles: [
      [320, 330, 7],
      [1180, 300, 9],
      [3420, 320, 9],
      [5700, 420, 7],
      [9500, 380, 12],
      [12900, 420, 14],
    ],
    gourd: [8290, 150],
    stele: 4060,
    lamps: [[2790, 210]],
    groups: [
      // the guard of honour, thirteen of them; for most of them that second will never be over
      {
        at: 1500,
        foes: Array.from({ length: 13 }, (_, i) =>
          S(i % 3 === 2 ? 'she' : 'ji', 1560 + i * 88, { f: i & 1 ? 1 : -1, deaf: i % 5 !== 4 }),
        ),
      },
      // 玉卫, alone. He salutes first
      { at: 4560, lock: [4400, 5560], awake: 1, waves: [[S('wei', 5200)]] },
      { at: 6000, foes: [S('she', 6060, { y: 224 }), S('ji', 6340), S('ji', 6480, { f: 1 })] },
      // two of them: one fights, the other waits his turn
      { at: 6660, lock: [6500, 7700], awake: 1, waves: [[S('wei', 7240), S('wei', 7480)]] },
      // 天工, alone; and then with somebody who does not run either
      { at: 9060, lock: [8900, 10060], awake: 1, waves: [[S('gong', 9720)]] },
      { at: 10420, lock: [10260, 11420], awake: 1, waves: [[S('gong', 11120), S('wei', 10900)]] },
    ],
    mids: [{ k: 'shuang', at: 12200, lock: [12040, 13440], x: 12960, cue: 'shuang' }],
    boss: { cue: 'dun', at: IN + 620, lock: [IN + 440, IN + 2040] },
    hints: [
      { x: 4400, to: 4560, k: [['J'], '白的一刀一刀接完'], big: '他等你接完' },
      { x: 8900, to: 9060, k: [['S'], '或', ['W'], '加左右，再按', ['K']], big: '把线截断' },
    ],
    writing: [
      { at: -520, x: -180, pale: 1 },
      { at: 700, x: 900, pale: 1, top: 330, size: 46 },
      { at: 3080, x: 3270, pale: 1, top: 330, size: 46 },
      { at: 3760, x: 4060, pale: 1, top: 400, size: 58 },
      { at: 5600, x: 5760, pale: 1, top: 340, size: 46 },
      { at: 11480, x: 11780, pale: 1 },
    ],
    slips: [
      [380, 92],
      [8270, 104],
      [11620, 92],
    ],
    bottles: [
      [2620, 0],
      [5700, 0],
      [8080, 0],
      [11560, 0],
      [IN + 240, 0],
    ],
  });
  Object.defineProperty(lv, 'water', { enumerable: true, get: () => (lv.inside ? WET : WATER) });
  return lv;
}
