// The night it burnt, with the snow of that night still in the air. Then what lies under it. Then nothing but paper.
import { hex } from '../../util.js';
import { look, AIR, SUMMER, WINTER, PAPER } from '../../look.js';

// 2 the city: moonlight from above, and low down the glow of a fire that has stopped burning and has not gone out
const CITY = {
  ...WINTER,
  name: '京',
  far: 'far_palace',
  mid: null,
  fore: null,
  tree: null,
  sunU: [0.553, 0.48],
  key: hex(0xe6e4f4),
  kk: 1.15,
  sky: hex(0xb4a8c7),
  gnd: hex(0x4a2a3c),
  rim: hex(0xffc89a),
  fog: hex(0x6a6494),
  ray: hex(0xffb880),
  rk: 0.12,
  mist: [...hex(0xb1b3ce), 0.24],
  exp: 0.9,
  gain: [1.02, 0.99, 1.01],
  star: 0,
};
// 1 under the hall: no light but what she brings, and an old wet darkness
const UNDER = {
  ...SUMMER,
  name: '窍',
  far: 'far_vein',
  mid: null,
  sunU: [0.5, 0.9],
  key: hex(0xc4ccdc),
  kk: 1.15,
  sky: hex(0x38425c),
  gnd: hex(0x12161f),
  rim: hex(0xd8e4ff),
  fog: hex(0x151b28),
  deep: hex(0x05070d),
  glint: 1.2,
  ripple: 0.4,
  ray: hex(0x8090b0),
  rk: 0.05,
  mist: [...hex(0x394256), 0.3],
  exp: 0.58,
  gain: [1.04, 0.94, 1.06],
  star: 0,
  vig: 0.5,
};
// 0 where the land ends
const WHITE = {
  ...PAPER,
  name: '崖',
  far: 'far_void',
  mid: null,
  sunU: [0.5, 0.7],
  fog: hex(0xffffff),
  mist: [...hex(0xffffff), 0.6],
  exp: 1.14,
  ink: 1,
};

export default look({
  lights: [WHITE, UNDER, CITY],
  air: { count: 0, kind: () => AIR.snow }, // what hangs in the air here hangs still (still.js)
  snow: 2,
  groundTint: [0.6, 0.6, 0.7, 1],
  dust: true,
});
