import { clamp, sign, lerp, E } from '../util.js';

// Choose the landing once. If the wall is too close for a real wind-up,
// take the long side of the player instead of backpedalling into the wall.
export function roomFor(b, gap, minimum, edge = 90, bounds = b.stage) {
  const x = b.g.player.x,
    side = sign(b.x - x) || -b.f,
    l = bounds[0] + edge,
    r = bounds[1] - edge,
    near = clamp(x + side * gap, l, r),
    far = clamp(x - side * gap, l, r);
  return Math.abs(near - x) < minimum && Math.abs(far - x) > Math.abs(near - x) ? far : near;
}

// A grounded step, never a dodge with invulnerability. The caller supplies
// the pose. Interrupting the boss also stops the step through Boss.halt().
export function* glide(b, x, span) {
  const start = b.x;
  b.vx = 0;
  let time = 0;
  b.tick = (dt) => {
    b.x = lerp(start, x, E.io(clamp((time += dt) / span)));
  };
  yield span;
  b.tick = null;
  b.x = x;
  b.f = sign(b.g.player.x - x || b.f);
}
