// White paper: the light has gone out of things and only ink is left. And 1, what lies under it: the morning at the bridge.
import { hex } from '../../util.js';
import { look, PAPER } from '../../look.js';
import { haoliangLook } from '../haoliang/scene.js';

const WHITE = {
  ...PAPER,
  name: '纸',
  far: 'far_void',
  mid: null,
  sunU: [0.5, 0.7],
  fog: hex(0xffffff),
  mist: [...hex(0xffffff), 0],
  exp: 1.14,
  ink: 1,
};

export default look({
  lights: [WHITE, haoliangLook.lights[0]],
  air: { count: 0, kind: () => 0 },
  dust: false,
  fixedSky: true,
  pale: true, // what is written is written in ink
});
