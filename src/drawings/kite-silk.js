// Paint in the tangent frame of the actual cord. A moving gold filament
// winds around the braid; neither that glint nor the fray can move the hit.
import { M } from '../batch.js';
import { clamp, lerp, PI, smooth } from '../util.js';
import { mark, satin } from './strikes.js';

const OXBLOOD = [0.32, 0.12, 0.1],
  INDIGO = [0.13, 0.19, 0.31],
  BRASS = [1.36, 1.09, 0.65],
  SILK = [1.19, 1.52, 1.83];

// Join adjacent samples along their shared tangent. The shader reads
// distance rather than sample number, including on very short tethers.
function strandMesh(b, path, widths, type, phase, cold, alpha) {
  const n = path.length - 1;
  if (n < 1 || b.n + n * 6 > b.max || alpha <= 0) return;
  const rgba = [1, 1, 1, alpha];
  let distance = 0;
  let prev;
  const point = (p, side) => b.v(p.x + side * p.dx, p.y + side * p.dy, phase, p.u, p.len, side, rgba, type, +cold);
  for (let i = 0; i <= n; i++) {
    const [x, y] = path[i],
      lo = path[Math.max(0, i - 1)],
      hi = path[Math.min(n, i + 1)];
    if (i) distance += Math.hypot(x - lo[0], y - lo[1]);
    const xd = hi[0] - lo[0],
      yd = hi[1] - lo[1],
      r = widths[i] / Math.max(0.01, Math.hypot(xd, yd));
    const next = { x, y, dx: -yd * r, dy: xd * r, u: i / n, len: distance };
    if (prev) {
      point(prev, -1);
      point(prev, 1);
      point(next, 1);
      point(prev, -1);
      point(next, 1);
      point(next, -1);
    }
    prev = next;
  }
}

function ribbon(path, amount) {
  const n = path.length - 1;
  return path.map(([x, y], i) => {
    const a = path[Math.max(i - 1, 0)],
      z = path[Math.min(i + 1, n)];
    const dx = z[0] - a[0],
      dy = z[1] - a[1],
      d = amount(i / n) / (Math.hypot(dx, dy) || 1);
    return [x - d * dy, y + d * dx];
  });
}

// A glimpse of burnished thread moving in the weave, not a light bulb.
function shine(b, path, u, size, alpha, silver) {
  const x = (path.length - 1) * clamp(u);
  const i = Math.min(path.length - 2, Math.floor(x));
  const [x0, y0] = path[i],
    [x1, y1] = path[i + 1];
  const f = x - i,
    k = alpha * Math.min(1, u * 8, (1 - u) * 8);
  mark(
    b,
    silver ? 'silver' : 'ore',
    lerp(x0, x1, f),
    lerp(y0, y1, f),
    size * 6,
    size,
    Math.atan2(y1 - y0, x1 - x0),
    k,
    0.59,
  );
}

export function braid(b, path, t, width, alpha = 1, silver = false) {
  if (path.length < 2 || alpha <= 0) return;
  const widths = path.map((_, i) => {
    const u = i / (path.length - 1);
    return width * (0.88 + 0.21 * Math.sin(PI * u) + 0.09 * Math.cos(18 * u + t * 3));
  });
  strandMesh(
    b,
    path,
    widths.map((w) => w * (silver ? 0.38 : 0.46)),
    M.BRAID,
    t,
    silver,
    alpha,
  );
  const twist = ribbon(path, (u) => Math.sin(u * 14 - t * 3.1) * Math.sin(u * PI) * width * 0.45);
  satin(b, silver ? 'silver' : 'ore', twist, width * 0.33, alpha * 0.76, 0.29, silver ? SILK : BRASS, 0.16);
  shine(b, path, (((t * 0.56) % 1) + 1) % 1, width * 1.06, alpha, silver);
}

// Tapered brush pressure and a second, finer wake. The darkest part is
// at the hand, a moving glint travels toward the fixed destination.
export function flightPath(b, x, y, tx, ty, k, red = false) {
  const n = 20,
    core = [],
    fray = [],
    width = [];
  const dx = tx - x,
    dy = ty - y,
    len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ink = red ? OXBLOOD : INDIGO;
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      x0 = lerp(x, tx, u),
      y0 = lerp(y, ty, u);
    const drift = Math.sin(u * PI) * (8 + 4 * Math.cos(13 * u - 5 * k)) * (1.17 - 0.72 * k);
    core.push([x0, y0]);
    fray.push([x0 - (dy * drift) / len, y0 + (dx * drift) / len]);
    width.push((0.58 + 0.42 * Math.sin(PI * u)) * (15 + 9 * k) * (1.12 - 0.32 * u));
  }
  satin(
    b,
    'silver',
    core,
    width.map((w) => w * 1.08),
    0.56,
    0,
    ink,
    0.09,
  );
  strandMesh(
    b,
    core,
    width.map((w) => w * 0.72),
    M.FLUX,
    k,
    !red,
    0.68 + 0.26 * k,
  );
  satin(b, red ? 'ore' : 'foam', fray, 6, 0.77, 0.21, null, 0.05);
  // A white dive gathers shed pinions toward the impact, not a second
  // line of fire. Red floor height and snap cues keep a single edge.
  if (!red) {
    const angle = Math.atan2(dy, dx);
    for (let i = 0; i < 4; i++) {
      const u = 0.1 + i * 0.175 + 0.12 * k;
      const s = i % 2 ? 1 : -1;
      const offset = s * (1 - k * 0.74) * (12 + i * 5) * Math.sin(PI * u);
      const x0 = x + dx * u - (dy * offset) / len,
        y0 = y + dy * u + (dx * offset) / len;
      mark(b, 'silver', x0, y0, Math.min(126, len * 0.26), 11 + i * 2, angle - s * (1 - k) * 0.16, 0.73, 0.2);
    }
    if (ty < 2) {
      mark(b, 'clang', tx, ty + 7, 70 + 44 * k, 24 + 14 * k, 0, 0.7 + 0.3 * k, 0.28, null, 0.5, 0.33);
    }
  }
  shine(b, core, k, 19, 0.98, !red);
}

// The bright stroke ends at the actual floor contact. The roots break
// out to either side; falloff uses simulation time, even during hitstop.
export function castDown(b, x0, y0, x1, y1, age, span, half = 30) {
  const u = clamp(age / span),
    a = 1 - smooth(0.48, 1, u);
  if (!a) return;
  const n = 20,
    main = [],
    width = [];
  const dx = x1 - x0,
    dy = y1 - y0,
    len = Math.hypot(dx, dy);
  if (len < 1) return;
  const seed = x1 * 0.079;
  const blow = 1 + 0.26 * Math.sin(PI * Math.min(u * 2, 1)) - 0.36 * u;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    main.push([lerp(x0, x1, f), lerp(y0, y1, f)]);
    width.push(half * blow * (1.04 + f * 0.77 + 0.41 * Math.sin(PI * f) + 0.14 * Math.sin(f * 19 - 10 * u + seed)));
  }
  satin(
    b,
    'scarlet',
    main,
    width.map((v) => 1.26 * v),
    0.58 * a,
    0.06,
    null,
    0.12,
  );
  for (const s of [-1, 1]) {
    const fringe = ribbon(
      main,
      (f) => s * half * (0.37 + 0.23 * f + 0.33 * Math.sin(12 * f - 7 * u + s + seed)) * Math.sin(f * PI),
    );
    satin(
      b,
      s > 0 ? 'ore' : 'scarlet',
      fringe,
      width.map((v) => v * 0.48),
      a * 0.75,
      0.43,
      null,
      0.075,
    );
  }
  strandMesh(
    b,
    main,
    width.map((w) => w * 0.83),
    M.FLUX,
    u,
    false,
    a,
  );
}

// The shaft belongs behind both figures. Only the contact fans forward
// across the feet, so taking the hit never costs sight of the character.
export function strikeRoot(b, x1, y1, age, span, half = 30) {
  const u = clamp(age / span),
    a = 1 - smooth(0.48, 1, u);
  if (!a) return;
  const seed = x1 * 0.079;
  const splash = 1 + 0.5 * u;
  for (const s of [-1, 1]) {
    const flare = 0.88 + 0.22 * Math.sin(seed + s * 2.6);
    mark(b, 'fire', x1, y1 + 4, s * half * 2.9 * splash * flare, half * 1.26, s * 0.09, a, 0.34, null, 0.07, 0.22);
    mark(
      b,
      'sparks',
      x1,
      y1 + 6,
      s * half * 4 * splash,
      half * 3.3 * flare,
      -s * 0.05,
      a * 0.93,
      0.52,
      null,
      0.11,
      0.08,
    );
    // Gilt shavings peel away from the downward brush under gravity.
    for (let i = 0; i < 5; i++) {
      const h = 0.6 + 0.4 * Math.sin(i * 9 + seed + s);
      const lift = u * (3.2 + h * 7) - 4 * u * u;
      const off = s * (0.48 + 0.17 * i + u * (2.2 + h));
      mark(
        b,
        'ore',
        x1 + off * half,
        y1 + half * (lift + 0.36 * i),
        half * (0.21 + 0.45 * h),
        4.2,
        s * (1.55 - 1.6 * u),
        a,
        0.6,
        BRASS,
      );
    }
  }
  b.glow(x1, y1 + 9, half * 3.8, [1, 0.46, 0.12, 1], 0.63 * a);
  mark(b, 'clang', x1, y1 + 9, half * 3.8, half * 1.65, 0, a, 0.55);
}
