// One road through spring, summer, autumn and winter, to a stage.
import { smooth, hash, clamp } from '../../util.js';
import { Level, G, PL, S } from '../../level.js';

const SEG = 5200; // one season

export default function level() {
  const props = [],
    frames = [],
    T = ['tree_spring', 'tree_summer', 'tree_autumn', 'tree_winter'],
    F = ['fore_spring', 'fore_summer', 'fore_autumn', 'fore_winter'],
    END = SEG * 3 + 5500; // from the bridge to the stage is as long as what the lamp has to say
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
      PL(3560, 3700, 330),
      // summer: over the lotus lake, and then a long causeway
      PL(5640, 5820, 40, { t: 'wood' }),
      G(6160, 8250, 0, { t: 'wood' }),
      PL(8330, 8560, 130),
      PL(8640, 8880, 280),
      PL(8930, 9060, 140),
      G(9040, 10800, 0, { t: 'wood' }),
      // autumn: a lane under the maples, terraces, and a court
      G(10800, 12050),
      G(12200, 13400),
      PL(13480, 13670, 90),
      PL(13750, 13950, 230),
      PL(13990, 14170, 370),
      // winter. The middle one of these three is the bridge: it may be missing for a while (level.bridge)
      G(14220, 16500),
      G(16500, 17200),
      G(17200, END + 900),
    ],
    bridge: [16500, 17200],
    // none of them hangs where there is a fight
    lamps: [
      [5560, 250],
      [6000, 210],
      [8440, 420],
      [8820, 470],
      [12130, 330],
      [13580, 420],
      [13850, 480],
      [3300, 480],
    ],
    groups: [
      // ---- spring. The audience, asleep on their feet in one row
      {
        at: 900,
        foes: [
          S('spear', 1330, { f: 1 }),
          S('fan', 1450, { f: 1 }),
          S('spear', 1570, { f: 1 }),
          S('fan', 1690, { f: 1 }),
        ],
      },
      { at: 2500, foes: [S('spear', 3110, { f: 1 }), S('fan', 3400, { f: -1 }), S('bow', 3230, { f: 1, y: 190 })] },
      // 蝉侍: first she alone, then with two spears
      {
        at: 3930,
        lock: [3760, 5080],
        awake: 1,
        waves: [[S('chan', 4560)], [S('chan', 4760), S('spear', 3850, { f: 1 }), S('spear', 4980)]],
      },
      // ---- summer. 武生: first he alone
      { at: 6420, lock: [6180, 7390], awake: 1, waves: [[S('wu', 7080)]] },
      // then with archers over his head, across broken ground
      {
        at: 7800,
        foes: [S('wu', 8080, { f: -1 }), S('bow', 8450, { y: 130, arrows: 1 }), S('bow', 8760, { y: 280, arrows: 1 })],
      },
      // ---- autumn. From 10800 to 11900 nobody: an old man sits there. Then nine of the company, asleep: hers
      {
        at: 12000,
        foes: Array.from({ length: 9 }, (_, i) => S(['fan', 'spear', 'bow'][i % 3], 12330 + i * 112, { f: 1 })),
      },
      { at: 13500, foes: [S('bow', 14100, { y: 370, f: -1 })] },
      // one of these wants the blade first, the other wants her behind him
      { at: 14520, lock: [14270, 15570], awake: 1, waves: [[S('wu', 15300), S('chan', 14960)]] },
      // ---- winter. From 15600 to the stage nobody
    ],
    mids: [{ k: 'lei', at: 9360, lock: [9080, 10420], x: 10080, cue: 'calm' }],
    boss: { cue: 'boss', at: END - 330, lock: [END - 760, END + 760], x: END + 260 },
    hints: [
      { x: 700, to: 2000, k: [['K'], '从背后穿过去', ['L'], '归鞘'], big: '灯黄的还在梦里' },
      { x: 2350, to: 3500, k: [['K', 'K', 'L'], '两道刀痕加上自己，圈成界'] },
      { x: 3930, to: 5000, k: [['J'], '砍破她的壳', ['K', 'L'], '再穿，再收'], big: '收刀只断得了壳' },
      { x: 5380, to: 6100, k: [['K'], '穿过天灯，退回这一格气'] },
      { x: 6420, to: 7300, k: [['红光', ''], ['K'], '迎着他冲过来穿过去'], big: '正面有旗，背后没有' },
      { x: 8100, to: 8900, k: [['guard'], '把箭斩回去'] },
      { x: 12050, to: 13300, k: [['K', 'K', 'K'], '一趟穿完', ['L'], '一鞘全断'] },
      { x: 13400, to: 14200, k: [['W', 'J'], '挑起', ['J'], '空中连斩不落地', ['S', 'J'], '落斩'] },
    ],
    writing: [
      { at: 560, x: 960 },
      { at: 5520, x: 5860, pale: 1 },
      { at: 11150, x: 11560 },
      { at: 15960, x: 16420, pale: 1 },
    ],
    slips: [
      [3630, 372],
      [8760, 322],
      [14080, 412],
    ],
    bottles: [
      [2430, 0],
      [7660, 0],
      [10900, 0],
      [13850, 230],
    ],
  });
  for (const g of lv.groups) for (const w of g.waves || [g.foes]) for (const f of w) f.y = f.y || 0;
  return lv;
}
