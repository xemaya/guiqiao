// A river bed under a sun that has not moved for a hundred years; the evening on the painted boat; the white sand in the middle; the sea that is not there; and rain.
import { hex, clamp } from '../../util.js';
import { look, AIR, AUTUMN, SUMMER, WINTER } from '../../look.js';

// 0 the dry bed
const DRY = {
  ...AUTUMN,
  name: '涸',
  far: 'far_drought',
  mid: null,
  sunU: [0.676, 0.82],
  key: hex(0xffe2ac),
  kk: 1.5,
  sky: hex(0xd8b888),
  gnd: hex(0x7a5e40),
  rim: hex(0xfff0cc),
  fog: hex(0xecd2a4),
  deep: hex(0x8a6c48),
  glint: 0.3,
  ripple: 0.1,
  grass: [hex(0x9a7f48), hex(0xd0b474)],
  bloom: hex(0xe8d8ac),
  ray: hex(0xffe6b0),
  rk: 0.1,
  mist: [...hex(0xf2dcb4), 0.42],
  exp: 0.79,
  gain: [1.06, 1.01, 0.9],
};
// 1 on the boat: it is always evening there
const FEAST = {
  ...WINTER,
  name: '舫',
  far: 'far_feast',
  mid: null,
  sunU: [0.675, 0.66],
  key: hex(0xffc880),
  kk: 1.45,
  sky: hex(0x4e6cb4),
  gnd: hex(0x3a2c4a),
  rim: hex(0xffe0a8),
  fog: hex(0x5a78b4),
  grass: [hex(0x8a6a34), hex(0xe0b050)],
  bloom: hex(0xffd070),
  ray: hex(0xffdca0),
  rk: 0.12,
  mist: [...hex(0x9ab4e4), 0.3],
  exp: 0.96,
  gain: [1.02, 1, 1],
  star: 0,
};
// 2 the middle of the marsh: sand, and nothing else
const SAND = {
  ...DRY,
  name: '泽',
  far: 'far_salt',
  sunU: [0.635, 0.52],
  key: hex(0xfff0cc),
  sky: hex(0xc8bca0),
  fog: hex(0xd6c298),
  mist: [...hex(0xe4d2a8), 0.5],
  rk: 0.12,
  exp: 0.78,
  gain: [1.05, 0.96, 0.8],
};
// 3 the sea he makes up
const SEA = {
  ...SUMMER,
  name: '海',
  star: 0,
  far: 'far_undertow',
  mid: null,
  sunU: [0.675, 0.66],
  key: hex(0xc4f0ff),
  kk: 1.3,
  sky: hex(0x3a88b0),
  gnd: hex(0x134058),
  rim: hex(0xb0f0ff),
  fog: hex(0x2f86a8),
  deep: hex(0x0c3a54),
  grass: [hex(0x2f8a8a), hex(0x70c8c0)],
  ray: hex(0xb8ecff),
  mist: [...hex(0x6cc0d8), 0.34],
  exp: 0.96,
  gain: [0.66, 0.9, 0.94],
};
// 4 rain
const RAIN = {
  ...SUMMER,
  name: '雨',
  far: 'far_salt',
  mid: 'marsh_rain',
  midSway: 0.04,
  star: 0,
  sunU: [0.622, 0.73],
  key: hex(0xd8e8e4),
  kk: 0.95,
  sky: hex(0x6c8c8c),
  gnd: hex(0x2c4448),
  rim: hex(0xcfe8e4),
  fog: hex(0x7a9a98),
  grass: [hex(0x4a8a5c), hex(0x88b878)],
  ray: hex(0xe0f0ec),
  rk: 0.06,
  mist: [...hex(0x9cb8b4), 0.4],
  exp: 0.9,
  gain: [0.96, 1.01, 1.02],
};

const DRIFT = [AIR.dust, AIR.fireflies, AIR.dust, AIR.flakes, null];

export default look({
  lights: [DRY, FEAST, SAND, SEA, RAIN],
  fixedSky: true,
  air: { count: 21, kind: (s) => DRIFT[Math.round(clamp(s, 0, 4))] },
  groundTint: [0.96, 0.92, 0.87, 1],
  groundInk: [0.13, 0.13, 0.135, 1],
});
