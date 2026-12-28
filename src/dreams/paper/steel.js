// His blade, his name and the last attempt to stay between her and the
// bridge. All positions are sampled from the live key pose, in world units.
import { M } from '../../batch.js';
import { frameOf, PAINT, sizeOf } from '../../figure.js';
import { clamp, E, hash, lerp, PI, smooth } from '../../util.js';
import { brush } from '../../drawings/relics.js';
import { swash } from './river.js';

const blade = frameOf('last', 'hui.thrust'),
  [W, H] = sizeOf('last');
const [U, V] = blade.r;
const ink = [0.06, 0.055, 0.063];
const gold = [1, 0.747, 0.38];

// A jagged cut at local x=446 splits the actual steel in hui.thrust. A
// rigid piece has a single centre and angular velocity, including on a bounce.
function piece(b, point, f, angle, length, broken, alpha) {
  const x0 = broken ? 448 : 371,
    x1 = broken ? 539 : 448;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const add = (u, v) => {
    const along = (u - (x0 + x1) * 0.5) * length,
      up = (100 - v) * length;
    b.v(
      point[0] + f * (c * along - s * up),
      point[1] + s * along + c * up,
      0,
      0,
      (U + u) / W,
      1 - (V + v) / H,
      [1, 1, 1, alpha],
      PAINT.last,
      0,
    );
  };
  let y = 83,
    notch = 446;
  for (const [v, n] of [
    [97, 451],
    [100, 444],
    [103, 450],
    [118, 446],
  ]) {
    const l = broken ? notch : x0,
      r = broken ? x1 : notch,
      l1 = broken ? n : x0,
      r1 = broken ? x1 : n;
    add(l, y);
    add(l1, v);
    add(r1, v);
    add(l, y);
    add(r1, v);
    add(r, y);
    notch = n;
    y = v;
  }
}

export function shatter(h) {
  const { hF, tip } = h.rig.j;
  const dx = (tip[0] - hF[0]) * h.f,
    dy = tip[1] - hF[1];
  const x = lerp(hF[0], tip[0], 0.52),
    y = lerp(hF[1], tip[1], 0.52);
  const objects = [0, 1].map((i) => {
    const distance = i ? 0.277 : -0.207,
      speed = i ? 174 : -108,
      v = i ? 214 : 105;
    const start = y + dy * distance,
      ground = i ? 3 : 6;
    const end = (v + Math.sqrt(v * v + 2 * 1250 * (start - ground))) / 1250;
    return { x: x + dx * distance, y: start, v, speed, end, ground, dir: i ? 1 : -1 };
  });
  h.sword = { x, y, objects, t: 0, f: h.f, angle: Math.atan2(dy, dx), scale: Math.hypot(dx, dy) / 186 };
  h.g.fx.fracture(x, y, h.f, false);
}

export function stepSteel(h, dt) {
  if (h.scriptName && (h.scriptName.t += dt) > 1.92) h.scriptName = null;
  if (h.sweep && (h.sweep.t += dt) > 0.33) h.sweep = null;
  if (h.handPrint && (h.handPrint.t += dt) > 0.6) h.handPrint = null;
  const s = h.sword;
  if (!s) return;
  s.t += dt;
  if (s.t > 5.4) {
    h.sword = null;
    return;
  }
  for (const q of s.objects) {
    if (s.t < q.end || q.landed) continue;
    q.landed = true;
    const x = q.x + h.sword.f * q.speed * q.end;
    if (h.page) h.page.ring(x, 1, q.dir > 0 ? 87 : 56, 0.52, 1.33);
    h.g.sfx(q.dir > 0 ? 'snag' : 'mask');
  }
}

export function looseSteel(b, h) {
  const s = h.sword;
  if (!s) return;
  const t = s.t,
    alpha = 1 - smooth(2.5, 5.4, t);
  for (const q of s.objects) {
    const t0 = Math.min(t, q.end),
      t1 = Math.max(0, t - q.end);
    const bouncetime = clamp(t1 / 0.195);
    const angle =
      s.angle * (1 - t0 / q.end) +
      q.dir * PI * (q.dir === 1 ? 3 : 2) * (t0 / q.end) +
      0.66 * q.dir * Math.sin(PI * bouncetime);
    const x = q.x + s.f * q.speed * (t0 + 0.082 * (1 - Math.exp(-t1 * 6)));
    const y = Math.max(q.ground, q.y + q.v * t0 - 625 * t0 * t0) + 54 * bouncetime * (1 - bouncetime);
    const height = Math.max(y, Math.abs(Math.sin(angle)) * 21 + q.ground);
    b.quad(x, 1, 65, 7, 0, [...ink, 0.26 * alpha * clamp(1 - y / 149)], M.INK, 0, 0.75);
    piece(b, [x, height], s.f, angle, s.scale, q.dir > 0, alpha);
    if (t1 < 0.14) {
      const dx = s.f * Math.cos(angle) * 17,
        dy = Math.sin(angle) * 17;
      b.seam(x - dx, height - dy, x + dx, height + dy, 2, [1, 0.72, 0.32, 0.59], M.TRACE, 0.36);
    }
  }
}

// Write the two borrowed characters on separate scraps so the answer
// can part them. The true signature starts where they used to meet.
export function signature(h, cracked) {
  const g = h.g;
  const p = g.player,
    center = (h.x + p.x) * 0.5;
  // At a wall the camera cannot centre the two wrists. Write on the
  // open side of the pair and keep the whole name clear of both edges.
  const half = Math.min(490, (g.r.halfW || 650) / 1.36);
  const low = Math.max(h.lock[0] + 111, center - half + 101);
  const high = Math.min(h.lock[1] - 111, center + half - 101);
  const free = [Math.min(h.x, p.x) - 184, Math.max(h.x, p.x) + 184, center].map((v) => clamp(v, low, high));
  const score = (v) => Math.min(Math.abs(v - h.x), Math.abs(v - p.x)) + ((v - h.x) * (p.x - h.x) < 0 ? 20 : 0);
  const x = free.sort((a, b) => score(b) - score(a))[0];
  h.scriptName = { x, t: 0, cracked };
}

export function paintName(r, h) {
  const q = h.scriptName;
  if (!q || h.over || h.g.combat.ultimate) return;
  const { x, t, cracked } = q,
    a = 1 - smooth(cracked ? 0.29 : 0.03, cracked ? 0.79 : 0.62, t);
  const split = E.out(clamp(t / 0.53)) * (cracked ? 0.33 : 1);
  const label = (ch, cx, cy, size, opacity, reveal, col) => {
    if (opacity < 0.012) return;
    const page = h.g.words.page(ch),
      w = (page.w * size) / 104,
      height = (page.h * size) / 104;
    r.page(page, cx - w * 0.5, cy - height * 0.5, w, height, 1, { rev: reveal, alpha: opacity, seed: 0.34, col });
  };
  label('子', x + 14 * split, 286 + 12 * split, 91, 0.65 * a, 1, ink);
  label('休', x - 56 * split, 197 - 29 * split, 98, 0.65 * a, 1, ink);
  if (!cracked) {
    const u = smooth(0.13, 0.56, t);
    label('惠施', x, 229, 94, (1 - smooth(1.48, 1.9, t)) * 0.98, u, [0.04, 0.054, 0.061]);
  }
}

// The thrust, return and driving cut follow different paths. A second,
// narrower stroke catches the light on the advancing edge. Never spawn
// new particles in a drawing pass: the last stroke can be seen in hitstop.
function swordMark(b, q) {
  const { x, y, f, r, t, kind } = q;
  const k = clamp(t / 0.28),
    a = 1 - smooth(0.075, 0.31, t);
  const to = Math.max(q.reach || 0, r * (0.75 + 0.31 * E.out(clamp(t / 0.12))));
  const start = k * k * to * 0.61;
  if (a <= 0) return;
  const path =
    kind === 'thrust'
      ? [x + f * start, y + 121, x + f * to * 0.4, y + 137, x + f * to * 0.85, y + 126, x + f * to, y + 115]
      : kind === 'slam'
        ? [x - f * 31, y + 201, x + f * to * 0.17, y + 227, x + f * to * 0.87, y + 184, x + f * to * 0.89, y + 12]
        : kind === 'cross'
          ? [x, y + 100, x + f * to * 0.28, y + 84, x + f * to * 0.89, y + 143, x + f * to, y + 111]
          : [x + f * 25, y + 23, x + f * to * 0.59, y + 9, x + f * to, y + 106, x + f * to * 0.79, y + 201];
  const w = (kind === 'thrust' ? 29 : kind === 'cross' ? 52 : 43) * (1 - smooth(0.05, 0.34, t));
  // Under-paint the curved edge so it stays legible on the paper.
  const pts = [],
    widths = [];
  for (let i = 0; i <= 10; i++) {
    const v = i / 10,
      u = 1 - v;
    const at = (j) =>
      path[j] * u * u * u + 3 * path[2 + j] * u * u * v + 3 * path[4 + j] * v * v * u + path[6 + j] * v * v * v;
    pts.push([at(0), at(1)]);
    widths.push(0.15 + w * 0.25 * Math.sin(PI * v) ** 0.64);
  }
  b.tube(pts, widths, [...ink, 0.79 * a], M.GLOW, 0, 0);
  brush(b, 'soot', pts, 2.05 * w, a * 0.63, 0.05);
  brush(b, kind === 'cross' ? 'cinnabar' : 'moon', pts, 1.84 * w, a, 0.21);
  swash(b, path, w * 0.62, kind === 'cross' ? [0.87, 0.073, 0.026, a] : [1, 0.72, 0.34, 0.69 * a], q.seed, 0.15);
  if (kind !== 'cross') swash(b, path, w * 0.4, [0.79, 0.91, 0.92, 0.93 * a], q.seed + 3.03, 0.07);
}

export function palm(h, held = false) {
  const { rig, g } = h;
  const [x, y] = rig.j.hF;
  const dir = h.f;
  h.handPrint = { x, y, f: dir, t: 0, held };
  // A reply from an empty palm sounds and looks softer than an iron parry.
  g.sfx('wipe');
  if (h.page) h.page.ring(x, 1, held ? 130 : 77, 0.58);
}

// At the end he has no steel left. Keep the mechanical push, recovery and
// same random draws, but let the ink leave his hand, without a blade wound.
export function handImpact(h) {
  const { g, handPrint: q } = h;
  [q.x, q.y] = h.rig.j.hF;
  q.t = 0;
  q.held = true;
  g.shake(4, h.f * 3);
  g.v.hurt = Math.max(g.v.hurt, 0.14);
  g.sfx('palm');
  const first = g.fx.p.length;
  g.fx.petals(q.x, q.y, 9, [...ink, 0.7], 251, 0.01);
  for (let i = first; i < g.fx.p.length; i++) {
    const f = g.fx.p[i];
    f.x = q.x + (f.x - q.x) * 0.35;
    f.y = q.y + (f.y - q.y) * 0.27;
    f.life *= 0.36;
    f.size *= 0.63;
    f.m = M.INK;
  }
}

function crossedBlades(b, h) {
  // A single dark bevel survives both the near-white sky and the two
  // pale robes. Don't carry the light up into her mask.
  for (const r of [h.rig, h.g.player.rig]) {
    const { hF, tip } = r.j;
    const p = (u) => [lerp(hF[0], tip[0], u), lerp(hF[1], tip[1], u)];
    const line = [p(0.22), p(0.36), p(0.79), tip];
    b.tube(line, [0.6, 2.1, 1.55, 0.2], [0.11, 0.12, 0.14, 0.86], M.GLOW, 0, 0);
    b.tube(line, [0.2, 1.03, 0.72, 0.08], [1, 0.96, 0.79, 0.9], M.GLOW, 0.085, 0);
  }
}

export function contact(b, h) {
  if (h.bind && h.rig.cross) {
    crossedBlades(b, h);
    const [x, y] = h.rig.cross;
    const t = h.g.t - h.bind.t0,
      press = 0.5 + 0.5 * Math.cos(t * 14);
    const weight = 0.28 + 0.26 * press + 0.44 * (1 - smooth(0, 0.23, t));
    b.glow(x, y, 18, [...gold, 1], weight * 0.6);
    b.glow(x, y, 6, [1, 0.98, 0.87, 1], 0.52 + weight);
    for (let i = 0; i < 5; i++) {
      const age = (t * 1.9 + 0.59 * i) % 1;
      const u = (i % 2 ? 1 : -1) * h.f,
        a = 1 - age;
      const X = x + u * (17 + 7 * i) * age,
        Y = y + ((i % 3 ? 100 : 51) - 139 * age) * age;
      b.seam(X - 6 * u * a, Y - 6 * (1 - 3 * age) * a, X, Y, 1.8, [...gold, a * 0.9], M.TRACE, a, 1, i);
    }
  }
  if (h.sweep) swordMark(b, h.sweep);
  if (h.scriptName) {
    const { x, t, cracked } = h.scriptName,
      u = clamp(t / 0.52),
      k = 1 - u;
    if (k > 0) {
      const w = cracked ? 52 : 104;
      swash(b, [x - w, 218, x - 12, 226, x + 20, 260, x + w, 272], (cracked ? 11 : 19) * k, [1, 0.68, 0.3, k], 4.77);
    }
  }
  const q = h.handPrint;
  if (!q) return;
  const { x, y, t, f, held } = q,
    k = clamp(t / 0.6);
  const a = (1 - k) ** 2;
  const v = 0.115 + 0.885 * E.out(k);
  for (let i = 0; i < 14; i++) {
    const u = hash(i + 0.4);
    const px = x + f * (0.62 - u) * v * 171,
      py = y + v * (hash(i + 1.8) * 107 - 30) - 109 * k * k;
    const d = (0.9 + 4 * u) * a * (0.42 + 0.58 * smooth(0, 0.115, k));
    b.quad(px, py, d, d * 2.3, (u - 0.6) * 2, [...ink, 0.9 * a], M.INK, 0, u * 4);
  }
  const tip = f * (40 + 86 * v);
  swash(
    b,
    [x - tip * 0.28, y - 7, x + tip * 0.42, y + 34, x + tip * 0.53, y - 18, x + tip, y + 28],
    13 * a,
    [...gold, 0.75 * a],
    3.7,
  );
  if (held) b.glow(x, y, 25, [1, 0.8, 0.46, 1], 0.34 * a);
}
