// The dreams as data: ground, scenery, who stands where.
import { smooth, hash, lerp, clamp } from './util.js';
import { WATER } from './scenery.js';
export const SEG = 5200;
export class Level {
  constructor(o) { Object.assign(this, { plats: [], props: [], frames: [], groups: [], lamps: [], hints: [], cuts: [], top: 900, deep: -260, mid: 0, start: [0, 0], ...o }); }
  // highest top surface at x that is not above y
  floorAt(x, y, drop = 0, full = false) { let best = null; for (const g of this.plats) { if (x < g.x0 || x > g.x1 || g.off || g.y > y || (drop > 0 && g.thin)) continue; if (!best || g.y > best.y) best = g; } return full ? best : best ? best.y : null; }
}
const G = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'stone', ...o }), PL = (x0, x1, y, o = {}) => ({ x0, x1, y, h: 34, thin: true, float: true, t: 'wood', ...o });
const S = (k, x, o = {}) => ({ k, x, ...o });
// ---- second dream: a road of islands over the clouds, then the back of something enormous
export function cloudSea() {
  const I = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'stone', float: true, h: 86, ...o }), K = 5850, END = 11200, props = [];
  for (let i = 0; i < 6; i++) props.push({ n: 'tree_spring', x: [-420, 1180, 2700, 4480, 6500, 9000][i], p: 0.95, w: [620, 420, 640, 620, 700, 640][i], y: [-30, 40, 60, 150, -40, -40][i], flip: i & 1, fog: 0.1, base: 0.15, tint: [0.62, 0.72, 0.95, 1] });
  props.push({ n: 'pavilion', x: 3000, p: 0.96, w: 420, y: 60, fog: 0.1, glow: 0.8, sway: 0, tint: [0.8, 0.85, 1, 1] }, { n: 'pavilion', x: 7600, p: 0.93, w: 560, y: -30, fog: 0.12, glow: 0.8, sway: 0, tint: [0.8, 0.85, 1, 1] }, { n: 'gate', x: 9420, p: 0.985, w: 620, y: -10, fog: 0.04, glow: 0.6, sway: 0, tint: [0.8, 0.85, 1, 1] }); props.sort((a, b) => a.p - b.p);
  return new Level({
    id: 'kun', name: '鲲鹏', sub: '其翼若垂天之云', look: 'kun', water: -99999, mid: END / 2, props, start: [-300, 0], x0: -760, x1: END, end: END, top: 1200, deep: -560, lookAt: () => 0,
    beasts: [{ n: 'kun', p: 0.16, off: 120, w: 1500, y: -90, a: (x) => 1 - (x - 4600) / 900 }, { n: 'peng', p: 0.18, off: 160, w: 1500, y: 20, a: (x, s) => (s - 0.35) * 2 }],
    plats: [I(-900, 640), I(960, 1400, 60), I(1740, 2080, 170), I(2440, 3380, 80), PL(2620, 2900, 270), I(4240, 5000, 170), PL(4480, 4760, 360), I(5290, 5560, 330, { h: 60 }), { x0: K, x1: END + 900, y: 0, t: 'kun', h: 128, tint: [0.62, 0.7, 0.82, 1] }, PL(6950, 7260, 200), PL(7560, 7870, 200)],
    lamps: [[800, 230], [1570, 300], [2260, 330], [3560, 270], [3800, 360], [4040, 300], [5140, 420], [5700, 300], [7410, 380], [8420, 330]],
    groups: [
      { at: 700, foes: [S('spear', 1120, { f: 1, y: 60 }), S('spear', 1290, { f: 1, y: 60 })] },
      { at: 2300, foes: [S('spear', 2700, { f: 1, y: 80 }), S('fan', 2850, { f: 1, y: 80 }), S('spear', 3010, { f: 1, y: 80 }), S('bow', 2760, { f: 1, y: 270 }), S('spear', 3200, { f: -1, y: 80 })] },
      { at: 4000, foes: [S('brute', 4760, { f: -1, y: 170 }), S('bow', 4620, { f: -1, y: 360 }), S('spear', 4500, { f: -1, y: 170 })] },
      { at: 6850, lock: [6640, 8160], awake: 1, waves: [[S('fan', 7700), S('fan', 7850), S('bow', 7720, { y: 200 })], [S('brute', 7900), S('spear', 6760, { f: 1 }), S('spear', 6900, { f: 1 })], [S('spear', 6780, { f: 1 }), S('spear', 8000), S('fan', 7900), S('fan', 6900, { f: 1 }), S('bow', 7100, { y: 200, f: 1 })]] },
      { at: 8300, foes: [S('spear', 8760, { f: 1 }), S('spear', 8860, { f: 1 }), S('brute', 8990, { f: 1 }), S('spear', 9110, { f: 1 }), S('spear', 9210, { f: 1 })] },
    ],
    boss: { kind: 'dragon', cue: 'dragon', at: 9950, lock: [9500, 11100], x: 11400 },
    hints: [{ x: -400, to: 700, k: [['K'], '穿过天灯，路就接上了'] }, { x: 3380, to: 4200, k: [['K'], '一盏接一盏'], big: '别落地' }],
  });
}
// ---- third dream: nothing but paper, and someone with your face
export function paperWorld() {
  const END = 6900, frames = [], props = []; for (let i = 0; i < 7; i++) props.push({ n: 'tree_winter', x: 200 + i * 1080 + hash(i + 70) * 300, p: 0.9, w: 800 + hash(i) * 260, y: -70, flip: i & 1, fog: i % 3 ? 0.12 : 0.5, base: 0.1, tint: [0.07, 0.065, 0.07, 1] });
  return new Level({
    id: 'paper', name: '庄周', sub: '', look: 'paper', mid: END / 2, props, frames, start: [-260, 0], x0: -520, x1: END, end: END, top: 1050,
    plats: [G(-1100, END + 900), PL(1180, 1480, 200), PL(1820, 2120, 200)], lamps: [[1650, 420], [4350, 430]],
    groups: [
      { at: 1050, lock: [860, 2420], awake: 1, waves: [[S('spear', 1900), S('spear', 2050), S('fan', 2200), S('bow', 2000, { y: 200 })], [S('brute', 2250), S('brute', 960, { f: 1 }), S('bow', 1300, { y: 200, f: 1 })], [S('spear', 940, { f: 1 }), S('spear', 1040, { f: 1 }), S('fan', 1140, { f: 1 }), S('spear', 2300), S('spear', 2200), S('fan', 2100)]] },
      { at: 2700, foes: Array.from({ length: 13 }, (_, i) => S(['spear', 'spear', 'fan', 'spear', 'brute'][i % 5], 3300 + i * 104, { f: i % 4 === 3 ? -1 : 1 })) },
    ],
    boss: { kind: 'self', cue: 'self', at: 5560, lock: [4980, 6640], x: 6380 },
    hints: [{ x: 2700, to: 3900, k: [['K', 'K', 'K', 'L'], '一个也别吵醒'] }],
  });
}
// ---- before the first dream: one spring road, six lessons (learn.js)
export function learnRoad() {
  const props = [], frames = [], END = 8640; for (let i = 0; i < 14; i++) props.push({ n: 'tree_spring', x: -700 + i * 780 + hash(i + 11) * 380, p: 0.62, w: 520 + hash(i + 50) * 190, y: -92, flip: hash(i + 9) > 0.5, fog: 0.26, base: 0.4 }); for (let i = 0; i < 11; i++) props.push({ n: 'tree_spring', x: -200 + i * 900 + hash(i + 230) * 380, p: 0.9, w: 860 + hash(i + 80) * 330, y: -70, flip: hash(i + 31) > 0.5, fog: 0.03, base: 0.16, tint: [0.8, 0.8, 0.84, 1] });
  props.push({ n: 'pavilion', x: 2900, p: 0.8, w: 480, y: -60, fog: 0.22, glow: 0.4, sway: 0 }, { n: 'pavilion', x: 6400, p: 0.86, w: 540, y: -50, fog: 0.16, glow: 0.6, sway: 0 }, { n: 'gate', x: END - 120, p: 1, w: 640, y: -8, fog: 0, tint: [0.8, 0.8, 0.84, 1], glow: 0.5, sway: 0 }); props.sort((a, b) => a.p - b.p); for (let i = 0; i < 7; i++) frames.push({ n: 'fore_spring', x: 700 + i * 1280 + hash(i + 400) * 300, p: 1.35, w: 980, low: false, y: -345, flip: hash(i) > 0.5 });
  return new Level({ id: 'learn', name: '学步', sub: '', look: 'four', mid: END / 2, props, frames, start: [0, 0], x0: -460, x1: END + 700, end: END, plats: [G(-900, 560), G(1190, END + 1200)], lookAt: () => 0 });
}
export const sleeperRoom = () => new Level({ id: 'room', name: '', sub: '', look: 'room', water: -99999, mid: 0, start: [0, 0], x0: -900, x1: 900, end: 0, plats: [{ x0: -2000, x1: 2000, y: 0, hide: true }] });
export function fourSeasons() {
  const props = [], frames = [], T = ['tree_spring', 'tree_summer', 'tree_autumn', 'tree_winter'], F = ['fore_spring', 'fore_summer', 'fore_autumn', 'fore_winter'], END = SEG * 3 + 4300;
  // trees: a far rank and a near rank, never on a beat
  for (let i = 0; i < 25; i++) { const x = -700 + i * 850 + hash(i) * 420, k = clamp(Math.floor(x / SEG), 0, 3); if (x < END - 700) props.push({ n: T[k], x, p: 0.62, w: 520 + hash(i + 50) * 190, y: -92, flip: hash(i + 9) > 0.5, fog: 0.26, base: 0.4 }); }
  for (let i = 0; i < 22; i++) { const x = -330 + i * 930 + hash(i + 200) * 430, k = clamp(Math.floor(x / SEG), 0, 3); if (Math.abs(((x + SEG / 2) % SEG) - SEG / 2) < 420 || x > END - 1100) continue; props.push({ n: T[k], x, p: 0.9, w: 860 + hash(i + 80) * 330, y: -70, flip: hash(i + 31) > 0.5, fog: 0.03, base: 0.16, tint: [0.8, 0.8, 0.84, 1] }); }
  for (let k = 1; k < 4; k++) props.push({ n: 'gate', x: SEG * k, p: 1, w: 640, y: -8, fog: 0, tint: [0.8, 0.8, 0.84, 1], glow: 0.5, sway: 0 });
  props.push({ n: 'pavilion', x: 7500, p: 0.97, w: 620, y: -20, fog: 0.05, glow: 0.8, sway: 0 }, { n: 'pavilion', x: 2350, p: 0.8, w: 480, y: -60, fog: 0.22, glow: 0.4, sway: 0 }, { n: 'hall', x: 12900, p: 0.84, w: 1500, y: -60, fog: 0.16, glow: 0.8, sway: 0 }, { n: 'hall', x: 9500, p: 0.7, w: 1200, y: -70, fog: 0.3, glow: 0.8, sway: 0 }, { n: 'pavilion', x: 17300, p: 0.86, w: 560, y: -50, fog: 0.16, glow: 0.8, sway: 0 });
  props.push({ n: 'stage', x: END, p: 0.985, w: 1780, y: -46, fog: 0, glow: 0.9, sway: 0, tint: [0.92, 0.9, 0.9, 1] });
  props.sort((a, b) => a.p - b.p);
  for (let i = 0; i < 17; i++) { const x = 500 + i * 1230 + hash(i + 400) * 300, k = clamp(Math.floor(x / SEG), 0, 3); if (x > END - 1500) continue; const low = k === 1; frames.push({ n: F[k], x, p: 1.35, w: 980, low, y: -345, flip: k === 2 ? hash(i) > 0.5 : hash(i) > 0.5 }); }
  const lv = new Level({
    id: 'four', name: '蟪蛄', sub: '不知春秋', look: 'four', mid: END / 2, props, frames, start: [-250, 0], x0: -420, x1: END + 860, end: END, top: 1050,
    lookAt: (x) => { let s = 0; for (let k = 1; k < 4; k++) s += smooth(SEG * k - 560, SEG * k + 560, x); return s; },
    plats: [G(-900, 5480), PL(3060, 3400, 190), PL(3560, 3860, 330), PL(4380, 4640, 210),
      // summer: broken causeway over the lotus lake
      PL(5640, 5820, 40, { t: 'wood' }), PL(6180, 6360, 110), G(6760, 8250, 0, { t: 'wood' }), PL(8330, 8560, 130), PL(8640, 8880, 280), PL(8960, 9180, 140), G(9040, 10800, 0, { t: 'wood' }), PL(9500, 9740, 210), PL(10000, 10240, 210),
      // autumn: terraces
      G(10800, 12050), G(12200, 13700, 0), PL(12420, 12760, 200), PL(13060, 13420, 200), PL(13800, 13990, 90), PL(14080, 14280, 230), PL(14380, 14580, 370), PL(14700, 14920, 220), G(14640, END + 900), PL(15060, 15320, 230)],
    lamps: [[5560, 250], [6000, 210], [6520, 260], [8440, 420], [8820, 470], [9640, 470], [9870, 520], [13890, 420], [14180, 480], [13260, 470], [12600, 470], [3300, 480]],
    groups: [
      { at: 900, foes: [S('spear', 1250, { f: 1 })] },
      { at: 1500, foes: [S('spear', 2060, { f: 1 }), S('spear', 2230, { f: 1 })] },
      { at: 2500, foes: [S('spear', 3110, { f: 1 }), S('spear', 3400, { f: -1 }), S('spear', 3230, { f: 1, y: 190 })] },
      { at: 3900, lock: [3760, 5080], awake: 1, waves: [[S('spear', 4420), S('spear', 4760), S('spear', 4900)], [S('spear', 3850, { f: 1 }), S('spear', 4860), S('fan', 4700)]] },
      { at: 6500, foes: [S('fan', 7280, { f: 1 }), S('spear', 7500, { f: 1 }), S('spear', 7690, { f: -1, pat: 60 })] },
      { at: 7900, foes: [S('bow', 8760, { y: 280 }), S('spear', 8100, { f: -1 })] },
      { at: 9330, lock: [9080, 10420], awake: 1, waves: [[S('fan', 9900), S('spear', 10100), S('bow', 10120, { y: 210 })], [S('fan', 9200, { f: 1 }), S('fan', 10200), S('spear', 10300), S('bow', 9620, { y: 210, f: 1 })]] },
      { at: 10750, foes: [S('spear', 11280, { f: 1 }), S('spear', 11400, { f: 1 }), S('fan', 11520, { f: 1 }), S('spear', 11640, { f: 1 }), S('spear', 11760, { f: 1 })] },
      { at: 12420, lock: [12230, 13640], awake: 1, waves: [[S('brute', 13250)], [S('spear', 12330, { f: 1 }), S('spear', 13500), S('bow', 13240, { y: 200 })]] },
      { at: 13700, foes: [S('bow', 14480, { y: 370 })] },
      { at: 14950, lock: [14700, 16000], awake: 1, waves: [[S('brute', 15700), S('fan', 15500)], [S('spear', 14800, { f: 1 }), S('spear', 15850), S('fan', 15760), S('bow', 15190, { y: 230 })]] },
      { at: 16200, foes: [S('spear', 16900, { f: 1 }), S('fan', 17010, { f: 1 }), S('spear', 17130, { f: -1 }), S('brute', 17290, { f: 1 }), S('spear', 17450, { f: 1 }), S('fan', 17560, { f: -1 }), S('spear', 17680, { f: 1 })] },
    ],
    boss: { kind: 'actor', at: END - 330, lock: [END - 760, END + 760], x: END + 260 },
    hints: [
      { x: 700, to: 1600, k: [['灯黄', ''], '他还在梦里', ['灯红', ''], '他看见你了'] },
      { x: 1600, to: 2300, k: [['K', 'L'], '一个都不惊醒，叫无声'], big: '从背后穿过去' },
      { x: 2650, to: 3500, k: [['K', 'K', 'L'], '两道刀痕加上自己，圈成界'] },
      { x: 3900, to: 5000, k: [['白光', ''], ['J'], '格', ['红光', ''], ['K'], '穿'] },
      { x: 5380, to: 6600, k: [['K'], '穿过天灯，蝶会回来'] },
      { x: 9200, to: 10000, k: [['W', 'J'], '挑起', ['J'], '空中连斩不落地', ['S', 'J'], '落斩'] },
      { x: 12250, to: 13200, k: [['K', 'K', 'L'], '重甲只怕刀痕'], big: '他的锤都带红光' },
    ],
  });
  for (const g of lv.groups) for (const w of g.waves || [g.foes]) for (const f of w) f.y = f.y || 0;
  return lv;
}
