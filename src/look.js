// What a dream looks like is written down in its own look.js. This is what those files are made of:
// the lights several dreams borrow from, the weather that can drift in the air, and the traits the painter (scenery.js, fx.js) asks about.
import { hex, clamp } from './util.js';

const n3 = (x, y, z) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};

export { n3 as toward };
// ---- lights. far mid: painted backgrounds; key sky gnd rim: what falls on people; fog mist: on the distance; grass bloom: the living edge
export const SPRING = {
  name: '春',
  far: 'far_spring',
  mid: 'mid_spring',
  tree: 'tree_spring',
  fore: 'fore_spring',
  sunU: [0.575, 0.765],
  sun: n3(0.25, 0.8, -0.1),
  key: hex(0xffc49a),
  kk: 1.5,
  sky: hex(0xd98fa0),
  gnd: hex(0x5a4a78),
  rim: hex(0xffd9c8),
  fog: hex(0xf0b0a8),
  deep: hex(0x5b6f8c),
  glint: 0.9,
  ripple: 0.55,
  grass: [hex(0x5f9a4a), hex(0x88b858)],
  bloom: hex(0xff8fae),
  ray: hex(0xffc890),
  rk: 0.24,
  mist: [...hex(0xffb4b4), 0.34],
  exp: 0.78,
  gain: [1.02, 1, 1.0],
  star: 0,
};

export const SUMMER = {
  name: '夏',
  far: 'far_summer',
  mid: 'mid_summer',
  tree: 'tree_summer',
  fore: 'fore_summer',
  sunU: [0.622, 0.73],
  sun: n3(0.35, 0.8, -0.1),
  key: hex(0xc8f0d8),
  kk: 1.15,
  sky: hex(0x3a8a80),
  gnd: hex(0x123c44),
  rim: hex(0x9ff0dc),
  fog: hex(0x2f7f7c),
  deep: hex(0x0c3a40),
  glint: 1.2,
  ripple: 0.7,
  grass: [hex(0x1f7a55), hex(0x46b07a)],
  bloom: hex(0xffa0d0),
  ray: hex(0xbdf5df),
  rk: 0.26,
  mist: [...hex(0x5fb0a6), 0.26],
  exp: 0.95,
  gain: [0.98, 1.02, 1.0],
  star: 0.4,
};

export const AUTUMN = {
  name: '秋',
  far: 'far_autumn',
  mid: 'mid_autumn',
  tree: 'tree_autumn',
  fore: 'fore_autumn',
  sunU: [0.715, 0.745],
  sun: n3(0.45, 0.62, -0.1),
  key: hex(0xff9a48),
  kk: 1.6,
  sky: hex(0xb85a3c),
  gnd: hex(0x4a2038),
  rim: hex(0xffb870),
  fog: hex(0xe09a80),
  deep: hex(0x5a2030),
  glint: 1.1,
  ripple: 0.55,
  grass: [hex(0xa8702a), hex(0xd8a040)],
  bloom: hex(0xffc040),
  ray: hex(0xff9a40),
  rk: 0.36,
  mist: [...hex(0xff9a78), 0.28],
  exp: 0.8,
  gain: [1.03, 0.99, 0.97],
  star: 0,
};

export const WINTER = {
  name: '冬',
  far: 'far_winter',
  mid: 'mid_winter',
  tree: 'tree_winter',
  fore: 'fore_winter',
  sunU: [0.65, 0.81],
  sun: n3(0.3, 0.85, -0.1),
  key: hex(0xcfe0ff),
  kk: 1.2,
  sky: hex(0x4a66b0),
  gnd: hex(0x1a2450),
  rim: hex(0xc8dcff),
  fog: hex(0x4a64b0),
  deep: hex(0x141f4a),
  glint: 0.8,
  ripple: 0.16,
  grass: [hex(0x8fa8c8), hex(0xdce8ff)],
  bloom: hex(0xff4050),
  ray: hex(0xc0d4ff),
  rk: 0.24,
  mist: [...hex(0x8aa4e0), 0.28],
  exp: 0.95,
  gain: [0.98, 1.0, 1.04],
  star: 0.9,
};

export const SEASONS = [SPRING, SUMMER, AUTUMN, WINTER];
export const PAPER = {
  name: '周',
  far: 'far_paper',
  mid: 'mid_paper',
  sunU: [0.635, 0.52],
  sun: n3(0.2, 0.8, 0.1),
  key: hex(0xfff4e0),
  kk: 0.8,
  sky: hex(0xb8b2a6),
  gnd: hex(0x6a665e),
  rim: hex(0xffffff),
  fog: hex(0xfaf3e4),
  deep: hex(0xe6dcc8),
  glint: 0.25,
  ripple: 0.3,
  grass: [hex(0x3a3a3a), hex(0x6a6a6a)],
  bloom: hex(0xc02a20),
  ray: hex(0xffffff),
  rk: 0.0,
  mist: [...hex(0xfcf6ea), 0.55],
  exp: 1.12,
  vig: 0.22,
  gain: [1, 1, 1],
  star: 0,
};

// ---- what drifts in the air
export const AIR = { petals: 0, fireflies: 1, leaves: 2, snow: 3, wind: 4, scraps: 5, dust: 6, flakes: 7 };
const seasons = (s, h) => Math.round(clamp(s + (h - 0.5) * 0.6, 0, 3));
// ---- the traits, and what holds when a dream says nothing
export const look = (o) => ({
  lights: SEASONS, // one after another; level.lookAt(x) says how far along the list the road has come
  air: { count: 95, kind: seasons }, // kind(s, h): s = place in the list of lights, h = a fixed random number of each speck
  clouds: false, // a sea of cloud, and level.beasts in it, instead of far woods
  fixedSky: false, // the sky stays where it is when the camera climbs
  snow: -1, // which of the lights lays snow on the ground
  crop: {}, // for a painted ground: how much of its height is solid, { bone: 0.86 }
  groundTint: [0.55, 0.56, 0.62, 1],
  groundInk: null, // the tint of the ground once everything has turned to ink
  groundFog: 0.12,
  bareInInk: false, // trees and arches go when the ink comes
  paper: false, // the whole dream stands on a white page
  pale: false, // the world is nearly white: what is written on it is written in ink
  dust: true, // her steps raise dust
  underSeam: false, // bright seams need a dark stroke beneath them
  ...o,
});
