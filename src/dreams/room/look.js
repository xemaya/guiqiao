// Morning light in a room.
import { hex } from '../../util.js';
import { look, AIR, PAPER } from '../../look.js';

const ROOM = {
  ...PAPER,
  name: '室',
  far: 'room_wake',
  mid: null,
  sunU: [0.42, 0.7],
  ray: hex(0xffd9a0),
  rk: 0.12,
  mist: [1, 0.9, 0.7, 0],
  exp: 0.8,
  fog: hex(0xe8c898),
  key: hex(0xffd8a0),
  kk: 1.2,
};

export default look({ lights: [ROOM], air: { count: 26, kind: () => AIR.dust }, fixedSky: true });
