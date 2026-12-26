// A figure is a set of full paintings of one person, one painting for every key pose (tools/chars.py paints them, tools/atlas.py packs them).
// Between two paintings nothing is redrawn: the current one leans, stretches and breathes as a sheet of small cells, and the cells that hold
// hair, sash or cape hang back when the body changes speed. It stays plain triangles, so a sheath can still cut it in two.
import { clamp, lerp, damp, E, rnd, PI } from './util.js';
import { M, STRIDE } from './batch.js';
import CAST from './cast.json' with { type: 'json' };

// Every sheet in cast.json has a material of its own, 16 and up; + SOLID is the same outline filled with one colour of light.
// They go in fours: 16-19 are sheets, 20-23 the same four filled, 24-27 the next sheets, and so on. The shader counts the same way.
// A new sheet needs nothing here: tools/atlas.py puts it into cast.json. The graphics card promises room for sixteen.
export const SHEETS = Object.keys(CAST),
  SOLID = 4,
  PAINT = Object.fromEntries(SHEETS.map((n, i) => [n, 16 + 8 * (i >> 2) + (i & 3)]));
export const solid = (m) => (m > 15 ? m | SOLID : M.GLOW);

for (const c of Object.values(CAST))
  for (const k in c.frames) {
    const q = c.frames[k],
      [gx, gy] = q.g;
    q.wt = Float32Array.from(q.w, (v) => +v / 9);
    q.cells = [];
    for (let j = 0; j < gy; j++)
      for (let i = 0; i < gx; i++) if (q.c[j * gx + i] !== '0') q.cells.push(j * (gx + 1) + i);
  }
export const frameOf = (cast, n) => CAST[cast] && CAST[cast].frames[n],
  sizeOf = (cast) => CAST[cast].size;
const ZERO = { x: 0, y: 0, r: 0, sx: 1, sy: 1, k: 0 },
  KEYS = Object.keys(ZERO),
  W1 = [1, 1, 1, 1];
const PX = new Float32Array(2400),
  PY = new Float32Array(2400),
  LM = new Float32Array(2400),
  SH = new Float32Array(2400);
export class Figure {
  constructor(cast, who = '', o = {}) {
    this.cast = cast;
    this.who = who ? who + '.' : '';
    this.S = o.scale || 1;
    this.HIP = o.hip || 76;
    this.lamp = o.lamp || 0;
    this.sheets = o.sheets;
    this.names = o.names || {}; // on a borrowed sheet: what a pose is called there
    this.m = { ...ZERO };
    this.fr = this.old = o.first || 'idle';
    this.oldT = 0;
    this.t = rnd(20);
    this.sq = 0;
    this.sqv = 0;
    this.j = { head: [0, 0], tip: [0, 0], hip: [0, 0], hF: [0, 0], wd: 0 };
    this.x = this.y = 0;
    this.f = 1;
    this.vx = this.vy = this.sx = this.sy = 0;
    this.lx = this.ly = 0;
    this.move = null;
    this.mt = 0;
    this.open = 0;
    this.wing = 0;
    this.flash = 0;
    this.heat = 0;
    this.hot = 0;
    this.tint = W1;
    this.fresh = true;
  }

  // a move is a list of [seconds, painting, from, to, ease]
  play(name, keys, speed = 1) {
    this.keys = keys;
    this.move = name;
    this.mt = 0;
    this.sp = speed;
    this.len = keys.reduce((a, k) => a + k[0], 0) / speed;
  }

  stop() {
    this.move = null;
  }

  get done() {
    return !this.move || this.mt >= this.len;
  }

  squash(v) {
    this.sqv += v;
  }

  show(n) {
    if (n === this.fr) return;
    this.old = this.fr;
    this.oldM = { ...this.m };
    this.oldT = 0.07;
    this.fr = n;
  }

  update(dt, x, y, f, frame, mod, k = 22) {
    this.t += dt;
    const jump = this.fresh || Math.abs(x - this.x) > 400;
    if (!jump && dt > 0) {
      this.vx = damp(this.vx, clamp((x - this.x) / dt, -2600, 2600), 40, dt);
      this.vy = damp(this.vy, clamp((y - this.y) / dt, -2600, 2600), 40, dt);
    } else this.vx = this.vy = 0;
    this.fresh = false;
    this.x = x;
    this.y = y;
    if (f !== this.f) {
      this.f = f;
      this.lx = -this.lx;
    }
    this.sx = damp(this.sx, this.vx, 5, dt);
    this.sy = damp(this.sy, this.vy, 6, dt);
    this.lx = damp(this.lx, clamp((this.vx - this.sx) * 0.05, -46, 46) * f, 22, dt);
    this.ly = damp(this.ly, clamp((this.vy - this.sy) * 0.045 + this.vy * 0.012, -40, 40), 20, dt);
    this.oldT -= dt;
    const m = this.m;
    if (this.move) {
      this.mt += dt;
      let u = this.mt * this.sp,
        i = 0;
      const K = this.keys;
      while (i < K.length - 1 && u > K[i][0]) u -= K[i++][0];
      const [d, n, a, b, e] = K[i],
        q = (e || E.out)(clamp(u / Math.max(d, 1e-4)));
      this.show(n);
      const A = a || ZERO,
        B = b || ZERO;
      for (const c of KEYS) {
        const z = ZERO[c];
        m[c] = lerp(A[c] === undefined ? z : A[c], B[c] === undefined ? z : B[c], q);
      }
    } else if (frame) {
      this.show(frame);
      const T = mod || ZERO,
        q = 1 - Math.exp(-k * dt);
      for (const c of KEYS) {
        const g = T[c] === undefined ? ZERO[c] : T[c];
        m[c] = c === 'r' && Math.abs(g - m[c]) > PI ? g : lerp(m[c], g, q);
      }
    }
    this.sqv += (-this.sq * 520 - this.sqv * 24) * dt;
    this.sq = clamp(this.sq + this.sqv * dt, -0.3, 0.3);
    this.open = damp(this.open, this.wing, this.wing > this.open ? 22 : 6, dt);
    this.place();
  }

  frame(n = this.fr) {
    n = this.names[n] || n;
    const F = CAST[this.sheets?.[n] || this.cast].frames;
    return F[this.who + n] || F[n];
  }

  to(q, m, px, py, w = 0) {
    // a pixel of the painting -> the world
    const s = q.s * this.S,
      br = this.still ? 0 : Math.sin(this.t * 2.1) * 0.011;
    let x = (px - q.o[0]) * s,
      y = (q.o[1] - py) * s;
    if (w > 0.02) {
      // Cloth motion is authored in the original painting's pixel space.
      const density = q.density || 1;
      const a = this.t * 3.4 - (px / density) * 0.021 + (py / density) * 0.013;
      x -= this.lx * w - Math.sin(a) * 3.4 * w;
      y -= this.ly * w - Math.sin(a + 1.1) * 5.4 * w;
    }
    const H = this.HIP * this.S;
    x += m.k * y;
    x *= m.sx * (1 - this.sq * 0.7);
    y *= m.sy * (1 + this.sq + br);
    if (m.r) {
      const c = Math.cos(m.r),
        n = Math.sin(m.r),
        dy = y - H;
      [x, y] = [x * c - dy * n, x * n + dy * c + H];
    }
    return [this.x + this.f * (x + m.x), this.y + y + m.y];
  }

  place() {
    const q = this.frame(),
      j = this.j;
    if (!q) return;
    const h = q.h || [q.o[0], q.o[1] - 150 / q.s],
      t = q.t || h;
    j.head = this.to(q, this.m, h[0], h[1]);
    j.tip = this.to(q, this.m, t[0], t[1]);
    j.hip = [this.x, this.y + this.HIP * this.S];
    j.hF = [lerp(this.x, j.tip[0], 0.45), lerp(j.hip[1] + 20, j.tip[1], 0.45)];
    j.wd = Math.atan2(j.tip[1] - j.hF[1], j.tip[0] - j.hF[0]);
  }

  sheet(b, n, m, alpha, solid) {
    const q = this.frame(n);
    if (!q) return;
    const cast = this.sheets?.[this.names[n] || n] || this.cast,
      C = CAST[cast],
      [W, H] = C.size,
      [rx, ry, rw, rh] = q.r,
      [gx, gy] = q.g,
      mat = PAINT[cast] + (solid ? SOLID : 0),
      tn = solid || this.tint,
      a = alpha,
      s = q.s * this.S;
    let i = 0;
    for (let v = 0; v <= gy; v++)
      for (let u = 0; u <= gx; u++, i++) {
        const px = (u / gx) * rw,
          py = (v / gy) * rh,
          p = this.to(q, m, px, py, q.wt[i]);
        PX[i] = p[0];
        PY[i] = p[1];
        LM[i] =
          this.lamp && q.h
            ? clamp(1.5 - (Math.hypot(px - q.h[0], py - q.h[1]) * s) / (this.lamp * this.S))
            : this.lamp
              ? 0
              : q.wt[i];
        SH[i] = this.air || solid ? 1 : 0.66 + 0.34 * clamp(((q.o[1] - py) * s) / 64);
      }
    const d = b.d,
      e = solid ? (solid[3] === 0 ? 0 : 1) : Math.min(1, this.flash * 14),
      ht = this.heat;
    let o = b.n * STRIDE;
    const P = (k, cu, cv) => {
      const g = SH[k];
      d[o++] = PX[k];
      d[o++] = PY[k];
      d[o++] = LM[k];
      d[o++] = ht;
      d[o++] = (rx + (cu / gx) * rw) / W;
      d[o++] = 1 - (ry + (cv / gy) * rh) / H;
      d[o++] = tn[0] * g;
      d[o++] = tn[1] * g;
      d[o++] = tn[2] * g;
      d[o++] = a;
      d[o++] = mat;
      d[o++] = e;
    };
    if (b.n + q.cells.length * 6 > b.max) return;
    for (const c of q.cells) {
      const u = c % (gx + 1),
        v = (c - u) / (gx + 1),
        k = c + gx + 1;
      P(c, u, v);
      P(k, u, v + 1);
      P(k + 1, u + 1, v + 1);
      P(c, u, v);
      P(k + 1, u + 1, v + 1);
      P(c + 1, u + 1, v);
    }
    b.n += q.cells.length * 6;
  }

  draw(b, alpha = 1) {
    if (this.oldT > 0 && this.oldM && !this.clean)
      this.sheet(b, this.old, this.oldM, alpha * clamp(this.oldT / 0.07) * 0.45);
    this.sheet(b, this.fr, this.m, alpha);
  }
}

// One painting laid through any mapping of its pixels: to(px, py, sway) -> [x, y]
export function stamp(b, cast, n, to, o = {}) {
  const q = CAST[cast].frames[n];
  if (!q || b.n + q.cells.length * 6 > b.max) return;
  const [W, H] = CAST[cast].size,
    [rx, ry, rw, rh] = q.r,
    [gx, gy] = q.g,
    mat = PAINT[cast] + (o.solid ? SOLID : 0),
    c = o.solid || o.tint || W1,
    a = o.alpha === undefined ? 1 : o.alpha,
    e = o.solid ? 1 : o.e || 0,
    ht = o.heat || 0;
  let i = 0;
  for (let v = 0; v <= gy; v++)
    for (let u = 0; u <= gx; u++, i++) {
      const p = to((u / gx) * rw, (v / gy) * rh, q.wt[i]);
      PX[i] = p[0];
      PY[i] = p[1];
    }
  const d = b.d;
  let k = b.n * STRIDE;
  const P = (z, u, v) => {
    d[k++] = PX[z];
    d[k++] = PY[z];
    d[k++] = 0;
    d[k++] = ht;
    d[k++] = (rx + (u / gx) * rw) / W;
    d[k++] = 1 - (ry + (v / gy) * rh) / H;
    d[k++] = c[0];
    d[k++] = c[1];
    d[k++] = c[2];
    d[k++] = a;
    d[k++] = mat;
    d[k++] = e;
  };
  for (const z of q.cells) {
    const u = z % (gx + 1),
      v = (z - u) / (gx + 1),
      s = z + gx + 1;
    P(z, u, v);
    P(s, u, v + 1);
    P(s + 1, u + 1, v + 1);
    P(z, u, v);
    P(s + 1, u + 1, v + 1);
    P(z + 1, u + 1, v);
  }
  b.n += q.cells.length * 6;
}

// A strip of painting pulled along a line. pts: [x, y, width factor]; k: world units per pixel across, kx along; up: which side is the top of the painting
export function ribbon(b, cast, n, pts, o = {}) {
  const q = CAST[cast].frames[n],
    N = pts.length;
  if (!q || N < 2 || b.n + N * 6 > b.max) return;
  const [W, H] = CAST[cast].size,
    [rx, ry, rw, rh] = q.r,
    k = o.k || q.s,
    kx = o.kx || k,
    up = o.up || 1,
    oy = q.o[1],
    c = o.tint || W1,
    a = o.alpha === undefined ? 1 : o.alpha,
    mat = PAINT[cast] + (o.solid ? SOLID : 0),
    e = o.e || 0,
    ht = o.heat || 0,
    T = [],
    B = [],
    U = [];
  let s = o.u0 || 0;
  for (let i = 0; i < N; i++) {
    const p = pts[i],
      m = pts[Math.max(0, i - 1)],
      z = pts[Math.min(N - 1, i + 1)],
      dx = z[0] - m[0],
      dy = z[1] - m[1],
      l = Math.hypot(dx, dy) || 1,
      w = k * (p[2] === undefined ? 1 : p[2]) * up,
      nx = -dy / l,
      ny = dx / l;
    if (i) s += Math.hypot(p[0] - m[0], p[1] - m[1]) / kx;
    U.push(s);
    T.push([p[0] + nx * oy * w, p[1] + ny * oy * w]);
    B.push([p[0] - nx * (rh - oy) * w, p[1] - ny * (rh - oy) * w]);
  }
  const d = b.d;
  let j = b.n * STRIDE;
  const v0 = 1 - (ry + 0.5) / H,
    v1 = 1 - (ry + rh - 0.5) / H,
    P = (p, u, v, al) => {
      d[j++] = p[0];
      d[j++] = p[1];
      d[j++] = 0;
      d[j++] = ht;
      d[j++] = (rx + u) / W;
      d[j++] = v;
      d[j++] = c[0];
      d[j++] = c[1];
      d[j++] = c[2];
      d[j++] = al;
      d[j++] = mat;
      d[j++] = e;
    };
  for (let i = 0; i < N - 1; i++) {
    let u = ((U[i] % rw) + rw) % rw,
      w = u + U[i + 1] - U[i];
    if (w > rw) {
      u -= w - rw;
      w = rw;
      if (u < 0) u = 0;
    }
    const A = a * (o.fade ? Math.min(1, i / o.fade) : 1),
      Z = a * (o.fade ? Math.min(1, (i + 1) / o.fade) : 1);
    P(T[i], u, v0, A);
    P(B[i], u, v1, A);
    P(B[i + 1], w, v1, Z);
    P(T[i], u, v0, A);
    P(B[i + 1], w, v1, Z);
    P(T[i + 1], w, v0, Z);
  }
  b.n += (N - 1) * 6;
}
