// Loose pigment, splinters and spray. All distances are in world space.
// Pigments run from the colour of the contact to the light on a torn edge.
import { mark } from './strikes.js';
import { clamp, hash, smooth } from '../util.js';
import { M } from '../batch.js';

const STONE = [[0.064, 0.048, 0.04], [0.42, 0.33, 0.23], [0.92, 0.81, 0.62]];
const JADE = [[0.025, 0.066, 0.059], [0.32, 0.41, 0.34], [0.88, 0.91, 0.72]];
const WOOD = [[0.08, 0.034, 0.017], [0.45, 0.24, 0.105], [0.9, 0.63, 0.31]];
const SILT = [[0.065, 0.028, 0.014], [0.29, 0.146, 0.066], [0.73, 0.51, 0.29]];
const SNOW = [[0.14, 0.19, 0.26], [0.48, 0.63, 0.79], [0.94, 0.98, 1]];
const WATER = [[0.018, 0.08, 0.096], [0.14, 0.42, 0.46], [0.84, 0.98, 0.98]];
const PAPER = [[0.018, 0.016, 0.024], [0.17, 0.14, 0.12], [0.58, 0.51, 0.42]];
const ground = { wood: WOOD, dock: WOOD, barge: WOOD, silt: SILT, snow: SNOW, jade: JADE };
const tone = (rgb, alpha) => [rgb[0], rgb[1], rgb[2], alpha];

export function footing(level, x, y) {
  let floor = level?.floorAt?.(x, y + 6, 0, true);
  if (!floor || Math.abs(y - floor.y) > 8) return;
  // On Mirror Street a solid plank can share its top with the hidden water floor.
  if (floor.hide) {
    const board = level.plats?.find((q) => !q.off && !q.hide && q.y === floor.y && q.x0 <= x && q.x1 >= x);
    if (board) floor = board;
  }
  const wet = !!floor.hide && Math.abs(level.water - floor.y) <= 12;
  const pigment = wet ? WATER : level.id === 'paper' ? PAPER : ground[floor.t] || STONE;
  return { x, y: floor.y, left: floor.x0, right: floor.x1, pigment, wet };
}

// Use the life, drift and pigment seed of the original particle. A light step
// barely grazes the ground, while a heavy one rolls dust out along the floor.
export function drawDust(b, p, foot) {
  const k = p.t / p.life, f = p.u / 9, side = Math.sign(p.vx) || 1;
  const push = 1 - (1 - k) ** 3;
  const x = p.x + side * push * (0.4 + f) * foot.spread;
  if (x < foot.left || x > foot.right) return;
  const s = p.size * (0.45 + 0.83 * push) * foot.weight;
  const h = s * (0.37 + 0.7 * f);
  const y = foot.y + 1 + 0.23 * h + Math.max(0, p.y - foot.y) * (0.25 + f * 0.55);
  const alpha = (1 - k) ** 2 * (0.29 + 0.31 * push) * p.c[3];
  const c = foot.tint || foot.pigment[f < 0.23 ? 0 : f < 0.7 ? 1 : 2];
  b.quad(x, y, s * (foot.wet ? 1 : 2.4), h, side * (0.025 + 0.2 * f), tone(c, alpha), M.INK, 0, p.u);
}

// A chipped, tapered brush track, swept up at one end. Carry its paper
// coordinates around the bend so a single mark never breaks into beads.
function stroke(b, x, y, dx, dy, bulge, width, color, seed) {
  let X = x, Y = y, W = width;
  const point = (px, py, w, u, v) => b.v(px, py + w * v, seed, 0, u, v, color, M.INK, 0);
  for (let j = 1; j <= 4; ++j) {
    const t = j / 4;
    const a = x + dx * t, h = y + t * (dy + bulge * 4 * (1 - t)), w = width * (1 - 0.88 * t);
    const u = 2 * t - 1;
    point(X, Y, W, u - 0.5, -1);
    point(a, h, w, u, -1);
    point(a, h, w, u, 1);
    point(X, Y, W, u - 0.5, -1);
    point(a, h, w, u, 1);
    point(X, Y, W, u - 0.5, 1);
    X = a;
    Y = h;
    W = w;
  }
}

// The scatter is local to the impact. Drawing, skipping or repeating a frame
// must never advance the random sequence used to choose an enemy's next move.
export function impact(level, x, y, reach, direction = 0, span = 0, time = 0) {
  const foot = footing(level, x, y);
  if (!foot) return;
  const power = clamp(reach / 300, 0.4, 1.1);
  const seed = x * 0.161 + y * 0.31 + time * 3.7;
  const strokes = [], flecks = [];
  for (const side of [-1, 1]) {
    const force = power * (1 + side * direction * 0.27);
    const start = x + side * span;
    const room = Math.max(0, side > 0 ? foot.right - start : start - foot.left);
    for (let i = 0; i < 6; ++i) {
      const z = seed + side * (i + 1) * 17;
      const h = i < 2 ? 0.025 : (0.14 + hash(z) * 0.43) * (foot.wet ? 1.28 : 1);
      const len = Math.min(room, (230 - i * 18) * force * (0.7 + hash(z + 1) * 0.52));
      if (len <= 6) continue;
      const offset = foot.wet ? hash(z + 4) * Math.min(0.24 * len, 31) : 0;
      strokes.push({
        start: start + side * offset, dx: side * (len - offset), h: len * h,
        w: (i % 2 ? 9 : 22) * force, arc: foot.wet ? 0.16 + 0.32 * hash(z + 5) : 0.15,
        seed: hash(z + 2) * 9, light: i % 2, life: 0.19 + hash(z + 3) * 0.2,
      });
    }
    for (let i = 0; i < 18 * force; ++i) {
      const z = seed + side * (i + 1) * 31;
      const depth = 0.42 + 0.58 * hash(z);
      const vx = side * (245 + 740 * hash(z + 1)) * force;
      const vy = (146 + 404 * hash(z + 2)) * Math.sqrt(force) * (foot.wet ? 1.27 : 1);
      flecks.push({
        start, vx, vy, depth, angle: hash(z + 3) * 6, r: (3.5 + 6.5 * hash(z + 4)) * depth,
        delay: hash(z + 5) * 0.07, light: hash(z + 6) < (foot.wet ? 0.72 : 0.38),
      });
    }
  }
  return { ...foot, t: 0, life: 0.66, strokes, flecks, span, power };
}

export function drawImpact(b, q) {
  const { t, pigment: [dark, earth, rim], wet, power } = q;
  const push = 1 - Math.exp(-t * 15);
  const shade = 1 - smooth(0.05, 0.39, t);
  if (shade > 0) {
    b.quad(q.x, q.y + 2, q.span * 2 + power * 147, 16 * power, 0, tone(dark, shade * 0.52), M.INK, 0, 5);
    // Leave the foot readable while the two fans lift independently.
    // Keep the source and edge of each wash on the actual platform.
    for(const f of [-1,1]){
      const start=q.x+f*q.span;
      const room=f>0?q.right-start:start-q.left;
      if(room<12)continue;
      const p=power*(f>0?.97:1.03);
      const w=Math.min(room, (48+165*push)*p);
      const h=(24+92*push)*p*(wet?1.13:.79)*(1-.17*t);
      const cold=q.pigment===SNOW||q.pigment===JADE;
      mark(b,wet?'spray':'dust',start,q.y,f*w,h,0,shade*.82,.04,cold?[.72,.89,1.08]:null,0,.08);
      if(!wet && t<.19)mark(b,'sparks',start,q.y,f*w*.82,h*.9,0,(1-t/.19)*.71,.23,null,0,.09);
    }
    for (const s of q.strokes) {
      const age = t / s.life;
      if (age >= 1) continue;
      const dx = s.dx * (0.2 + 0.8 * push), dy = s.h * push * (wet ? 1 - age * age : 1);
      const a = (1 - age) * (s.light ? 0.52 : 0.4);
      const drift = 0.54 * age;
      stroke(b, s.start + dx * drift, q.y + s.w * 0.29 + dy * drift, dx * (1 - drift),
        dy * (1 - drift), s.arc * dy, s.w * (1 + age), tone(s.light ? rim : earth, a), s.seed);
    }
  }
  for (const s of q.flecks) {
    const u = t - s.delay;
    if (u <= 0) continue;
    const height = u * (s.vy - 1160 * u);
    const x = s.start + s.vx * u / (1 + u * 0.85);
    if (height < 0 || x < q.left || x > q.right) continue;
    const y = q.y + height, alpha = s.depth * (1 - smooth(0.28, q.life, t));
    if (wet || q.pigment === SNOW || s.depth < 0.64) {
      const tilt = Math.atan2(s.vy - 2320 * u, s.vx);
      const r = s.r * (wet ? 0.62 : 0.87);
      b.quad(x, y, r * (wet ? 2.76 : 1.28), r, tilt, tone(s.light ? rim : dark, alpha), M.INK, 0, s.angle);
    } else {
      // Two uneven faces turning in the air catch the light separately.
      const angle = s.angle + u * 11 * Math.sign(s.vx);
      const w = s.r * (q.pigment === WOOD ? 1.14 : 0.74);
      const c = Math.cos(angle), d = Math.sin(angle);
      const ink = tone(dark, alpha), face = tone(s.light ? rim : earth, alpha * 0.94);
      const point = (a, h, color) => b.v(x + a * w * c - h * s.r * d, y + a * w * d + h * s.r * c,
        0, 0, 0, 0, color, M.PAPER, 0);
      point(-1, -0.12, ink);
      point(0.42, -0.51, ink);
      point(0.9, 0.12, ink);
      point(-1, -0.12, face);
      point(0.9, 0.12, face);
      point(-0.5, 0.4, face);
    }
  }
}
