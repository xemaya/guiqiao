// Night over a sea of cloud; when the fish has become a bird, dawn.
import { hex } from '../../util.js';
import { look, AIR, AUTUMN, WINTER } from '../../look.js';

const NIGHT = {
  ...WINTER,
  name: '鲲',
  far: 'far_cloudsea',
  sunU: [0.675, 0.62],
  kk: 1.35,
  key: hex(0xd4e4ff),
  sky: hex(0x4a70c8),
  gnd: hex(0x2a3a78),
  fog: hex(0x9ab4e8),
  mist: [...hex(0xb8ccf4), 0.75],
  star: 0.6,
  exp: 0.98,
  grass: [hex(0x2a8070), hex(0x60b890)],
};

const DAWN = {
  ...AUTUMN,
  name: '鹏',
  far: 'far_dawn',
  sunU: [0.52, 0.57],
  kk: 1.7,
  key: hex(0xffc070),
  sky: hex(0x70a8a0),
  gnd: hex(0xa06050),
  fog: hex(0xffc8a0),
  mist: [...hex(0xffd0a8), 0.75],
  exp: 0.78,
  grass: [hex(0x4a9060), hex(0x90c070)],
};

export default look({
  lights: [NIGHT, DAWN],
  air: { count: 95, kind: () => AIR.wind },
  clouds: true,
  crop: { kun: 0.9 },
  underSeam: true,
});
