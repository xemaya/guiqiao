import { Batch } from '../batch.js';
import { program } from '../gl.js';
import { stamp, frameOf } from '../figure.js';
import { clamp, hash, hyp, lerp, PI, TAU, smooth } from '../util.js';
import { TUNE } from './tuning.js';
import { vertex, fragment } from './wing-shader.js';

const GOLD = [1, 0.77, 0.38],
  IVORY = [1, 0.974, 0.84],
  MINT = [0.45, 1, 0.96];
const CINNABAR = [0.87, 0.13, 0.045],
  INK = [0.023, 0.066, 0.102],
  TEAL = [0.04, 0.48, 0.56];
const CLICK = TUNE.ultimate.click,
  END = TUNE.ultimate.duration,
  ARRIVAL = TUNE.ultimate.strokes.at(-1).end;
const pigments = new WeakMap();

// Load the program at the unlock, not on the first contact frame.
export function prepareWings(r) {
  if (!r?.gl || pigments.has(r)) return;
  pigments.set(r, { p: program(r.gl, vertex, fragment, 'huadie'), b: new Batch(32000) });
}

// Each of the four lobes has its own silhouette, including the trailing swallowtail.
// Sample the edges once. A section in flight rolls, cups and lags with distance to its hinge.
const tops = [
  [0.045, 0.21],
  [0.19, 0.5],
  [0.43, 0.71],
  [0.78, 0.89],
  [1.08, 0.96],
  [1.06, 0.83],
  [1, 0.69],
  [0.97, 0.55],
  [0.88, 0.42],
  [0.81, 0.27],
  [0.68, 0.15],
  [0.49, 0.06],
  [0.28, 0],
  [0.075, -0.044],
];
const tails = [
  [0.04, 0.057],
  [0.29, 0.16],
  [0.59, 0.13],
  [0.72, 0.08],
  [0.8, -0.026],
  [0.766, -0.16],
  [0.72, -0.275],
  [0.66, -0.38],
  [0.55, -0.51],
  [0.49, -0.84],
  [0.396, -0.595],
  [0.266, -0.56],
  [0.14, -0.49],
  [0.04, -0.32],
  [0.022, -0.084],
];
function sample(outline, f) {
  const h = f * (outline.length - 1),
    n = Math.floor(h),
    k = h - n;
  const p = (off) => outline[clamp(n + off, 0, outline.length - 1)];
  const spline = (a, b, c, d) => b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)));
  return [0, 1].map((i) => spline(p(-1)[i], p(0)[i], p(1)[i], p(2)[i]));
}
function border(outline, count) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const q = i / count,
      [x, y] = sample(outline, q);
    const s = 1 - 0.018 * Math.sin(PI * 11 * q) ** 2 * smooth(0.3, 0.55, q);
    return [x * s, y * s, q];
  });
}
const close = [border(tops, 64), border(tails, 64)];
const far = [border(tops, 8), border(tails, 9)];

function wingPair(b, x, y, radius, flap, pitch, color, alpha, detailed = false, ink = 0, wave = 0) {
  if (alpha <= 0.005 || radius < 0.1) return;
  const co = Math.cos(pitch),
    si = Math.sin(pitch);
  const rings = detailed ? 4 : 1;
  const tint = [...color, alpha];
  for (const side of [-1, 1])
    for (const lobe of [1, 0]) {
      const rim = (detailed ? close : far)[lobe];
      const kind = detailed ? lobe : 5;
      const point = ([u, v, q], k) => {
        const r = k / rings,
          d = r * u;
        const angle = 0.55 + (detailed ? 0.47 : 0.69) * Math.sin(flap - d * 0.64 - lobe * 0.38);
        const z = d * Math.sin(angle) + 0.065 * r * Math.sin(PI * q);
        const width = side * d * Math.cos(angle),
          height = r * v + 0.09 * z;
        const s = radius / (1 - 0.18 * z);
        return [
          x + (width * co - height * si) * s,
          y + (width * si + height * co) * s,
          0.56 + z * 0.38 + 0.2 * r,
          ink,
          r,
          q,
        ];
      };
      const add = (pt) => b.v(pt[0], pt[1], pt[2], pt[3], pt[4], pt[5], tint, kind, wave);
      for (let k = 1; k <= rings; k++) {
        let v0 = point(rim[0], k - 1),
          v1 = point(rim[0], k);
        for (let i = 1; i < rim.length; i++) {
          const v2 = point(rim[i], k),
            v3 = point(rim[i], k - 1);
          add(v0);
          add(v1);
          add(v2);
          if (k > 1) {
            add(v0);
            add(v2);
            add(v3);
          }
          v0 = v3;
          v1 = v2;
        }
      }
    }
  b.quad(x, y + radius * 0.035, 0.07 * radius, 0.68 * radius, pitch, [...INK, alpha], 7, 0);
  if (detailed) {
    b.quad(x, y + radius * 0.08, 0.028 * radius, 0.44 * radius, pitch, [...IVORY, alpha], 7, 0);
    for (const s of [-1, 1])
      brush(
        b,
        [x, y + radius * 0.25],
        [x + s * radius * 0.21, y + radius * 0.55],
        -s * radius * 0.04,
        2.6,
        GOLD,
        alpha,
      );
  }
}

// Tapered strip following a quadratic bow, with independent wet edge and dry gold core.
function brush(b, a, z, bow, width, color, opacity, head = 1, seed = 0, solid = 0) {
  if (opacity <= 0.005 || head <= 0) return;
  const dx = z[0] - a[0],
    dy = z[1] - a[1],
    len = hyp(dx, dy);
  if (len < 0.01) return;
  const nx = -dy / len,
    ny = dx / len,
    tint = [...color, clamp(opacity)];
  const steps = 30;
  const add = (k, side) => {
    const f = k / steps,
      u = f * head;
    const offset = bow * 4 * u * (1 - u) + width * side;
    b.v(a[0] + u * dx + nx * offset, a[1] + u * dy + ny * offset, 1, seed, f, side, tint, 3, solid);
  };
  for (let i = 0; i < steps; i++) {
    add(i, -1);
    add(i + 1, -1);
    add(i + 1, 1);
    add(i, -1);
    add(i + 1, 1);
    add(i, 1);
  }
}
function star(b, [x, y], r, power) {
  const a = clamp(power);
  if (a <= 0.01) return;
  b.quad(x, y, r * 2.4, r * 2.4, 0, [...GOLD, a * 0.54], 4, 0);
  for (const angle of [0, PI * 0.5, 0.59, 2.21]) {
    const u = r * (angle === 0 ? 1.3 : angle === PI * 0.5 ? 0.51 : 0.23);
    b.quad(x, y, u * 2, 7, angle, [...IVORY, a], 7, 0);
  }
}

function bodyOpacity(path, t) {
  return (1 - smooth(path.end - 0.093, path.end + 0.035, t)) * smooth(path.start, path.start + 0.067, t);
}

function silhouette(b, x, y, f, frame, alpha, solid, roll) {
  const fr = frameOf('hero', frame);
  if (!fr || alpha <= 0.01) return;
  const c = Math.cos(roll),
    s = Math.sin(roll);
  stamp(
    b,
    'hero',
    frame,
    (px, py) => {
      const q = f * (px - fr.o[0]) * fr.s,
        r = (fr.o[1] - py) * fr.s - 82;
      return [x + c * q - s * r, y + s * q + c * r];
    },
    { solid, alpha },
  );
}

export class ButterflyInk {
  constructor(move) {
    this.move = move;
    prepareWings(move.g.r);
  }

  actors(b) {
    const m = this.move,
      p = m.g.player,
      t = m.t;
    if (t <= 0.1) p.rig.draw(b, 1 - smooth(0.01, 0.1, t));
    if (t >= ARRIVAL) p.rig.draw(b, smooth(ARRIVAL, ARRIVAL + 0.105, t));
    for (let i = 0; i < m.trails.length; i++) {
      const path = m.trails[i];
      if (t < path.start || t > path.end + 0.06) continue;
      const f = (i % 2 ? -1 : 1) * m.face;
      const roll = Math.atan2(path.b[1] - path.a[1], Math.abs(path.b[0] - path.a[0]) + 110) * f * 0.62;
      const pose = ['dash', 'airB', 'airC'][i];
      const a = bodyOpacity(path, t);
      for (let j = 2; j >= 0; j--) {
        const [x, y] = m.at(clamp(t - j * 0.038, path.start, path.end));
        silhouette(b, x, y, f, pose, a * [1, 0.24, 0.105][j], [null, TEAL, MINT][j], roll);
      }
    }
  }

  // Executed before the actors. The large wings are behind the enemy, not over their face.
  back(r, env) {
    const m = this.move,
      t = m.t,
      [x, y] = m.emblem,
      u = t - CLICK;
    const { b, p } = pigments.get(r);
    b.reset();
    const fade = smooth(0, 0.102, t) * (1 - smooth(0.06, 0.4, u));
    b.quad(
      x,
      y + 50,
      (r.halfW * 5) / r.cam.zoom,
      (r.halfH * 4) / r.cam.zoom,
      0,
      [0.035, 0.07, 0.12, 0.97 * fade],
      2,
      t,
    );
    const size = lerp(42, 244, 1 - (1 - smooth(0.32, ARRIVAL + 0.08, t)) ** 2);
    const open = smooth(0.31, ARRIVAL - 0.14, t) * (1 - smooth(-0.06, 0.045, u));
    b.quad(x, y, 1150, 860, 0, [...TEAL, 0.13 * fade], 4, 0);
    b.quad(x, y, 710, 710, -0.15 + t * 0.25, [...GOLD, open * 0.52], 6, t);
    wingPair(
      b,
      x,
      y,
      size,
      -0.84 + (1 - smooth(0.6, ARRIVAL + 0.09, t)) * 3.9,
      0,
      MINT,
      open * 0.86,
      true,
      0,
      clamp((t - 0.89) / (CLICK - 0.89)),
    );
    r.tris(b, env, -9999, p);
    // The paper pass uses the alpha channel as its silhouette mask. Keep all
    // colour but clear coverage before drawing actors. Fog must not turn into ink.
    const gl = r.gl;
    gl.colorMask(false, false, false, true);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.colorMask(true, true, true, true);
  }

  // Last pass, after the existing paper / ink grade.
  over(r, env) {
    const m = this.move,
      t = m.t,
      u = t - CLICK,
      [x, y] = m.centre;
    const { b, p } = pigments.get(r);
    b.reset();
    const life = 1 - smooth(0.19, END - CLICK, u),
      ink = smooth(-0.065, 0.02, u) * (1 - smooth(0.125, 0.32, u));
    if (ink > 0) {
      wingPair(b, ...m.emblem, 244 + 254 * Math.max(0, u), -1.3 + u * 6, 0.02, INK, ink * 0.54, true, 1, 0.93);
    }
    for (const s of m.retired) brush(b, s.a, s.b, 0, 3, GOLD, 0.57 * life);
    for (let i = 0; i < m.trails.length; i++) {
      const s = m.trails[i],
        head = m.progressOn(s);
      if (!head) continue;
      const k = t - s.end,
        fade = 1 - smooth(-0.018, 0.19, k);
      const bow = (i % 2 ? -1 : 1) * m.face;
      const e = (1 - smooth(-0.078, 0.14, u)) * (0.33 + 0.36 * smooth(ARRIVAL - 0.14, ARRIVAL + 0.12, t));
      brush(b, s.a, s.b, 0, 7, GOLD, e, head, 20 + i);
      if (fade > 0) {
        brush(b, s.a, s.b, bow * 18, 50, TEAL, fade * 0.79, head, i + 1);
        brush(b, s.a, s.b, 0, 18, IVORY, fade, head, i + 3);
        brush(b, s.a, s.b, bow * 32, 3.5, MINT, fade, head, i + 5);
        const contact = 1 - smooth(0, 0.123, Math.abs(t - s.at));
        star(b, s.point, 111, contact);
      }
      if (u > -0.02 && (i === 1 || i === 2)) {
        const expand = 1.8 * smooth(-0.02, 0.06, u);
        const a = [lerp(s.a[0], x, -expand), lerp(s.a[1], y, -expand)];
        const z = [lerp(s.b[0], x, -expand), lerp(s.b[1], y, -expand)];
        brush(b, a, z, bow * 5, 17, INK, ink * 0.74, 1, 30 + i, 1);
        brush(b, a, z, 0, 4, CINNABAR, ink, 1, 10 + i, 1);
      }
    }
    // Let the small lead butterfly take over in the turns. During a slow
    // crossing leave the face, sword hand and red sash easy to read.
    const body = m.trails.reduce((visible, path) => visible + bodyOpacity(path, t), 0);
    if (t < ARRIVAL + 0.09) {
      const [fx, fy] = m.at(t);
      const a = 1 - smooth(ARRIVAL - 0.065, ARRIVAL + 0.09, t);
      b.quad(fx, fy, 120, 120, 0, [...IVORY, (0.48 - 0.3 * body) * a], 4, 0);
      wingPair(b, fx, fy + 7, 29, t * 16, 0.15 * m.face, MINT, (0.86 - 0.77 * body) * a, true, 0, 0.76);
    }
    this.swarm(b, life, ink, body);
    if (t > ARRIVAL + 0.035) {
      const [hx, hy] = m.g.player.rig.j.tip;
      const power = smooth(ARRIVAL + 0.035, CLICK, t) * (1 - smooth(0.008, 0.13, u));
      star(b, [hx, hy], 76, power);
    }
    if (u >= 0) {
      const r0 = 90 + 820 * (1 - Math.exp(-9 * u));
      const h = 1 - smooth(0.045, 0.28, u);
      b.quad(x, y, r0 * 2.1, r0 * 1.75, 0.1, [...INK, h * 0.81], 6, 2.2);
      const dir = m.face,
        rise = 175;
      brush(b, [x - dir * 1100, y - rise], [x + dir * 1100, y + rise], 0, 46, INK, h, 1, 7, 1);
      brush(b, [x - dir * 1150, y - rise * 1.045], [x + dir * 1150, y + rise * 1.045], 0, 9, CINNABAR, h, 1, 3, 1);
      star(b, [x, y], 118, h * 0.75);
    }
    r.tris(b, env, -9999, p);
  }
  swarm(b, life, ink, body) {
    const m = this.move,
      [x, y] = m.centre,
      t = m.t,
      u = t - CLICK;
    const gather = smooth(ARRIVAL - 0.26, CLICK - 0.068, t);
    const [leadX, leadY] = m.at(t);
    for (let i = 0; i < 62; i++) {
      const q = hash(i + 93),
        h = hash(3 * i + 27),
        j = hash(i + 678);
      const side = i % 2 === 0 ? -1 : 1;
      const k = i % 3 === 0 ? 1 : 0;
      const a = TAU * h;
      const delay = 0.37 * q;
      const t0 = Math.max(0, t - delay);
      const launch = smooth(0, 0.26, t);
      const [xx, yy] = m.at(t0);
      const [ax, ay] = m.at(t0 - 0.009);
      const radius = 8 + q * 96;
      let px = xx + Math.cos(a + t * 7) * radius * launch;
      let py = yy + Math.sin(a + t * 7) * radius * launch;
      const edge = sample(k ? tails : tops, h);
      const sx = m.emblem[0] + side * edge[0] * (190 + 127 * q);
      const sy = m.emblem[1] + edge[1] * (190 + 127 * q);
      px = lerp(px, sx, gather);
      py = lerp(py, sy, gather);
      let angle = (Math.atan2(yy - ay, Math.abs(xx - ax) + 0.1) * 0.54 - Math.sign(xx - ax) * 0.45) * (1 - gather);
      angle += (0.55 * Math.sin(j * 24 + t * 4) + side * 0.45) * gather;
      if (u > 0) {
        const vel = 270 + j * 1070;
        const travel = (vel * (1 - Math.exp(-3.2 * u))) / 3.2;
        px += travel * (side * (0.23 + edge[0]) + 0.38 * Math.cos(a));
        py += travel * (edge[1] + 0.13) - 210 * u * u;
        angle += side * u * 4;
      }
      const depth = 4 + j * j * 16 + Math.max(0, u) * 19;
      const space = 1 - 0.93 * body * (1 - smooth(42, 112, hyp(px - leadX, py - leadY)));
      const appear = smooth(0, 0.092, t - q * 0.054) * life * (0.64 + 0.36 * h) * space;
      const color = ink > 0.36 ? (i % 8 === 0 ? CINNABAR : INK) : [MINT, IVORY, TEAL, GOLD, MINT][i % 5];
      if (i % 3 === 0) b.quad(px, py, depth * 4, depth * 4, 0, [...color, 0.19 * appear], 4, 0);
      wingPair(b, px, py, depth, TAU * h + t * (11 + q * 10), angle, color, appear);
    }

    // Short, deterministic sparks follow the moving cut. The impact has one falling ink burst.
    for (let i = 0; i < 90; i++) {
      const h = hash(i + 11),
        a = TAU * hash(i + 280),
        j = hash(i + 502);
      const rate = u > 0 ? u : (t + 0.28 * h) % 0.28;
      const [ox, oy] = u > 0 ? [x, y] : m.at(Math.max(0, t - rate));
      const d = (u > 0 ? 1650 : 460) * (0.23 + j) * rate;
      const l = u > 0 ? 10 + 36 * h : 3 + 11 * h;
      const alpha =
        u > 0 ? life : smooth(0, 0.12, t) * (1 - smooth(ARRIVAL - 0.1, ARRIVAL + 0.1, t)) * (1 - rate / 0.28);
      b.quad(
        ox + Math.cos(a) * d,
        oy + Math.sin(a) * d - 318 * rate * rate,
        l,
        1.5 + j * 2.6,
        a,
        [...(ink > 0.1 ? (i % 6 ? INK : CINNABAR) : h > 0.5 ? IVORY : GOLD), alpha],
        7,
        0,
      );
    }
  }
}
