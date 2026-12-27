// Landmarks in the original paintings. UV here is measured from the top.
import { clamp, lerp, smooth } from '../../util.js';
import { place } from '../../live/stage.js';

export const LEAP_LIGHT = [0.13, 0.654];
export const SWOOP = { foot: [0.45, 0.5], h: 2.5, lampOffset: [0, -0.022] };

// The first swoop frame is the dive drawing at 79% size with new margins.
// Register the glass and the eyes across the cut. Keep the whole face, arm
// and lantern on a rigid plane, with only the trailing cloth receding.
export const leapDepth = (u) => -0.115 * smooth(0.46, 0.92, u);
export function diveAt(u) {
  const time = clamp(u);
  const q = lerp(time ** 1.4, 1, 0.84 * smooth(0.63, 1, time));
  // The emitter at the start of the next shot, with her hand banked -0.1 rad.
  const dx = (0.2344 - SWOOP.foot[0]) * SWOOP.h;
  const dy = (SWOOP.foot[1] - 0.5661 - SWOOP.lampOffset[1]) * SWOOP.h;
  const x = 0.67 + dx * Math.cos(-0.1) - dy * Math.sin(-0.1);
  const y = 0.92 + dx * Math.sin(-0.1) + dy * Math.cos(-0.1);
  return [
    lerp(1.9, x, q) + 0.36 * Math.sin(q * Math.PI),
    lerp(1.7, y, q) - 0.67 * Math.sin(q * Math.PI),
    lerp(-7, -2.05, q),
  ];
}

export function diveTransform(p) {
  const q = smooth(0, 1, p);
  return place(...diveAt(p), {
    roll: lerp(0.34, -0.1, q),
    yaw: 0.05 * (1 - q),
    pitch: 0.09 * (1 - q),
    s: 0.985,
  });
}

// The lamp arrives first. The weight follows it through a short arc,
// then settles into the hover. This is one rigid pose around the grip.
export function braking(s) {
  const coast = Math.exp(-1.5 * s);
  const settle = Math.exp(-3.8 * s) * Math.sin(7.8 * s);
  return {
    x: 0.12 + 0.55 * coast - 0.082 * settle,
    y: 0.92 * coast - 0.05 * Math.sin(s * 1.9) * (1 - coast) - 0.12 * settle,
    roll: -0.1 * coast - 0.075 * settle + 0.02 * Math.sin(s * 1.3),
    coast,
  };
}

// The needle tip and the wick are on the same physical plane. The bell
// sounds at 13.72, the oil catches at 14.95. Seconds here start at 12.60.
export const PIN = [2169 / 2348, 764 / 1915];
export const WICK = [777 / 1536, 988 / 2048];
export const FIRE = [781 / 1536, 967 / 2048];
export const SOCKET = [767 / 1536, 1121 / 2048];
export const TOUCH = 1.12, RELEASE = 2.35;
export function wickAction(s) {
  const approach = smooth(0, TOUCH, s);
  const press = smooth(TOUCH, TOUCH + 0.22, s);
  const lift = smooth(1.34, RELEASE, s);
  const after = Math.max(0, s - RELEASE);
  const retract = smooth(0, 0.77, after);
  const rebound = Math.exp(-after * 7);
  const load = press * (1 - lift);
  const swing = Math.max(0, s - TOUCH);
  return {
    // The glass lags behind the pressure of her hand, then swings free.
    roll: 0.022 * Math.exp(-swing * 1.6) * Math.sin(swing * 6.2) - 0.013 * lift * Math.exp(-after * 2.5),
    bend: -0.122 * load + 0.092 * lift * rebound * Math.cos(15 * after),
    height: (0.011 * lift - 0.0035 * load) * (1 - smooth(0, 0.37, after)),
    dx: -0.16 * (1 - approach) - 0.23 * retract,
    dy: -0.047 * (1 - approach) + 0.038 * Math.sin(approach * Math.PI) + 0.063 * retract,
    wrist: -0.12 * (1 - approach) - 0.053 * load + 0.054 * lift + 0.094 * retract,
    heat: Math.exp(-((s - TOUCH) ** 2) / 0.0038),
    lift,
    burst: smooth(RELEASE, 3.1, s),
  };
}

// Two asymmetric blinks. The second falls between the two phrases.
const beat = (s, at, close, hold, open) =>
  smooth(at - close, at, s) * (1 - smooth(at + hold, at + hold + open, s));
const syllables = [
  [2.15, 0.64, 0.05], [2.34, 1, 0.125],
  [2.89, 0.48, 0.05], [3.12, 0.75, 0.05], [3.37, 0.57, 0.05],
  [3.62, 0.84, 0.05], [3.91, 0.94, 0.125],
];
export function expression(s) {
  return {
    lid: Math.max(beat(s, 0.75, 0.093, 0.038, 0.148), beat(s, 2.74, 0.082, 0.034, 0.13)),
    // Two syllables, a breath, then the rest of the question.
    mouth: Math.max(...syllables.map(([at, strength, hold]) => strength * beat(s, at, 0.066, hold, 0.112))),
  };
}
