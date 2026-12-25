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

// pose[id] = { angle, dx, dy, alpha, gone }. Angles in radians and offsets measured before facing.
// pose.angle leans the entire skeleton around pose.pivot. An omitted part keeps its rest pose.
export function paintOx(b, x, y, f = 1, pose = {}) {
  const a = pose.angle || 0,
    c = Math.cos(a),
    s = Math.sin(a),
    [px, py] = pose.pivot || oxParts[1].pivot;
  const place = (u, v, r) => [
    x + f * (px + (u - px) * c - (v - py) * s),
    y + py + (u - px) * s + (v - py) * c,
    a + r,
    f,
  ];
  for (const { id, at, pivot = at } of oxParts) {
    const p = pose[id] || {};
    if (wounds[id] && (p.gone || p.detached)) cut(b, id, place);
    if (p.gone) continue;
    const angle = p.angle || 0,
      du = at[0] - pivot[0],
      dv = at[1] - pivot[1];
    const xi = pivot[0] + du * Math.cos(angle) - dv * Math.sin(angle) + (p.dx || 0);
    const yi = pivot[1] + du * Math.sin(angle) + dv * Math.cos(angle) + (p.dy || 0);
    const [cx, cy, r] = place(xi, yi, angle);
    paintPart(b, 'hai.' + id, cx, cy, { f, angle: r, alpha: p.alpha, tint: p.tint });
  }
}
