import { Batch, STRIDE } from '../batch.js';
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
  CHARGE = RETURN.end,
  AFTER = END - CLICK - TUNE.ultimate.hold;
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
        // Fold both front and hind wings on their hinges. The tips lag the roots.
        const angle = detailed
          ? 1.506 - 1.445 * smooth(0.0, 0.91, flap - (d * 0.105 + lobe * 0.046) * Math.sin(flap * PI))
          : 0.55 + 0.69 * Math.sin(flap - d * 0.64 - lobe * 0.38);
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
function filament(b, a, z, reach, halfWidth, colour, alpha, head = 1) {
  const dx = (z[0] - a[0]) * head,
    dy = (z[1] - a[1]) * head;
  if (head <= 0 || alpha <= 0.002) return;
  b.quad(
    a[0] + dx * 0.5,
    a[1] + dy * 0.5,
    hyp(dx, dy),
    reach * 2,
    Math.atan2(dy, dx),
    [...colour, alpha],
    8,
    halfWidth / reach,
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
      const a = (u - fr.o[0]) * fr.s - w * wind;
      const h = (fr.o[1] - v) * fr.s;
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
      p.rig.sheet(b, p.rig.fr, p.rig.m, smooth(ARRIVAL - 0.017, ARRIVAL + 0.039, t));
      return;
    }
    if (t >= STRIKE) return;
    for (let i = 0; i < 2; i++) {
      const s = m.trails[i],
        d = i ? -f : f;
      if (t < s.start || t > s.end) continue;
      for (let j = 2; j >= 0; j--) {
        const [u, v] = m.at(Math.max(s.start, t - j * 0.019));
        const fade = j ? smooth(s.start, s.start + 0.049, t) * (1 - smooth(s.end - 0.03, s.end, t)) : 1;
        // This pose has a pointed boot 23 units below the rig origin.
        // Give the boot room when the next cut starts just over a platform.
        const surface = m.g.level.floorAt(u, m.target.y + 8);
        const foot = surface === null ? v - 67 : Math.max(surface + 23, v - 67);
        pose(b, 'airB', u, foot, d, [1, 0.27, 0.1][j] * fade, -0.055, 22, j === 0 ? null : TEAL);
      }
      return;
    }
    if (t < RETURN.start) {
      const turn = smooth(LIGHT.end + 0.047, RETURN.start, t);
      if (turn < 0.52) pose(b, 'apex', x, y - 65, f, 1, 0.1 - turn * 0.24, 24 - 19 * turn);
      else pose(b, 'glide', x, y - 50, -f, 1, 0.14 * (1 - turn), -24 * (1 - turn));
      return;
    }
    const drop = smooth(CHARGE + 0.018, CHARGE + 0.168, t);
    if (drop < 0.72) {
      pose(b, 'apex', x, y - 64, -f, 1, -0.2 * drop, 24 * (1 - drop));
    } else {
      const wind = smooth(CHARGE + 0.12, STRIKE, t);
      pose(b, 'land', x - 8 * f * wind, y - 82, f, 1 - smooth(STRIKE - 0.025, STRIKE, t), 0.028 * wind, 6 + 12 * wind);
    }
  }

  // Rotate the opponent's submitted painting about its planted foot. The
  // collision model and the AI stay still for the duration of the impact.
  recoil(b, e, first) {
    const m = this.move,
      k = m.struck.get(e),
      u = m.displayTime - CLICK;
    if (!k || u < 0 || !e.rig) return;
    const bend = (1 - smooth(0.034, 0.276, u)) * (1 + 0.21 * Math.sin(36 * u)) * k;
    const pivot = e.x + m.face * Math.min(35, e.w * 0.8);
    const angle = -m.face * bend * 0.187,
      co = Math.cos(angle),
      si = Math.sin(angle);
    for (let i = first * STRIDE; i < b.n * STRIDE; i += STRIDE) {
      if (b.d[i + 10] < 16) continue;
      const dx = b.d[i] - pivot,
        dy = b.d[i + 1] - e.y;
      b.d[i] = pivot + co * dx - si * dy;
      b.d[i + 1] = e.y + si * dx + co * dy;
    }
  }

  back(r, env) {
    const m = this.move,
      t = m.displayTime,
      [x, y] = m.emblem;
    const { b, p } = pigments.get(r);
    b.reset();
    const night = smooth(0, 0.115, t) * (1 - smooth(0.045, AFTER, t - CLICK));
    const opening = smooth(CHARGE + 0.036, STRIKE - 0.072, t);
    const closing = smooth(STRIKE - 0.012, STRIKE + 0.058, t);
    const open = opening * (1 - closing);
    const light = smooth(CHARGE + 0.03, CHARGE + 0.151, t) * (1 - closing);
    b.quad(
      r.cam.x,
      r.cam.y,
      (4 * r.halfW) / r.cam.zoom,
      (4 * r.halfH) / r.cam.zoom,
      0,
      [0.04, 0.08, 0.13, 0.992 * night],
      2,
      t,
    );
    if (light > 0) {
      b.quad(x, y + 33, 1040, 830, 0, [...TEAL, light * 0.22], 4, 0);
      const radius = lerp(91, 259, Math.sqrt(opening)) * (1 - 0.38 * closing);
      wingPair(b, x, y, radius, open, 0, MINT, light * 0.97, true, 0, smooth(CHARGE + 0.105, STRIKE, t));
    }
    p.use({ uActors: r.sc.tex, uGuard: [0, 0, 0, 0] });
    r.tris(b, env, -9999, p);
    // The paper effect uses alpha to extract actors. Sky and wings leave no ink.
    const gl = r.gl;
    gl.colorMask(false, false, false, true);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.colorMask(true, true, true, true);
  }

  over(r, env) {
    const m = this.move,
      t = m.displayTime,
      [x, y] = m.centre;
    const u = t - CLICK,
      { b, p } = pigments.get(r);
    b.reset();
    // Two thin, persistent scores. No burst, camera shake or red telegraph.
    for (const s of m.trails.slice(0, 2)) {
      if (t <= s.start) continue;
      const head = smooth(s.start, s.end, t);
      const sliding = 1 - smooth(s.end - 0.01, s.end + 0.085, t);
      const dim = 1 - 0.85 * smooth(STRIKE - 0.012, STRIKE + 0.03, t) * (1 - smooth(ARRIVAL, ARRIVAL + 0.07, t));
      const energy = (0.78 + 0.22 * smooth(ARRIVAL + 0.09, CLICK, t)) * dim * (1 - smooth(-0.006, 0.015, u));
      const under = s === m.trails[0] ? MINT : IVORY;
      filament(b, s.a, s.b, 10, 0.49, under, energy, head);
      if (sliding > 0) {
        brush(b, s.a, s.b, 0, 20, TEAL, 0.64 * sliding, head, 3);
        star(b, m.centre, 32, 0.61 * (1 - smooth(0, 0.054, Math.abs(t - s.at))));
      }
    }
    if (t >= CHARGE && t < STRIKE) this.gather(b, t);
    if (t >= STRIKE && t < ARRIVAL + 0.145) {
      // A single contour sweeps the full screen. Actor and wings disappear together.
      const wipe = smooth(STRIKE, STRIKE + 0.041, t) * (1 - smooth(STRIKE + 0.073, ARRIVAL + 0.05, t));
      const trail = 1 - smooth(ARRIVAL, ARRIVAL + 0.145, t);
      b.quad(r.cam.x, y, (2.14 * r.halfW) / r.cam.zoom, (5 * r.halfH) / r.cam.zoom, 0, [...INK, 0.98 * wipe], 2, t);
      const l = (1.13 * r.halfW) / r.cam.zoom;
      const a = [r.cam.x - m.face * l, y],
        z = [r.cam.x + m.face * l, y];
      const head = smooth(STRIKE, ARRIVAL, t);
      filament(b, a, z, 73, 1.3, TEAL, 0.78 * trail, head);
      filament(b, a, z, 20, 1.34, IVORY, trail, head);
      if (t >= m.trails[2].at) star(b, m.centre, 103, 0.84 * wipe);
    }
    if (t > ARRIVAL && u < 0) {
      const sheath = smooth(ARRIVAL + 0.04, CLICK, t);
      const s = m.trails[2];
      filament(b, s.a, s.b, 11, 0.54, GOLD, 0.29 + 0.49 * sheath);
      const [hx, hy] = m.g.player.rig.j.tip;
      star(b, [hx, hy], lerp(10, 55, sheath), sheath);
    }
    if (u >= 0) this.breakInk(b, u);
    const guard = t >= ARRIVAL ? m.exit : t >= CHARGE + 0.085 && t < STRIKE ? m.brace : null;
    p.use({ uActors: r.sc.tex, uGuard: guard ? [guard[0], guard[1], 123, 96] : [0, 0, 0, 0] });
    r.tris(b, env, -9999, p);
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
      [x, y] = m.centre,
      life = 1 - smooth(0.077, 0.28, u);
    // The split follows all three actual strokes. Only the click gets full ink and vermilion.
    const gain = 1 + smooth(0, 0.122, u) * 0.45;
    for (const [i, s] of m.trails.entries()) {
      const v = [s.b[0] - s.a[0], s.b[1] - s.a[1]],
        len = hyp(...v);
      const long = i === 2,
        reach = (long ? 1610 : 552) * gain;
      const pt = (side) => [x + (side * reach * v[0]) / len, y + (side * reach * v[1]) / len];
      const a = pt(-1),
        z = pt(1);
      brush(b, a, z, 0, long ? 46 : 15, INK, life, 1, 6 + i, 1);
      filament(b, a, z, long ? 8 : 4.5, long ? 1.55 : 0.72, CINNABAR, life);
    }
    b.quad(x, y, 365 * gain, 286 * gain, 0.12, [...INK, 0.73 * life], 6, 2.77);
    star(b, m.centre, 109, 0.87 * life);
    // A directional fan of wet ink; individual drops turn to gold at the edge.
    const glow = smooth(0.059, 0.207, u);
    for (let i = 0; i < 55; i++) {
      const h = hash(i + 192),
        q = hash(i + 11),
        a = hash(i + 280) * TAU;
      const vel = 150 + q * 1480;
      const dist = 24 + h * 118 + (vel * (1 - Math.exp(-5 * u))) / 5;
      const dx = Math.cos(a) * dist * 1.26,
        dy = Math.sin(a) * dist * 0.85 - 440 * u * u;
      const radius = 1.2 + q * q * 7;
      const alpha = (1 - smooth(0.105 + h * 0.05, AFTER - 0.012, u)) * 0.9;
      const c = glow > 0.4 ? (i % 7 ? GOLD : MINT) : i % 9 ? INK : CINNABAR;
      b.quad(x + dx, y + dy, (2.1 + 3.5 * h) * radius, radius, a, [...c, alpha], 7, 0);
    }
  }
}
