import { M } from '../batch.js';
import { paintPart } from './parts.js';

// Relative to the floor and facing right. On the old ox the rear pin is (240,560) in a 1752x874 frame.
// at = registration of the brass joint on each piece, pivot = optional different rotation centre.
export const oxParts = [
  { id: 'body', at: [-35, 162] },
  { id: 'rear', at: [-158, 160], pivot: [(240 - 876) * 0.35, (874 - 560) * 0.35] },
  { id: 'spine', at: [-37, 223] },
  { id: 'fore', at: [122, 162] },
  { id: 'neck', at: [116, 163] },
];

// Exposed metal at the broken joint. The actual timed gold lines are left to the boss.
const wounds = { neck: [125, 161, 51, 41, 1.24], fore: [81, 113, 61, 37, 0.44], spine: [-28, 223, 224, 18, 0] };
function cut(b, id, draw) {
  const [x, y, w, h, a] = wounds[id];
  const [cx, cy, rotation, f] = draw(x, y, a);
  paintPart(b, 'pool.hot', cx, cy, { f, angle: rotation, sx: w / 236, sy: h / 19 });
  b.quad(cx, cy, f * w * 1.1, h * 1.1, f * rotation, [1, 0.53, 0.11, 0.85], M.DISC, 0.7);
}

// where the whole skeleton puts a point of its own: -> x, y, how far it is turned, f
const placer = (x, y, f, pose) => {
  const a = pose.angle || 0,
    c = Math.cos(a),
    s = Math.sin(a),
    [px, py] = pose.pivot || oxParts[1].pivot;
  return (u, v, r = 0) => [x + f * (px + (u - px) * c - (v - py) * s), y + py + (u - px) * s + (v - py) * c, a + r, f];
};
// and first the part it belongs to
const turned = ({ at, pivot = at }, p, u, v) => {
  const angle = p.angle || 0,
    du = u - pivot[0],
    dv = v - pivot[1];
  return [
    pivot[0] + du * Math.cos(angle) - dv * Math.sin(angle) + (p.dx || 0),
    pivot[1] + du * Math.sin(angle) + dv * Math.cos(angle) + (p.dy || 0),
    angle,
  ];
};

// a place on one of its parts, (u, v) as in the rest pose -> the world
export function oxPoint(id, u, v, x, y, f = 1, pose = {}) {
  const part = oxParts.find((q) => q.id === id);
  return placer(x, y, f, pose)(...turned(part, pose[id] || {}, u, v)).slice(0, 2);
}

// pose[id] = { angle, dx, dy, alpha, gone }. Angles in radians and offsets measured before facing.
// pose.angle leans the entire skeleton around pose.pivot. An omitted part keeps its rest pose. pose.only: this one part, and no wound
export function paintOx(b, x, y, f = 1, pose = {}) {
  const place = placer(x, y, f, pose);
  for (const part of oxParts) {
    const { id, at } = part,
      p = pose[id] || {};
    if (pose.only && pose.only !== id) continue;
    if (!pose.only && wounds[id] && !pose.body?.gone && (p.gone || p.detached)) cut(b, id, place); // it is in the body
    if (p.gone) continue;
    const [cx, cy, r] = place(...turned(part, p, ...at));
    paintPart(b, 'hai.' + id, cx, cy, { f, angle: r, alpha: p.alpha, tint: p.tint, e: p.e });
  }
}
