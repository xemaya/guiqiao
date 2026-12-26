// A city that stands on water, at night. Whatever is above it is there once more below, and what is below is the truth of it.
import { hex, clamp } from '../../util.js';
import { look, AIR, SUMMER, WINTER } from '../../look.js';

// 2 the gate and the long street: a moon, and dark water
const NIGHT = {
  ...WINTER,
  name: '镜',
  far: 'far_cloudsea',
  mid: null,
  sunU: [0.675, 0.66],
  key: hex(0xc8dcff),
  kk: 1.25,
  sky: hex(0x3c5c9c),
  gnd: hex(0x1c2848),
  rim: hex(0xc4e0ff),
  fog: hex(0x3c5890),
  deep: hex(0x0a1830),
  glint: 1.1,
  ripple: 0.28,
  grass: [hex(0x284868), hex(0x5c88b0)],
  bloom: hex(0xffb8cc),
  ray: hex(0xc0d8ff),
  rk: 0.12,
  mist: [...hex(0x7c9cd8), 0.26],
  exp: 0.92,
  gain: [0.96, 1, 1.06],
  star: 0.9,
};
// 1 the lantern market
const MARKET = {
  ...NIGHT,
  name: '灯',
  far: 'far_summer',
  mid: 'mid_summer',
  midSway: 0.1,
  sunU: [0.622, 0.73],
  key: hex(0xffcf90),
  kk: 1.35,
  sky: hex(0x3f6a94),
  gnd: hex(0x2a2440),
  rim: hex(0xffdca8),
  fog: hex(0x34587c),
  ray: hex(0xffdca8),
  mist: [...hex(0x7ca4c0), 0.24],
  gain: [1.03, 1, 0.98],
  star: 0.6,
};
// 0 between the mirrors: white, and no end to it
const GLASS = {
  ...NIGHT,
  name: '阵',
  far: 'far_void',
  sunU: [0.5, 0.7],
  key: hex(0xf4f8ff),
  kk: 1.2,
  sky: hex(0x9cb4cc),
  gnd: hex(0x54687c),
  rim: hex(0xffffff),
  fog: hex(0xa4b8cc),
  deep: hex(0x38506c),
  ray: hex(0xffffff),
  rk: 0.08,
  mist: [...hex(0xc4d4e4), 0.36],
  exp: 0.72,
  gain: [0.92, 0.98, 1.04],
  star: 0,
};
// 3 the lake, with ten thousand lotus lamps on it
const LAKE = {
  ...SUMMER,
  name: '湖',
  far: 'far_cloudsea',
  mid: null,
  sunU: [0.675, 0.66],
  key: hex(0xd4e4ff),
  kk: 1.3,
  sky: hex(0x34589c),
  gnd: hex(0x141c3c),
  rim: hex(0xd0e4ff),
  fog: hex(0x2c4884),
  deep: hex(0x060e22),
  ripple: 0.16,
  grass: [hex(0x284868), hex(0x5c88b0)],
  bloom: hex(0xffb8cc),
  ray: hex(0xd0e0ff),
  rk: 0.16,
  mist: [...hex(0x6c8cd0), 0.2],
  exp: 0.92,
  gain: [0.95, 0.99, 1.08],
  star: 1,
};

const DRIFT = [AIR.dust, AIR.fireflies, AIR.petals, AIR.fireflies];

export default look({
  lights: [GLASS, MARKET, NIGHT, LAKE],
  air: { count: 54, kind: (s) => DRIFT[Math.round(clamp(s, 0, 3))] },
  groundTint: [0.72, 0.84, 1.1, 1],
  groundInk: [0.13, 0.13, 0.135, 1],
});
