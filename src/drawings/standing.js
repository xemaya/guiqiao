// Rigid pieces of the standing pose, measured in the hero.idle atlas frame.
// Each row is [height from the top, left edge, right edge] in that painting.
import { frameOf, PAINT, sizeOf } from '../figure.js';

const pose = frameOf('hero', 'idle');
const [aw, ah] = sizeOf('hero');
const [ox, oy] = pose.o;
const [left, top] = pose.r;
const ink = [1, 1, 1, 1];

// The two circles around the shoulder and the fist meet at the elbow.
// Keep the joint on the same side of the arm throughout the reach.
export function elbowAt([sx, sy], [tx, ty], upper, lower) {
  const d = Math.max(1e-6, Math.hypot(tx - sx, ty - sy));
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const side = Math.sqrt(Math.max(0, upper * upper - along * along));
  const x = (tx - sx) / d, y = (ty - sy) / d;
  return [sx + along * x + side * y, sy + along * y - side * x];
}

// Local coordinates are in world units about the origin of the standing pose.
export function piece(b, p, rows, move) {
  const corner = (u, v) => {
    const [x, y] = move((u - ox) * pose.s, (oy - v) * pose.s);
    b.v(p.x + p.f * x, p.y + y, 0, 0, (left + u) / aw, 1 - (top + v) / ah, ink, PAINT.hero, 0);
  };
  for (let i = 1; i < rows.length; ++i) {
    const [y0, l0, r0] = rows[i - 1],
      [y1, l1, r1] = rows[i];
    corner(l0, y0);
    corner(l1, y1);
    corner(r1, y1);
    corner(l0, y0);
    corner(r1, y1);
    corner(r0, y0);
  }
}

// The blade and its tassel are outside the left contour. On the right the
// forearm is separate, so the fingers can lower towards the flat of the blade.
const unarmed = [
  [0, 0, 423],
  [100, 0, 423],
  [143, 0, 339],
  [162, 0, 335],
  [185, 151, 343],
  [195, 158, 349],
  [200, 164, 364],
  [201, 165, 423],
  [207, 173, 423],
  [256, 173, 423],
  [260, 164, 423],
  [265, 76, 423],
  [285, 39, 423],
  [303, 13, 423],
  [307, 0, 423],
  [422, 0, 423],
];
const sleeve = [
  [140, 330, 423],
  [159, 328, 423],
  [178, 335, 423],
  [191, 343, 423],
  [197, 351, 423],
  [200, 360, 423],
];

export function forearm(b, p, angle, rise = 0) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    elbow = (x, y) => [23 + (x - 23) * c - (y - 106) * s, 106 + rise + (x - 23) * s + (y - 106) * c];
  piece(b, p, sleeve, elbow);
}

export function emptyHanded(b, p, reach) {
  forearm(b, p, -0.4 * reach - 0.53 * Math.sin(Math.PI * reach));
  piece(b, p, unarmed, (x, y) => [x, y]);
}
