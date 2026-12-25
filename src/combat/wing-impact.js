// Presentation only. Work on the submitted triangles; neither the hitbox nor
// the AI clock, stun duration or position may change because of the camera.
import { STRIDE } from '../batch.js';
import { sizeOf } from '../figure.js';
import { shatter, centre } from '../slice.js';
import { clamp, smooth, PI } from '../util.js';
import { TUNE } from './tuning.js';

const { click, duration } = TUNE.ultimate;
const influence = (lo, full, fall, end, t) => smooth(lo, full, t) * (1 - smooth(fall, end, t));

export function recoilAt(age) {
  const bend = influence(-0.018, 0.135, 0.261, duration - click, age);
  const step = influence(0.015, 0.194, 0.261, duration - click, age);
  const lift = influence(0.01, 0.096, 0.137, 0.236, age);
  return { bend, step, lift };
}

// The two diagonals intersect a transparent sheet only once. Retain this
// temporary cut mesh while the picture is ink, then return to the live rig.
function split(view, b, first, age) {
  const m = view.move;
  if (!view.cracks) {
    const lines = m.trails.map(({ a, b }) => [...m.centre, Math.atan2(b[1] - a[1], b[0] - a[0])]);
    const source = b.d.subarray(first * STRIDE, b.n * STRIDE);
    const pieces = shatter(source, lines, 15);
    const data = pieces.map(({ v }, i) => {
      const [x, y] = centre(v),
        a = Math.atan2(y - m.centre[1], x - m.centre[0]);
      const offset = i % 2 ? -1.5 : 1.5;
      return { v, dx: Math.cos(a) * 6 + offset, dy: Math.sin(a) * 6 - offset };
    });
    view.cracks = { data, count: data.reduce((n, o) => n + o.v.length / STRIDE, 0) };
  }
  const { data, count } = view.cracks;
  if (!count || first + count > b.max) return;
  const d = b.d,
    phase = influence(-0.011, 0.028, 0.072, 0.136, age);
  b.n = first;
  for (const { v, dx, dy } of data) {
    const start = b.n * STRIDE;
    d.set(v, start);
    for (let j = start; j < start + v.length; j += STRIDE) {
      d[j] += dx * phase;
      d[j + 1] += dy * phase;
    }
    b.n += v.length / STRIDE;
  }
}

export function react(view, b, e, first) {
  const m = view.move,
    t = m.displayTime,
    age = t - click;
  const primary = e === m.target;
  if (!e.rig || e.gone || first === b.n) return;
  const strength = age < 0 ? (primary ? 1 : 0) : m.struck.get(e);
  if (!strength) return;
  const d = b.d,
    f = m.face;
  if (age < 0) {
    const s = m.trails[m.cuts - 1];
    if (!s) return;
    const since = t - s.at;
    const heavy = m.cuts === 3;
    const force = (heavy ? 1.45 : 1) * (1 - smooth(0.012, 0.056, since));
    const shock = force * Math.cos(2 * PI * since * 24);
    const pin = m.cuts * (heavy ? 0.017 : 0.013);
    const dir = Math.sign(s.b[0] - s.a[0]) || f;
    for (let j = first * STRIDE; j < b.n * STRIDE; j += STRIDE) {
      if (d[j + 10] < 16) continue;
      const h = clamp((d[j + 1] - e.y) / e.h);
      const w = smooth(0, 0.67, h);
      d[j] += w * (dir * shock * 6 + f * pin * e.h);
      d[j + 1] -= w * (shock * 2 + 3 * pin * e.h * (1 - h));
      d[j + 11] = Math.max(d[j + 11], Math.min(0.85, force * 0.62));
    }
    return;
  }
  if (primary && age < 0.136) split(view, b, first, age);
  const { bend, step, lift } = recoilAt(age);
  const A = bend * strength,
    height = e.h,
    scale = clamp(height / 218, 0.7, 1.42);
  const ox = e.x,
    oy = e.y,
    hip = height * 0.44;
  const push = f * (38 * step + 5 * lift) * scale * strength;
  // The pelvis slides after the shoulders. The forward knee buckles, the
  // other foot skips. Secondary motion peaks later than the torso rotation.
  const angle = -f * (0.5 * A + 0.075 * lift),
    co = Math.cos(angle),
    si = Math.sin(angle);
  const tail = influence(0.026, 0.189, 0.243, 0.445, age) * Math.sin(16 * age - 1.05);
  const kick = influence(0.03, 0.13, 0.19, 0.432, age);
  const q = typeof e.rig.frame === 'function' ? e.rig.frame() : null;
  const texture = q && e.rig.cast && sizeOf(e.rig.cast);
  for (let j = first * STRIDE; j < b.n * STRIDE; j += STRIDE) {
    if (d[j + 10] < 16) continue;
    const px = d[j] - ox,
      py = d[j + 1] - oy,
      h = clamp(py / height);
    const upper = smooth(0.26, 0.55, h);
    const bendKnee = smooth(0.015, 0.36, h);
    const toes = smooth(0.03, 0.44, (-f * px) / height);
    const side = px * co - (py - hip) * si;
    const up = hip + (py - hip) * co + px * si;
    let w = 0;
    if (texture && q.wt) {
      const tx = (d[j + 4] * texture[0] - q.r[0]) / q.r[2],
        ty = ((1 - d[j + 5]) * texture[1] - q.r[1]) / q.r[3];
      const [nu, nv] = q.g;
      if (tx >= -0.01 && ty >= -0.01 && tx <= 1.01 && ty <= 1.01)
        w = q.wt[Math.round(clamp(ty) * nv) * (nu + 1) + Math.round(clamp(tx) * nu)];
    }
    const bendX = (side - px) * upper + f * scale * (16 * bendKnee - 11 * Math.sin(PI * clamp(h / 0.49))) * A;
    const bendY = (up - py) * upper + scale * ((10 * lift - 16 * A) * bendKnee + toes * 23 * lift * (1 - bendKnee));
    d[j] += push + bendX + f * w * scale * (tail * 39 + kick * 9);
    d[j + 1] += bendY + w * scale * (23 * kick - 12 * tail);
    if (age > 0.13) d[j + 11] = Math.max(d[j + 11], 0.08 * influence(0.134, 0.166, 0.182, 0.236, age));
  }
}
