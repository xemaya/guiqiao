// 断戈卫. The sleeping painting supplies two shaped bronze reliefs. The
// action paintings contain the dark coat underneath. Each hand-painted
// pose has sockets following the shoulders and the occlusion of the arms.
import { frameOf, sizeOf, PAINT } from '../figure.js';
import { Batch } from '../batch.js';
import { centre } from '../slice.js';
import { lerp } from '../util.js';

const relief = [];
function panel(side) {
  if (relief[side]) return relief[side];
  const sleep = frameOf('ford', 'ge.sleep');
  const [left, top] = sleep.r;
  const [W, H] = sizeOf('ford');
  const edge = sleep.relief[side];
  const xs = edge.map((p) => p[0]),
    ys = edge.map((p) => p[1]);
  const x0 = Math.min(...xs),
    y0 = Math.min(...ys),
    dx = Math.max(...xs) - x0,
    dy = Math.max(...ys) - y0;
  const points = [[x0 + dx / 2, y0 + dy / 2], ...edge].map(([x, y]) => [
    (x - x0) / dx,
    (y - y0) / dy,
    (left + x) / W,
    1 - (top + y) / H,
  ]);
  return (relief[side] = points);
}

const color = [1, 1, 1, 1];
export function drawPlate(b, rig, which, detached = false) {
  const frame = rig.frame();
  const socket = frame.plates?.[which];
  if (!socket) return;
  const [a, z, c, d] = socket;
  const points = panel(which === 'white' ? 0 : 1);
  const intensity = detached ? 0 : Math.min(1, rig.flash * 14);
  const positions = points.map(([s, t]) =>
    rig.to(
      frame,
      rig.m,
      lerp(lerp(a[0], z[0], s), lerp(d[0], c[0], s), t),
      lerp(lerp(a[1], z[1], s), lerp(d[1], c[1], s), t),
    ),
  );
  const vertex = (i) =>
    b.v(positions[i][0], positions[i][1], 0, 0, points[i][2], points[i][3], color, PAINT.ford, intensity);
  for (let i = 1; i < points.length; i++) {
    vertex(0);
    vertex(i);
    vertex(i + 1 === points.length ? 1 : i + 1);
  }
}

// The small indicators use the actual contours of the cuirass. The
// gap a fallen plate leaves is already visible by the boss's name.
export function plateSeal(b, x, y, which) {
  const white = which === 'white',
    P = panel(white ? 0 : 1);
  const c = white ? [1.4, 1.56, 1.64, 1] : [1.68, 0.35, 0.22, 1];
  if (b.n + (P.length - 1) * 3 > b.max) return;
  const point = (i) => {
    const [u, v, s, t] = P[i];
    b.v(x + (u - 0.5) * 30, y + (0.5 - v) * 26, 0, 0, s, t, c, PAINT.ford, 0.04);
  };
  for (let i = 1; i < P.length; i++) {
    point(0);
    point(i);
    point(i + 1 === P.length ? 1 : i + 1);
  }
}

const piece = new Batch(60);
export function loosePlate(g, rig, which) {
  piece.reset();
  drawPlate(piece, rig, which, true);
  if (!piece.n) return;
  const v = piece.copy(0, piece.n);
  const [ox, oy] = centre(v);
  const white = which === 'white';
  const dir = rig.f * (white ? -1 : 1);
  g.fx.shed(v, {
    ox,
    oy,
    half: 14,
    vx: dir * 174,
    vy: 165,
    vr: dir * 6,
    life: 0.91,
    fc: white ? [1, 0.91, 0.74, 1] : [1, 0.35, 0.13, 1],
  });
}
