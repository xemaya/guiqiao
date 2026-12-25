import { Batch } from '../batch.js';
import { react, recoilAt } from './wing-impact.js';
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
  [LIGHT, RETURN, HEAVY] = TUNE.ultimate.strokes,
  ARRIVAL = HEAVY.end,
  STRIKE = HEAVY.start,
  CHARGE = TUNE.ultimate.charge,
  PAPER = TUNE.ultimate.paper,
  AFTER = END - CLICK;
const pigments = new WeakMap();

function bindInk(r, p, guard, water, pass, t) {
  // Sampling a blank texture is safe during a late chapter load. Never
  // sample the previous scene as a brush, even when a resource is missing.
  p.use({
    uActors: r.sc.tex,
    uBristles: r.tex.blade_ink?.tex || r.cast('empty'),
    uSplash: r.tex.break_ink?.tex || r.cast('empty'),
    uGuard: guard ? [...guard, 123, 96] : [0, 0, 0, 0],
    uLake: [water ?? -9999, pass, t],
  });
}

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

function wingPair(b, x, y, radius, flap, pitch, color, alpha, detailed = false, ink = 0, wave = 0, rush = 0) {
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
        // Fold both front and hind wings on their hinges. The tips lag the roots.
        const angle = detailed
          ? 1.506 - 1.445 * smooth(0.0, 0.91, flap - (d * 0.105 + lobe * 0.046) * Math.sin(flap * PI))
          : 0.55 + 0.69 * Math.sin(flap - d * 0.64 - lobe * 0.38);
        const z = d * Math.sin(angle) + 0.065 * r * Math.sin(PI * q);
        const width = side * d * Math.cos(angle) - rush * (0.84 * d * d + Math.abs(v) * r * 0.63);
        const height = (r * v + 0.09 * z) * (1 - 0.49 * Math.abs(rush));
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
  if (detailed && Math.abs(rush) < 0.08) {
    b.quad(x, y + radius * 0.08, 0.028 * radius, 0.44 * radius, pitch, [...IVORY, alpha], 7, 0);
    for (const s of [-1, 1])
      brush(
        b,
        [x, y + radius * 0.25],
        [x + s * radius * 0.21 * flap, y + radius * 0.55],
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
// A bristle plate on a curved ribbon. Reveal the wet end as the hand
// moves. The pressure varies across the stroke, never a constant-width bar.
function paint(b, a, z, diameter, color, alpha, row, head = 1, shine = 1.3, bow = 0, reverse = false) {
  const dx = z[0] - a[0],
    dy = z[1] - a[1],
    len = hyp(dx, dy);
  if (len < 1 || head < 0.002 || alpha < 0.002) return;
  const nx = -dy / len,
    ny = dx / len,
    steps = 36,
    tint = [...color, alpha];
  const point = (i, side) => {
    const at = i / steps,
      u = at * head;
    const tip = 4 * u * (1 - u);
    const weight = (0.32 + 0.72 * tip) * (0.86 + 0.15 * Math.sin(5.2 * u + 0.48 * row));
    const trail = bow * 4 * (u - 0.5) * (u - 0.5);
    const center = [0.17, 0.32, 0.4, 0.17][row];
    const r = diameter * 0.5 * weight * (side - center) + trail;
    b.v(
      a[0] + u * dx + nx * r,
      a[1] + u * dy + ny * r,
      center,
      0,
      reverse ? 1 - at : at,
      side,
      tint,
      12 + row,
      reverse ? 1 - shine : shine,
    );
  };
  for (let i = 0; i < steps; i++) {
    point(i, -1);
    point(i + 1, -1);
    point(i + 1, 1);
    point(i, -1);
    point(i + 1, 1);
    point(i, 1);
  }
}

// Widen a travelling brush in its own coordinates. Near and far strokes
// share the same nib so the diagonal scores turn into wet ink on release.
function swath(b, a, z, width, colour, opacity, kind, seed = 0) {
  const dx = z[0] - a[0],
    dy = z[1] - a[1];
  if (opacity <= 0.003 || width <= 0) return;
  b.quad(
    (a[0] + z[0]) * 0.5,
    (a[1] + z[1]) * 0.5,
    hyp(dx, dy),
    width * 2,
    Math.atan2(dy, dx),
    [...colour, opacity],
    kind,
    0,
    seed,
  );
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

// A complete painted key pose, pinned at the feet. Cloth trails from the
// source mesh weights and settles during the two holds.
function pose(b, frame, x, y, f, alpha = 1, tilt = 0, wind = 0, solid = null) {
  const fr = frameOf('hero', frame);
  if (alpha <= 0.005) return;
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  stamp(
    b,
    'hero',
    frame,
    (u, v, w) => {
      const dx = (u - fr.o[0]) * fr.s;
      const h = (fr.o[1] - v) * fr.s;
      // These three planted paintings have a trailing blade near the sash.
      // Suppress cloth lag on the blade and the mesh cells touching its edge.
      const bladeY = frame === 'skid' ? 39 + 0.48 * (dx + 136) : frame === 'glide' ? 73 : frame === 'land' ? 56 : null;
      const cloth = bladeY === null ? 1 : smooth(21, 43, Math.abs(h - bladeY));
      const a = dx - w * cloth * wind;
      return [x + f * (a * c - (h - 74) * s), y + 74 + (h - 74) * c + a * s];
    },
    { alpha, solid },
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
      t = m.displayTime,
      f = m.face;
    const [x, y] = m.at(t);
    if (t < LIGHT.start) {
      p.rig.sheet(b, p.rig.fr, p.rig.m, 1 - smooth(LIGHT.start - 0.043, LIGHT.start, t));
      return;
    }
    if (t >= ARRIVAL) {
      const rig = p.rig;
      if (rig.fr === 'sh1') {
        const fr = rig.frame(),
          close = smooth(ARRIVAL + 0.069, PAPER - 0.01, t);
        // The gloved hand drives the guard to the fixed brass collar. Use the
        // original hero.sh1 joint coordinates rather than the scabbard tip.
        stamp(b, 'hero', 'sh1', (px, py, w) => {
          const dx = (px - fr.o[0]) * fr.s,
            dy = (fr.o[1] - py) * fr.s;
          const grip = smooth(-26, 5, dx) * (1 - smooth(19, 45, dx)) * smooth(39, 56, dy) * (1 - smooth(71, 92, dy));
          return rig.to(fr, rig.m, px + (12 * grip * close) / fr.s, py + (2.4 * grip * close) / fr.s, w);
        });
      } else rig.sheet(b, rig.fr, rig.m, smooth(ARRIVAL - 0.017, ARRIVAL + 0.039, t));
      return;
    }
    if (t >= STRIKE) return;
    // Reverse on the same track, without an overhead transition. The sword,
    // body and afterimages face the actual direction of each pass.
    for (let i = 0; i < 2; i++) {
      const s = m.trails[i],
        d = Math.sign(s.b[0] - s.a[0]);
      if (t < s.start || t > s.end) continue;
      const poseName = i ? 'airC' : 'dash';
      for (let j = 2; j >= 0; j--) {
        const [u, v] = m.at(Math.max(s.start, t - j * 0.018));
        const fade = j ? smooth(s.start, s.start + 0.042, t) * (1 - smooth(s.end - 0.03, s.end, t)) : 1;
        // Align both painted blade tips to the single world-space cut.
        pose(b, poseName, u, v - (i ? 95 : 92), d, [1, 0.245, 0.105][j] * fade, 0, 23, j ? TEAL : null);
      }
      return;
    }
    const out = t < RETURN.start;
    const end = out ? LIGHT.end : RETURN.end;
    const turn = out ? TUNE.ultimate.turn : CHARGE;
    const d = out ? f : -f;
    const base = m.target.y;
    const plant = smooth(end, end + 0.061, t);
    const settle = smooth(end, turn, t);
    if (!out && t >= CHARGE + 0.055) {
      const wind = smooth(STRIKE - 0.05, STRIKE, t);
      pose(b, 'land', x - 8 * f * wind, base, f, 1 - smooth(STRIKE - 0.016, STRIKE, t), 0.043 * wind, 8 + 18 * wind);
    } else if (out && t >= turn + 0.05) {
      const spring = smooth(turn + 0.05, RETURN.start, t);
      pose(b, 'land', x, base + spring * 6, -f, 1, 0, -10 + 23 * spring);
    } else {
      // The step ends at a fixed pin. A little weight settles into the bent
      // knee and the silk streams on. The rest of the pose holds until turn.
      const fall = (1 - plant) * Math.max(0, y - base - 105);
      const windup = smooth(turn, turn + 0.05, t);
      pose(
        b,
        out ? 'skid' : 'glide',
        x,
        base + fall,
        d,
        1,
        0.038 * (1 - plant) + windup * 0.046,
        24 - 21 * settle + 7 * windup,
      );
    }
  }

  recoil(b, e, first) {
    react(this, b, e, first);
  }

  back(r, env) {
    const m = this.move,
      t = m.displayTime,
      u = t - CLICK,
      [x, y] = m.emblem,
      f = m.face;
    const { b, p } = pigments.get(r);
    b.reset();
    const night = smooth(0, 0.115, t) * (1 - smooth(0.018, 0.254, u));
    const opening = smooth(CHARGE + 0.031, STRIKE - 0.077, t);
    const compress = smooth(STRIKE - 0.05, STRIKE, t);
    const sweep = smooth(STRIKE - 0.009, ARRIVAL + 0.065, t);
    const rush = smooth(STRIKE, STRIKE + 0.089, t);
    const light = smooth(CHARGE + 0.045, CHARGE + 0.188, t) * (1 - smooth(ARRIVAL + 0.012, ARRIVAL + 0.133, t));
    const lake = env.water ?? -9999;
    b.quad(
      r.cam.x,
      r.cam.y,
      (4 * r.halfW) / r.cam.zoom,
      (4 * r.halfH) / r.cam.zoom,
      0,
      [0.04, 0.08, 0.13, 0.978 * night],
      2,
      t,
    );
    if (light > 0) {
      const bodyX = lerp(x, m.centre[0] + f * 685, sweep);
      const bodyY = lerp(y, m.centre[1], rush);
      const radius = lerp(91, 258, Math.sqrt(opening)) * (1 - 0.1 * compress + 0.12 * rush);
      const fold = opening * (1 - 0.12 * compress - 0.3 * rush);
      b.quad(bodyX, bodyY + 37, 1020, 797, 0, [...TEAL, light * 0.19], 4, 0);
      if (rush > 0) {
        // The tip crosses the target first. Tension then pulls the veins and tails after it.
        wingPair(
          b,
          bodyX - f * 122 * rush,
          bodyY,
          radius * 0.98,
          fold,
          0.03 * f,
          MINT,
          light * 0.32 * rush,
          true,
          0,
          0.68,
          f * rush,
        );
        swath(
          b,
          [bodyX - f * (440 + 620 * rush), bodyY],
          [bodyX + f * 90, bodyY],
          173,
          TEAL,
          0.92 * rush * light,
          9,
          0.24,
        );
      }
      wingPair(
        b,
        bodyX,
        bodyY,
        radius,
        fold,
        -f * 0.053 * rush,
        MINT,
        light * 0.98,
        true,
        0,
        smooth(CHARGE + 0.081, STRIKE, t),
        f * rush,
      );
    }
    bindInk(r, p, null, lake, -1, t);
    r.tris(b, env, -9999, p);
    // Reflect a single wet stroke, never three stacked tracks.
    if (lake > -9000 && t < PAPER) {
      const i = t >= STRIKE ? 2 : t >= RETURN.start ? 1 : 0,
        s = m.trails[i];
      paint(b, s.a, s.b, i === 2 ? 74 : 49, MINT, 0.86, i ? 1 : 0, smooth(s.start, s.end, t), 1.3, 0);
      p.use({ uLake: [lake, 1, t] });
      r.tris(b, env, -9999, p);
    }
    // Only actor coverage belongs in the paper mask.
    const gl = r.gl;
    gl.colorMask(false, false, false, true);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.colorMask(true, true, true, true);
  }

  over(r, env) {
    const m = this.move,
      t = m.displayTime,
      age = t - CLICK;
    const { b, p } = pigments.get(r);
    b.reset();
    if (t < PAPER) {
      for (const [i, s] of m.trails.entries()) {
        if (i === 2 || t <= s.start) continue;
        const head = smooth(s.start, s.end, t),
          hit = 1 - smooth(0.005, 0.061, Math.abs(t - s.at));
        const dim =
          1 - 0.77 * smooth(STRIKE - 0.03, STRIKE + 0.046, t) * (1 - smooth(ARRIVAL + 0.05, ARRIVAL + 0.14, t));
        const color = i === 0 ? MINT : IVORY;
        const tail = 1 - smooth(s.end - 0.01, s.end + 0.085, t);
        const next = m.trails[i + 1];
        const still = 1 - smooth(next.start, next.end, t);
        if (still <= 0.002) continue;
        const slow = smooth(s.end, ARRIVAL + 0.22, t);
        const shine = lerp(1.12, 0.39, smooth(s.end, next.start, t));
        const width = (i ? 55 : 47) + 22 * tail + 14 * hit - 7 * slow;
        paint(
          b,
          s.a,
          s.b,
          width,
          color,
          (0.82 + 0.18 * tail) * dim * still,
          i,
          head,
          t < s.end ? head + 0.12 : shine,
          (i ? 1 : -1) * 3,
        );
        if (tail > 0.01) paint(b, s.a, s.b, 24, IVORY, 0.72 * tail, i, head, 0.45, (i ? -1 : 1) * 4, true);
        if (hit > 0.01) star(b, m.centre, 57, 0.86 * hit);
      }
      if (t >= CHARGE && t < STRIKE) this.gather(b, t);
      if (t >= STRIKE && t < ARRIVAL + 0.19) this.surge(r, b, t);
      if (t > ARRIVAL + 0.044) this.scabbard(r, b, t);
    } else if (age < 0) {
      // The three passes tighten into one torn white score.
      const [a, z] = this.longLine(m.trails[2], 786);
      paint(b, a, z, 21, IVORY, 0.99, 3, 1, 1.4, 8);
    } else this.breakInk(b, age);
    const guard =
      t >= ARRIVAL
        ? m.exit
        : (t > LIGHT.end && t < RETURN.start) || (t > RETURN.end && t < STRIKE)
          ? [m.at(t)[0], m.target.y + 82]
          : null;
    bindInk(r, p, guard, env.water, 0, t);
    r.tris(b, env, -9999, p);
  }

  longLine(s, extent) {
    const [x, y] = this.move.centre;
    const dx = s.b[0] - s.a[0],
      dy = s.b[1] - s.a[1],
      d = extent / hyp(dx, dy);
    return [
      [x - dx * d, y - dy * d],
      [x + dx * d, y + dy * d],
    ];
  }

  surge(r, b, t) {
    const m = this.move,
      [x, y] = m.centre,
      f = m.face;
    const travel = smooth(STRIKE, ARRIVAL + 0.016, t);
    const ramp = smooth(STRIKE, STRIKE + 0.046, t),
      life = 1 - smooth(ARRIVAL + 0.012, ARRIVAL + 0.172, t);
    const head = x + f * lerp(-284, 685, travel),
      edge = x - f * ((1.29 * r.halfW) / r.cam.zoom);
    const width = 12 + 106 * ramp * life;
    swath(b, [edge, y], [head, y], width, [0.27, 0.89, 0.86], 0.89 * life, 9, 0.28);
    swath(b, [edge, y + 6], [head + f * 28, y - 6], width * 0.49, [0.77, 1, 0.96], 0.94 * life, 9, 3.7);
    paint(b, [edge, y], [head + f * 31, y], 155 * ramp + 11, [0.48, 1, 0.94], 0.83 * life, 0, 1, 0.71, 16);
    paint(b, [edge, y - 12], [head + f * 74, y + 4], 55 * ramp + 18, IVORY, 0.93 * life, 1, 1, 0.86, -10);
    for (let i = 0; i < 7; i++) {
      const v = hash(i + 65),
        side = i % 2 === 0 ? 1 : -1;
      const h = width * v * side;
      brush(
        b,
        [edge + h, y + h],
        [head - f * 80 * v, y + h * 0.14],
        side * 21,
        2 + 3 * v,
        i % 3 ? MINT : GOLD,
        0.76 * life * ramp,
        1,
        i + 1,
      );
    }
    // Two families of small wings peel off the large hinge in its wake.
    for (let i = 0; i < 42; i++) {
      const k = hash(i + 205),
        j = hash(i + 92),
        a = hash(i + 783);
      const u = smooth(STRIKE + 0.045 * j, ARRIVAL + 0.124 + 0.042 * j, t);
      const px = x + f * lerp(-249 - 245 * a, 310 + k * 672, 1 - (1 - u) ** 2);
      const py = y + (i % 2 ? 1 : -1) * (18 + j * 172) * (0.35 + 0.72 * Math.sin(u * PI)) + (k - 0.5) * 32;
      const alpha = smooth(0, 0.1, u) * (1 - smooth(0.56, 0.99, u)) * (0.53 + 0.42 * k);
      wingPair(
        b,
        px,
        py,
        6 + 13 * j,
        t * 23 + 8 * k,
        f * (1.36 + a * 0.29),
        i % 6 === 0 ? GOLD : i % 3 ? MINT : IVORY,
        alpha,
      );
    }
  }

  scabbard(r, b, t) {
    const m = this.move,
      rig = m.g.player.rig;
    const fr = rig.frame();
    const [x, y] = rig.fr === 'sh1' ? rig.to(fr, rig.m, fr.o[0] + 42 / fr.s, fr.o[1] - 54 / fr.s) : rig.j.tip;
    const align = smooth(ARRIVAL + 0.052, PAPER - 0.065, t);
    const glint = smooth(PAPER - 0.111, PAPER - 0.066, t) * (1 - smooth(PAPER - 0.051, PAPER - 0.002, t));
    const [a, z] = this.longLine(m.trails[2], 308);
    const pull = smooth(ARRIVAL + 0.135, PAPER, t);
    paint(b, a, z, 54 - 13 * pull, IVORY, 0.69 * align, 1, 1, 1 - 0.58 * pull, 18);
    paint(b, a, z, 26, MINT, 0.49 * align, 0, 1, 0.76 - 0.24 * pull, -13, true);
    const [cx, cy] = m.centre;
    b.quad(cx, cy, 131, 66, 0.04, [1, 0.84, 0.44, (0.4 + pull * 0.22) * align], 4, 0);
    for (let i = 0; i < 12; i++) {
      const k = hash(i + 99),
        h = hash(i + 499);
      const r = (13 + 130 * k) * (1 - 0.48 * pull),
        a = TAU * h;
      b.quad(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.5, 5 + 14 * k, 2 + k, a, [...IVORY, 0.96 * align], 7, 0);
    }
    // The source is the brass mouth. The falloff is soft and local even
    // when the glint reaches its maximum, never a full-width guide line.
    b.quad(x, y, 112 + 319 * glint, 89 + 60 * glint, -0.105, [0.57, 0.94, 1, align * (0.58 + 0.4 * glint)], 16, 0);
    b.quad(x, y, 117, 102, 0.57, [1, 0.84, 0.46, glint * 0.8], 16, 0);
    b.quad(x, y, 39, 34, 0, [1, 0.95, 0.73, align], 4, 0);
  }

  gather(b, t) {
    const m = this.move,
      [x, y] = m.emblem;
    const open = smooth(CHARGE, STRIKE - 0.038, t);
    for (let i = 0; i < 38; i++) {
      const q = hash(i + 11),
        side = i % 2 === 0 ? 1 : -1;
      const a = hash(i + 106) * TAU;
      const u = smooth(CHARGE + q * 0.08, STRIKE - 0.006 - 0.052 * hash(i + 72), t);
      const edge = sample(i % 3 ? tops : tails, hash(i + 64));
      const fromX = x + side * (300 + 370 * q);
      const fromY = y + Math.sin(a) * (210 + 180 * q);
      const dx = lerp(fromX, x + side * edge[0] * 175, u);
      const dy = lerp(fromY, y + edge[1] * 183, u) + Math.sin(PI * u) * Math.cos(a) * 61;
      const alpha = smooth(0, 0.12, u) * (1 - smooth(0.46, 1, u)) * (1 - open * 0.3);
      wingPair(b, dx, dy, 6 + q * 12, t * (23 + q * 6) + a, side * (0.4 - 0.69 * u), i % 5 === 1 ? GOLD : MINT, alpha);
    }
  }

  breakInk(b, u) {
    const m = this.move,
      [x, y] = m.centre;
    const blast = smooth(-0.014, 0.054, u),
      life = 1 - smooth(0.068, 0.218, u);
    const gain = 0.47 + 0.74 * (1 - Math.exp(-20 * u));
    const [a, z] = this.longLine(m.trails[2], 966 * gain);
    const width = 100 * (0.38 + 0.76 * blast) * (1 - 0.62 * smooth(0.023, 0.115, u));
    swath(b, a, z, width * 0.66, INK, 0.85 * life, 10, 3);
    paint(b, a, z, width * 1.4, CINNABAR, life, 2, 1, 0.75, -8);
    paint(b, a, z, width * 0.73, CINNABAR, 0.67 * life, 2, 1, 0.75, 6, true);
    const diam = 116 + 1130 * (1 - Math.exp(-12.4 * u));
    b.quad(x, y, diam, diam * 0.88, -0.24 + 0.8 * u, [...INK, 0.91 * life], 6, 1.74);
    b.quad(x, y, diam * 0.77, diam * 0.86, 0.35 + u, [...CINNABAR, 0.48 * life], 6, 4.21);
    this.splash(b, u, 0);
    star(b, m.centre, 119, life * 0.87);
    if (u > 0.116) this.splash(b, u - 0.116, 1);
  }

  splash(b, u, color) {
    const m = this.move,
      [cx, cy] = m.centre,
      f = m.face;
    const burst = 1 - Math.exp(-21 * u),
      weight = recoilAt(0.146);
    const x = cx + (color ? f * (40 * weight.step + 33 * weight.bend) : 0),
      y = cy - (color ? 13 : 0);
    const life = 1 - smooth(color ? 0.105 : 0.052, color ? 0.302 : 0.198, u);
    if (life <= 0) return;
    const entrance = color ? smooth(0, 0.039, u) : smooth(-0.016, 0.036, u);
    // Irregular clumps of ink escape along the stroke directions; fast
    // flecks peel away as the dense wash breaks apart.
    const peak = 1 - Math.exp(-23 * u);
    const spread = (color ? 331 : 239) * (0.37 + 0.65 * peak);
    b.quad(
      x + f * spread * 0.18,
      y + spread * 0.085,
      spread * f,
      spread * 0.79,
      0.18 * f,
      [...INK, 0.93 * life * entrance],
      17,
      u * 5,
      3,
    );
    if (color)
      b.quad(
        x - f * spread * 0.12,
        y - 7,
        -spread * f * 0.81,
        spread * 0.57,
        -0.1 * f,
        [...INK, 0.72 * life * entrance],
        17,
        u * 5.8,
        6,
      );
    for (let i = 0; i < (color ? 114 : 57); i++) {
      const h = hash(i + 409),
        q = hash(i + 32),
        v = hash(i + 87),
        a = TAU * hash(i + 180);
      const dir = Math.cos(a),
        rise = Math.sin(a);
      const distance = (12 + q * q * (color ? 169 : 307)) * burst + u * (98 + 281 * v);
      const width = (i % 17 === 0 ? 6 : 1.4) + v * v * (q < 0.35 ? 6 : 4.5);
      const px = x + distance * (dir + (color ? 0.19 * f : 0)),
        py = y + distance * rise * (color ? 0.69 : 0.97) - 668 * u * u;
      const c = color
        ? i % 4 === 0
          ? INK
          : i % 4 === 1
            ? [0.83, 0.16, 0.044]
            : [1, 0.78, 0.29]
        : i % 5 === 0
          ? CINNABAR
          : INK;
      const opacity = life * (0.76 + 0.24 * q) * entrance;
      b.quad(px, py, width * (1 + 2.08 * h * (1 - smooth(0.032, 0.164, u))), width, a, [...c, opacity], 11, 0, h * 9);
    }
    if (color) {
      for (let i = 0; i < 18; i++) {
        const q = hash(i + 164),
          a = hash(i + 67) * TAU;
        const distance = burst * (28 + q * 98) + u * 161;
        const px = x + Math.cos(a) * distance,
          py = y + Math.sin(a) * distance * 0.81 - 170 * u * u;
        b.quad(px, py, (15 + q * 16) * life, 2.8 + q * 3, a, [...GOLD, life * entrance], 7, 0);
        b.quad(px, py, 33, 33, 0, [1, 0.55, 0.13, 0.53 * life * entrance], 4, 0);
      }
    }
  }
}
