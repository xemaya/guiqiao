// A six-piece shadow puppet. The pin in the original painting is both
// the rotation centre and the bottom end of a control rod. In reflection
// its rod continues into dark water. Nothing above the surface gives it away.
import { frameOf, stamp } from '../figure.js';
import { M } from '../batch.js';
import { hex } from '../util.js';

const STICK = hex(0xc9a463),
  PIN = [1, 0.88, 0.55, 1];

export function puppet(b, paper, t) {
  const { x, y, f, sway, wob, rig } = paper;
  const swing = Math.sin(t * 2.3 + sway) * 0.08 + wob * Math.sin(t * 30) * 0.3;
  const ready = rig.move === 'w',
    hit = rig.move === 'h';
  const lean = (hit ? 0.13 : ready ? -0.1 : 0) + swing * 0.5;
  const pin = (u, v) => [x + f * (u + lean * (v - 80)), y + v];
  const gait = Math.sin(sway + t * 3.3) * 0.15;
  const parts = [
    ['leg', pin(-13, 55), -0.14 + gait, 1],
    ['bend', pin(9, 54), 0.19 - gait, 1],
    ['sleeve', pin(-10, 114), -0.62 - swing + (ready ? 0.35 : 0), -1],
    ['coat', pin(0, 137), -lean, 1],
    ['cap', pin(0, 135), -lean * 1.2 - (ready ? 0.15 : 0.04), 1],
    ['brush', pin(10, 117), hit ? -0.06 : ready ? 0.92 : 0.21 + swing, 1],
  ];
  b.glow(x, y + 86, 116, [1, 0.62, 0.3, 1], 0.24);
  for (const [i, [, p]] of parts.entries()) {
    const end = [x + f * ((i - 2.5) * 34 + swing * 56), y + 360];
    b.tube([p, end], [1.35, 0.74], STICK, M.BODY, 0.2);
  }
  for (const [key, p, a, flip] of parts) {
    const name = 'skin.' + key,
      frame = frameOf('mirror', name),
      c = Math.cos(a),
      s = Math.sin(a);
    stamp(
      b,
      'mirror',
      name,
      (u, v) => {
        const dx = (u - frame.o[0]) * frame.s * flip,
          dy = (frame.o[1] - v) * frame.s;
        return [p[0] + f * (dx * c - dy * s), p[1] + dy * c + dx * s];
      },
      { alpha: 0.94, e: 0.2 },
    );
  }
  for (const [, p] of parts.slice(2)) b.disc(...p, 2.2, PIN, M.GLOW, 0.67, 8);
}
