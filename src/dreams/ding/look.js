// A mulberry wood, a hall too big to see what it is, and the same hall with everything taken out of it but the lines.
import { hex, clamp } from '../../util.js';
import { look, AIR, SUMMER, AUTUMN, PAPER } from '../../look.js';

const GROVE = {
  ...AUTUMN,
  name: '桑',
  far: 'far_mulberry',
  mid: null,
  tree: 'tree_sang',
  sunU: [0.709, 0.874],
  key: hex(0xffdf9a),
  kk: 1.25,
  sky: hex(0x6fae9a),
  gnd: hex(0x3c5a4c),
  rim: hex(0xfff0c0),
  fog: hex(0xc4d8b8),
  grass: [hex(0x3f8a5a), hex(0x9ab84a)],
  bloom: hex(0xf4efe0),
  ray: hex(0xffe0a0),
  rk: 0.11,
  mist: [...hex(0xe0ecd0), 0.4],
  exp: 0.86,
  gain: [1.01, 1, 0.98],
};

const NAVE = {
  ...SUMMER,
  name: '骨',
  far: 'far_jade',
  mid: null,
  midSway: 0,
  sunU: [0.67, 0.72],
  key: hex(0xffe2ac),
  kk: 1.2,
  sky: hex(0x3f8a88),
  gnd: hex(0x16363c),
  rim: hex(0xffeec8),
  fog: hex(0x1e4a50),
  grass: [hex(0x2c7a5c), hex(0x74b070)],
  bloom: hex(0xf6f0dc),
  ray: hex(0xffe4b0),
  rk: 0.09,
  mist: [...hex(0x296b67), 0.19],
  exp: 0.85,
  gain: [0.9, 0.93, 0.91],
  star: 0,
};

const VOID = {
  ...PAPER,
  name: '间',
  far: 'far_void',
  mid: null,
  sunU: [0.5, 0.7],
  mist: [...hex(0xffffff), 0.6],
  fog: hex(0xffffff),
  exp: 1.16,
  ink: 1,
  bloom: hex(0xe0b050),
};

const DRIFT = [AIR.petals, AIR.dust, AIR.scraps];

export default look({
  lights: [GROVE, NAVE, VOID],
  air: { count: 40, kind: (s) => DRIFT[Math.round(clamp(s, 0, 2))] },
  crop: { bone: 0.86 },
  bareInInk: true,
  groundTint: [0.66, 0.68, 0.66, 1],
  groundInk: [0.13, 0.13, 0.135, 1],
});
