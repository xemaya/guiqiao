// Opt-in painters for the two drawing lists. Gameplay owns all timing, collisions and saves.
import { frameOf, stamp, sizeOf, PAINT } from '../figure.js';
import { STRIDE } from '../batch.js';

// x/y are world coordinates of the pivot, facing right. f mirrors after local rotation.
export function paintPart(b, name, x, y, opts = {}) {
  const cast = frameOf('people', name) ? 'people' : 'valley';
  const fr = frameOf(cast, name);
  if (!fr) return false;
  const { f = 1, angle = 0, sx = 1, sy = 1, scale = 1, fade = 0 } = opts;
  const co = Math.cos(angle),
    si = Math.sin(angle),
    s = fr.s * scale;
  const old = b.n;
  stamp(
    b,
    cast,
    name,
    (u, v) => {
      const dx = (u - fr.o[0]) * s * sx,
        dy = (fr.o[1] - v) * s * sy;
      return [x + f * (dx * co - dy * si), y + dy * co + dx * si];
    },
    opts,
  );
  if (fade > 0) fadeHem(b, old, y, Math.max(fr.o[1] * s * sy, 1), fade);
  return b.n > old;
}

// Fade the hem first, independently of the lamp and the player's combat state. from: where in the batch this painting begins
export function fadeHem(b, from, y, height, fade) {
  for (let i = from * STRIDE; i < b.n * STRIDE; i += STRIDE) {
    const h = (b.d[i + 1] - y) / height;
    const a = Math.min(1, Math.max(0, (h - fade * 1.35 + 0.3) / 0.3));
    b.d[i + 9] *= a * a * (3 - 2 * a);
  }
}

export function propPoint(name, x, y, f = 1) {
  const fr = frameOf('people', name);
  if (!fr?.t) return null;
  return [x + f * (fr.t[0] - fr.o[0]) * fr.s, y + (fr.o[1] - fr.t[1]) * fr.s];
}

// A single pool spans [x-118,x+118]. Adjacent pools share an interior UV column.
// Reflect a short middle section only on interior spans, never duplicate a bright cap.
export function paintPool(b, state, x, y, { left = false, right = false, alpha = 1 } = {}) {
  const fr = frameOf('valley', 'pool.' + state);
  if (!fr || b.n + (left && right ? 24 : 6) > b.max) return false;
  const [rx, ry, rw, rh] = fr.r,
    [w, h] = sizeOf('valley');
  const u = left && right ? [0.5, 0.77, 0.5, 0.23, 0.5] : [left ? 0.5 : 0, right ? 0.5 : 1];
  const n = u.length - 1,
    tint = [1, 1, 1, alpha];
  const v = (i, j) =>
    b.v(
      x - 118 + (i * 236) / n,
      y + (fr.o[1] - j * rh) * fr.s,
      0,
      0,
      (rx + u[i] * rw) / w,
      1 - (ry + j * rh) / h,
      tint,
      PAINT.valley,
      0,
    );
  for (let i = 0; i < n; i++) {
    v(i, 0);
    v(i, 1);
    v(i + 1, 1);
    v(i, 0);
    v(i + 1, 1);
    v(i + 1, 0);
  }
  return true;
}
