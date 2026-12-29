// The dark line under his hand is also the river. On 卷地 he lifts it
// off the page. The only damaging part is the moving crest, never the wake.
import { braid, castDown, strikeRoot } from '../../drawings/kite-silk.js';
import { relic, inkPath } from '../../drawings/relics.js';
import { M } from '../../batch.js';
import { cutout } from '../../drawings/cutout.js';
import { clamp, hash, lerp, PI, smooth } from '../../util.js';
import { joint } from '../../gap.js';

const soot = [0.076, 0.084, 0.102],
  ochre = [0.9, 0.58, 0.17],
  red = [0.86, 0.116, 0.046];
const color = (rgb, a) => [rgb[0], rgb[1], rgb[2], a];

// Bend the same actual brush plate as the blade along a cubic spine.
// Pressure and UV are continuous through the bend, including the dry tip.
export function swash(b, path, width, pigment, seed, heat = 0, count = 13) {
  if (pigment[3] < 0.006 || width < 0.15 || b.n + count * 6 > b.max) return;
  const [x, y, m, n, u, v, X, Y] = path;
  const len = Math.hypot(X - x, Y - y);
  let last;
  b.brushed = true;
  for (let i = 0; i <= count; i++) {
    const s = i / count,
      r = 1 - s;
    const px = r * r * r * x + 3 * r * r * s * m + 3 * r * s * s * u + s * s * s * X;
    const py = r * r * r * y + 3 * r * r * s * n + 3 * r * s * s * v + s * s * s * Y;
    const dx = r * r * (m - x) + 2 * r * s * (u - m) + s * s * (X - u);
    const dy = r * r * (n - y) + 2 * r * s * (v - n) + s * s * (Y - v);
    const k = (width * (0.18 + 0.8 * Math.sin(PI * (0.04 + 0.91 * s)))) / Math.max(0.1, Math.hypot(dx, dy));
    const p = [px, py, -dy * k, dx * k, s];
    if (last) {
      const add = (a, e) => b.v(a[0] + e * a[2], a[1] + e * a[3], seed, len, a[4], e, pigment, M.TRACE, heat);
      add(last, -1);
      add(last, 1);
      add(p, 1);
      add(last, -1);
      add(p, 1);
      add(p, -1);
    }
    last = p;
  }
}

// Fraying ink along a moving edge. Gravity peels the droplets down from
// the crest. No particle emission at render frequency.
function spray(b, x, y, d, reach, t, a) {
  for (let i = 0; i < 17; i++) {
    const n = hash(52 + i),
      u = (t * 1.52 + n) % 1,
      r = hash(i + 98.61);
    const h = (26 + 48 * r) * 4 * u * (1 - u);
    const dx = Math.min(reach, u * (88 + n * 191));
    const s = (1 - u) * (0.55 + 3.3 * r);
    const px = x - d * dx,
      py = y + h - u * y * 0.84;
    b.quad(
      px,
      py,
      2.8 * s,
      s * 1.3,
      d * (1.22 * u - 0.35),
      color(i % 5 === 2 ? ochre : soot, a * (1 - u) * 0.9),
      M.INK,
      0,
      n,
    );
  }
}

function roll(b, f, h) {
  const d = f.dir,
    u = f.advance,
    prep = clamp(f.t / f.lead);
  const tip = f.x + d * f.length;
  if (!f.rolling) {
    const k = smooth(0, 0.8, prep);
    const { x, y } = h.hand;
    const x1 = f.x + d * 110;
    // The page tears up under his grip. The fading ground stroke is
    // already the exact extent of the incoming attack.
    swash(b, [x, y, x + d * 42, y + 46 * k, x1 - d * 56, 4, x1, 5], 8 + k * 17, color(soot, 0.74 * k), 2.4);
    cutout(b, 'last', 'water.swell', f.x + d * 96, 12 + 8 * k, d * (130 + 170 * k), 18 + 54 * k, {
      tint: [0.13, 0.18, 0.21],
      alpha: k * 0.83,
    });
    b.seam(f.x, 7, tip, 7, 6 + 5 * k, color(red, 0.18 + 0.68 * k), M.AIM, 0, 1, 1.12);
    if (f.red) {
      swash(b, [f.x, 14, x1, 8, x1, 124, x1 - d * 61, 89], 15, color(red, 0.95), 4.3, 0.28);
      b.glow(x1, 20, 68, color(red, 0.7), 0.4);
    }
    return;
  }
  const front = f.x + d * u * f.length;
  const body = Math.min(242, u * f.length + 72);
  const height = 98 + Math.sin(PI * u) * 13;
  const fade = 1 - smooth(0.84, 1, u);
  const foot = front - d * body * 0.5;
  // The original Ze crest and its broken wake, printed in dark ink
  // instead of turquoise. Only the dry leading edge burns red.
  const trail = u * f.length;
  if (trail > 24)
    cutout(b, 'last', 'water.swell', f.x + d * trail * 0.5, 17, trail * d, 48, {
      tint: [0.14, 0.19, 0.2],
      alpha: 0.7 * fade,
    });
  cutout(b, 'last', 'water.crest', foot + d * 20, height * 0.5, d * body, height, {
    tint: [0.146, 0.225, 0.269],
    alpha: 0.96 * fade,
  });
  cutout(b, 'last', 'water.spray', front - d * 30, 55, d * 127, 106, { tint: [0.32, 0.35, 0.38], alpha: 0.74 * fade });
  const tail = front - d * body;
  const edge = [tail, 8, front - 92 * d, 18, front - d * 80, height * 1.35, front + 17 * d, height * 0.7];
  swash(b, edge, 25, color(red, fade), 0.7, 0.18);
  swash(
    b,
    [tail, 11, foot, 10, front - 65 * d, height * 0.97, front + 8 * d, height * 0.69],
    7,
    color(ochre, fade),
    5.6,
    0.35,
  );
  if (trail > 21) spray(b, front, height * 0.76, d, trail, u, fade);
  b.seam(front - 64 * d, 7, front + d * 46, 11, 14, color(red, fade), M.BEAM, 0.08);
}

export function river(b, h) {
  const f = h.fold;
  if (f) {
    if (!f.shown && !f.held) roll(b, f, h);
    if (f.shown || f.held) {
      const { x, y } = h.hand;
      const to = f.held ? h.g.player.x : f.gap.x + f.dir * 80;
      const end = f.held ? h.g.player.cy : f.gap.y;
      const k = clamp(f.left * 4);
      if (Math.abs(to - x) > 22) {
        const dx = to - x;
        swash(
          b,
          [x, y, x + dx * 0.3, y + 18, to - dx * 0.38, end - 23, to, end],
          f.held ? 11 : 8,
          color(ochre, k * 0.82),
          0.8,
          0.33,
        );
      }
      joint(b, f.gap, 1, k, f.held, h.g.t, 1);
    }
  }
  const q = h.cutFold;
  if (!q) return;
  const t = q.t / 0.54,
    a = (1 - t) ** 2;
  for (const d of [q.dir, -q.dir]) {
    const dx = d * (85 + 202 * (1 - a));
    const lift = d === q.dir ? 1 : -0.56;
    swash(
      b,
      [
        q.x + dx * 0.18,
        q.y,
        q.x + dx * 0.5,
        q.y + lift * 116,
        q.x + dx * 0.74,
        q.y - lift * 12,
        q.x + dx,
        q.y + lift * 118,
      ],
      24 * a,
      color(ochre, a),
      2.34 + d,
      0.22,
    );
    spray(b, q.x + dx * 0.42, q.y, d, 154, t, a);
  }
}

export function fallingMark(b, x, y, w, t, wind) {
  const k = clamp(t / wind);
  b.seam(x - w, 6, x + w, 6, 8 + 4 * k, color(red, 0.48 + 0.44 * k), M.AIM, 0.12);
  // The two stops are the true edges of the descending character.
  for (const d of [-1, 1]) {
    const X = x + d * w;
    swash(b, [X, 3, X - d * 13, 12, X + d * 8, 13, X, 19 + 16 * k], 6, color(red, 0.82), 1 + d, 0.1, 5);
  }
  if (t >= wind) b.quad(x, y + 100, 73, 133, 0, color(soot, 0.25), M.INK, 0, x % 7);
}

export function oldRoads(b, h) {
  const A = h.aims;
  if (A) {
    const k = clamp(A.t / A.T);
    for (const [a, c] of A.L) {
      inkPath(b, ...a, ...c, k, true, 0.82);
      for (const [x, y] of [a, c]) {
        b.glow(x, y, 39, [1, 0.54, 0.16, 1], 0.34);
        relic(b, 'lantern', x, y + 10, 72, 66, 0.07 * Math.sin(x + A.t * 4), 0.61 + 0.39 * k, 0.15);
      }
    }
  }
  // Leave the ends hanging until she severs the exact road.
  for (const q of h.roads) {
    const a = 1 - smooth(0.6, 1.15, q.t);
    for (const [x, y] of [q.a, q.b])
      relic(b, 'lantern', x, y + 14 + q.t * 8, 73, 69, 0.09 * Math.sin(x + q.t * 4), a, 0.21);
  }
  // Only the severed road's two lanterns lose their flame. Keep their
  // fall on the simulation clock so a hitstop holds the very same pose.
  if (h.cutLamps) {
    const { t, ends } = h.cutLamps;
    const spent = smooth(0.04, 0.32, t);
    const fade = 1 - smooth(0.17, 0.56, t);
    for (let i = 0; i < ends.length; i++) {
      const [x, y] = ends[i], d = i % 2 ? 1 : -1;
      const px = x + d * 70 * t, py = y + 14 + 60 * t - 820 * t * t;
      const tint = [1 - spent * 0.72, 1 - spent * 0.63, 1 - spent * 0.61];
      relic(b, 'lantern', px, py, 73, 69, d * t * 2.8, fade, (1 - spent) * 0.21, tint);
      b.glow(x - d * t * 42, y + 12 + 168 * t, 25, [1, 0.59, 0.17, fade], 0.68 * fade);
    }
  }
  // On a retry the lantern settles at the actual crossing. Before the
  // roads set it is absent. It goes out as soon as the answer lands.
  const lamp = h.lotus;
  if (lamp) {
    const [x, y] = lamp,
      age = h.roads[0].t;
    const lit = smooth(0, 0.095, age),
      rise = smooth(0, 0.56, age);
    b.glow(x, y, 50, [1, 0.7, 0.28, 1], lit * 0.46);
    relic(b, 'lantern', x, y, 69, 61, 0, lit, 0.29);
    if (rise > 0 && rise < 1) {
      const along = rise * 50;
      b.seam(x, y + along - 3, x, y + along + 23, 7, [1, 0.78, 0.36, Math.sin(PI * rise)], M.TRACE, 0.53, 1, 2.1);
    }
  }
  const S = h.strings;
  if (!S) return;
  const on = clamp(S.t * 4);
  for (const q of S.L) {
    const [x, y] = q.a,
      [X, Y] = q.b;
    const hot = !S.armed || (S.lit && S.t - S.voiceAt > S.voice - 0.34);
    const j = (4 + 14 * S.hum) * Math.sin(S.t * 42 + q.sd);
    if (q.cut) {
      const k = clamp((S.t - q.cutAt) / 0.48),
        a = (1 - k) ** 2;
      if (a < 0.01) continue;
      const [r, s] = q.pin;
      // Release both halves at the actual crossing. They kick out in
      // opposite directions before curling back into the sky.
      swash(b, [x, y, x + 16, y * 0.62, r - j * 8, s + 139, r + 87 * k, s + 190 * k], 17, color(ochre, a), 1);
      swash(b, [X, Y, X + 45, 47, r - 88 * k, s * 0.73, r - 130 * k, s * (1 - k)], 9, color(ochre, a), 3.6);
      continue;
    }
    const path = [];
    for (let i = 0; i <= 15; i++) {
      const u = i / 15;
      path.push([lerp(x, X, u) + j * 0.69 * Math.sin(u * PI * 2), lerp(y, Y, u)]);
    }
    const alpha = on * (hot ? 0.91 : 0.86);
    braid(b, path, S.t, hot ? 12 : 10, alpha, !hot);
    if (S.hum > 0) strikeRoot(b, X, Y, 1 - S.hum, 1, 29);
    cutout(b, 'people', 'lamp.on', X, 15, 23, 39, { tint: hot ? [1, 0.64, 0.3] : [0.4, 0.64, 0.81], alpha });
  }
}

export function fallingStrings(b, h) {
  const S = h.strings;
  if (!S || !S.hum) return;
  for (const q of S.L) if (!q.cut) castDown(b, ...q.a, ...q.b, 1 - S.hum, 1, 30);
}
