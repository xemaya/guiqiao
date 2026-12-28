// 涸辙泽. A river that has been dry for a hundred years, boats that hang over it on foam, and one large painted one with everybody drunk on board.
import { smooth, hash } from '../../util.js';
import { Level, PL, S } from '../../level.js';

export default function level() {
  const END = 16300,
    BOAT = [9480, 12620], // the painted boat: from its gangway to its stern
    GATE = 6240, // the sluice
    B = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'silt', bare: true, flush: true, h: 318, ...o }),
    W = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'dock', bare: true, h: 210, tint: [1, 0.92, 0.8, 1], ...o }),
    // small boats that foam holds up. They sink a little and come back (bed.js)
    F = (x, y, w = 260) => PL(x - w / 2, x + w / 2, y, { boat: true, move: true, h: 26 }),
    props = [];
  // boats in the sky, with their lamps lit
  for (let i = 0; i < 15; i++) {
    const p = 0.28 + hash(i + 2) * 0.34,
      x = -1300 + i * 1180 + hash(i + 12) * 300;
    if ([60, 7300, 9400, END - 880].some((w) => Math.abs(x - w) < 620)) continue; // the edicts hang there
    props.push({
      n: i % 3 === 1 ? 'marsh_barge' : 'marsh_yacht',
      x,
      p,
      w: (i % 3 === 1 ? 504 : 299) * (0.72 + p * 0.55),
      y: 271 + hash(i + 22) * 98,
      flip: i & 1,
      fog: 0.53 - p * 0.35,
      base: 0.2,
      sway: 0.05,
      boat: 1,
    });
  }
  // the houses on the deck
  for (const [n, x, w, y] of [
    ['marsh_wreck', 8080, 705, -11],
    ['marsh_wreck', 8910, 740, -20],
    ['marsh_deck', 10042, 1160, -22],
    ['marsh_hall', 11010, 780, -14],
    ['marsh_deck', 12190, 966, -17],
    ['marsh_wreck', 12820, 555, -84],
  ])
    props.push({
      n,
      x,
      p: n === 'marsh_wreck' ? 0.79 : 0.97,
      w,
      y,
      flip: x === 8080,
      fog: n === 'marsh_wreck' ? 0.33 : x > 11500 ? 0.34 : 0.18,
      base: 0.2,
      sway: 0,
      tint: [0.8, 0.78, 0.77, 1],
    });
  for (const [x, w, flip] of [
    [-1060, 283, 0],
    [1240, 196, 1],
    [3432, 113, 0],
    [5470, 240, 1],
    [6540, 167, 0],
    [8650, 176, 1],
    [13496, 186, 1],
  ])
    props.push({ n: 'bank_sand', x, w, flip, p: 0.988, y: -4, base: 0.2, fog: 0.16, sway: 0.1 });
  props.sort((a, b) => a.p - b.p);
  return new Level({
    mid: END / 2,
    props,
    start: [-1150, 0],
    x0: -1350,
    x1: END + 1900, // room behind the mast: for the rain, and what the water shows
    end: END,
    top: 1050,
    water: -9999, // none
    lookAt: (x) => smooth(9100, 9900, x) + smooth(12500, 13500, x),
    boat: BOAT,
    sluice: { x: GATE, ring: GATE - 230 },
    plats: [
      B(-1900, 2620),
      B(2980, BOAT[0] + 20),
      W(...BOAT, 0, { t: 'barge', flush: true, h: 283 }),
      B(BOAT[1] - 20, END + 2900),
      F(1560, 170),
      F(1900, 330, 300),
      F(2240, 170),
      F(2800, 40, 240),
      // what is left of a ship: its rail, where one can stand
      W(8790, 9120, 196, { h: 40, thin: true, float: true }),
      // the gallery of the boat, where people look down
      W(9560, 9940, 300, { h: 30, thin: true, float: true }),
    ],
    lamps: [[2800, 280]],
    groups: [
      { at: 380, foes: [S('han', 980)] },
      {
        at: 1450,
        foes: [
          S('han', 2020, { f: -1 }),
          S('han', 2190, { f: -1 }),
          S('han', 2360, { f: -1 }),
          S('bow', 2560, { f: -1 }),
        ],
      },
      // 鲛人, alone
      { at: 4060, lock: [3900, 5140], awake: 1, waves: [[S('jiao', 4680)]] },
      // 金使, alone
      { at: 7700, lock: [7540, 8560], awake: 1, waves: [[S('shi', 8180)]] },
      // both kinds of what comes flying, the slow and the quick
      {
        at: 8700,
        lock: [8600, 9420],
        awake: 1,
        waves: [[S('jiao', 9220), S('han', 9060), S('han', 8650, { f: 1 }), S('nu', 8960, { y: 196 })]],
      },
      // ten of them round one long table, asleep
      { at: 9700, foes: Array.from({ length: 10 }, (_, i) => S('zui', 10040 + i * 96, { f: i % 3 ? 1 : -1 })) },
      // one who has to be gone through, and one who has to be waited for
      { at: 14060, lock: [13900, 15060], awake: 1, waves: [[S('shi', 14660), S('jiao', 14860)]] },
    ],
    mids: [{ k: 'hou', at: 11300, lock: [11180, 12520], x: 12120 }],
    boss: { cue: 'fu', at: END - 330, lock: [END - 760, END + 760], x: END + 300 },
    hints: [
      { x: 520, to: 1200, k: [['J'], '先打散', ['K', 'L'], '趁它散着，穿过去，归鞘'], big: '架子里头是空的' },
      { x: 3900, to: 4700, k: [['guard'], '等到身前，打回去'], big: '泡会追人' },
      { x: 7540, to: 8300, k: [['K', 'K'], '迎着两道浪', ['L'], '归鞘'], big: '穿过去，再穿回来' },
      { x: 9720, to: 10100, k: [['K', 'K', 'K', 'K'], '从桌头穿到桌尾', ['L'], '一起断'] },
    ],
    writing: [
      { at: -500, x: 60 },
      { at: 6920, x: 7260 },
      { at: 8980, x: 9300 },
      { at: END - 1230, x: END - 1100 },
    ],
    slips: [
      [1900, 420],
      [7180, 92],
      [13660, 92],
    ],
    bottles: [
      [3260, 0],
      [7360, 0],
      [11080, 0],
      [15240, 0],
    ],
  });
}
