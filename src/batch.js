// Everything on the play plane is plain triangles built each frame: bodies, cloth, blades, petals, sparks.
// That is what lets a cut be a real cut: see slice.js.
import { hyp, PI, TAU, clamp, lerp } from './util.js';

export const STRIDE = 12; // numbers per corner: x y  nx ny  u v  r g b a  mat e
export const M = {
  // Negative IDs keep all sixteen painted figure slots available.
  AIM: -1, // moving aim and ground warnings
  BEAM: -2, // a released stroke
  FAN: -3, // several warnings at once
  TRACE: -4, // projectile wake
  RETURN: -5, // the closed silver loop on returnable projectiles
  BODY: 0,
  GLOW: 1,
  WING: 2,
  BLADE: 3,
  MASK: 4,
  DISC: 5,
  PETAL: 6,
  SLASH: 7,
  SEAM: 8,
  FLY: 9,
  INK: 10,
  PAPER: 11,
  SILK: 12,
  RING: 13,
  LEAF: 14,
  FLAME: 15,
};

export class Batch {
  constructor(max = 90000) {
    this.d = new Float32Array(max * STRIDE);
    this.max = max;
    this.omens = [];
    this.brushed = false;
    this.n = 0;
    this.z = 1;
  }

  reset() {
    this.n = 0;
    this.omens.length = 0;
    this.brushed = false;
  }

  v(x, y, nx, ny, u, v, c, m, e) {
    if (this.n >= this.max) return;
    const d = this.d;
    let i = this.n++ * STRIDE;
    d[i++] = x;
    d[i++] = y;
    d[i++] = nx;
    d[i++] = ny;
    d[i++] = u;
    d[i++] = v;
    d[i++] = c[0];
    d[i++] = c[1];
    d[i++] = c[2];
    d[i++] = c[3];
    d[i++] = m;
    d[i] = e;
  }

  // rotated quad centred on x,y
  quad(x, y, w, h, rot, c, m, e = 1, u = 0) {
    const cs = Math.cos(rot),
      sn = Math.sin(rot),
      hx = w / 2,
      hy = h / 2;
    const P = (sx, sy) =>
      this.v(x + sx * hx * cs - sy * hy * sn, y + sx * hx * sn + sy * hy * cs, u, 0, sx, sy, c, m, e);
    P(-1, -1);
    P(1, -1);
    P(1, 1);
    P(-1, -1);
    P(1, 1);
    P(-1, 1);
  }

  // a tube through points with a radius at each point; normals run from the spine out to the edge so the shader can round it
  tube(p, r, c, m = 0, e = 0, caps = 3) {
    const n = p.length;
    if (n < 2) return;
    const L = [],
      N = [];
    let len = 0;
    const acc = [0];
    for (let i = 1; i < n; i++) {
      len += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      acc.push(len);
    }
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)],
        b = p[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0],
        dy = b[1] - a[1];
      const l = hyp(dx, dy) || 1;
      dx /= l;
      dy /= l;
      N.push([-dy, dx]);
      L.push([dx, dy]);
    }
    const R = (i) => (Array.isArray(r[i]) ? r[i] : [r[i], r[i]]);
    for (let i = 0; i < n - 1; i++) {
      const a = p[i],
        b = p[i + 1],
        na = N[i],
        nb = N[i + 1],
        ra = R(i),
        rb = R(i + 1),
        ua = acc[i] / len,
        ub = acc[i + 1] / len;
      for (const s of [1, -1]) {
        const wa = s > 0 ? ra[0] : ra[1],
          wb = s > 0 ? rb[0] : rb[1];
        const ax = a[0] + na[0] * wa * s,
          ay = a[1] + na[1] * wa * s,
          bx = b[0] + nb[0] * wb * s,
          by = b[1] + nb[1] * wb * s;
        this.v(a[0], a[1], 0, 0, ua, 0, c, m, e);
        this.v(b[0], b[1], 0, 0, ub, 0, c, m, e);
        this.v(bx, by, nb[0] * s, nb[1] * s, ub, s, c, m, e);
        this.v(a[0], a[1], 0, 0, ua, 0, c, m, e);
        this.v(bx, by, nb[0] * s, nb[1] * s, ub, s, c, m, e);
        this.v(ax, ay, na[0] * s, na[1] * s, ua, s, c, m, e);
      }
    }
    if (caps & 1) this.cap(p[0], N[0], R(0)[0], 1, c, m, e, 0);
    if (caps & 2) this.cap(p[n - 1], N[n - 1], R(n - 1)[0], -1, c, m, e, 1);
  }

  cap(p, n, r, dir, c, m, e, u) {
    if (r < 0.4) return;
    const a0 = Math.atan2(n[1], n[0]),
      k = 6;
    for (let i = 0; i < k; i++) {
      const a = a0 + (dir * PI * i) / k,
        b = a0 + (dir * PI * (i + 1)) / k,
        ca = Math.cos(a),
        sa = Math.sin(a),
        cb = Math.cos(b),
        sb = Math.sin(b);
      this.v(p[0], p[1], 0, 0, u, 0, c, m, e);
      this.v(p[0] + ca * r, p[1] + sa * r, ca, sa, u, 1, c, m, e);
      this.v(p[0] + cb * r, p[1] + sb * r, cb, sb, u, 1, c, m, e);
    }
  }

  // a filled outline (star-shaped round its centre) with a soft rounded border `inset` wide
  shape(pts, c, m = 0, e = 0, inset = 4, cx, cy) {
    const n = pts.length;
    if (cx === undefined) {
      cx = 0;
      cy = 0;
      for (const p of pts) {
        cx += p[0];
        cy += p[1];
      }
      cx /= n;
      cy /= n;
    }
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i],
        b = pts[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const w = area > 0 ? 1 : -1,
      O = [],
      I = [];
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n],
        b = pts[(i + 1) % n],
        q = pts[i];
      let dx = b[0] - a[0],
        dy = b[1] - a[1];
      const l = hyp(dx, dy) || 1;
      dx /= l;
      dy /= l;
      const nx = dy * w,
        ny = -dx * w,
        k = Math.min(inset, hyp(q[0] - cx, q[1] - cy) * 0.6);
      const fl = q[2] === 0 ? 0 : 1;
      O.push([q[0], q[1], nx * fl, ny * fl]);
      I.push([q[0] - nx * k, q[1] - ny * k]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        a = O[i],
        b = O[j],
        p = I[i],
        q = I[j],
        ui = i / n,
        uj = (i + 1) / n;
      this.v(cx, cy, 0, 0, 0.5, 0, c, m, e);
      this.v(p[0], p[1], 0, 0, ui, 0.6, c, m, e);
      this.v(q[0], q[1], 0, 0, uj, 0.6, c, m, e);
      this.v(p[0], p[1], 0, 0, ui, 0.6, c, m, e);
      this.v(a[0], a[1], a[2], a[3], ui, 1, c, m, e);
      this.v(b[0], b[1], b[2], b[3], uj, 1, c, m, e);
      this.v(p[0], p[1], 0, 0, ui, 0.6, c, m, e);
      this.v(b[0], b[1], b[2], b[3], uj, 1, c, m, e);
      this.v(q[0], q[1], 0, 0, uj, 0.6, c, m, e);
    }
  }

  disc(x, y, r, c, m = 0, e = 0, k = 20) {
    const p = [];
    for (let i = 0; i < k; i++) p.push([x + Math.cos((i / k) * TAU) * r, y + Math.sin((i / k) * TAU) * r]);
    this.shape(p, c, m, e, r * 0.55, x, y);
  }

  // crescent left by a blade. a0→a1 swept angle, rin/rout radii, sq squashes the arc, rot tilts it
  arc(x, y, rin, rout, a0, a1, sq, rot, c, age, sd = 0) {
    const k = 30,
      cs = Math.cos(rot),
      sn = Math.sin(rot);
    const P = (t, v) => {
      const a = lerp(a0, a1, t),
        belly = Math.sin(PI * clamp(t * 0.94 + 0.05)) ** 0.7,
        r = lerp(rout - (rout - rin) * belly, rout, v),
        px = Math.cos(a) * r,
        py = Math.sin(a) * r * sq;
      this.v(x + px * cs - py * sn, y + px * sn + py * cs, sd, 0, t, v, c, M.SLASH, age);
    };
    for (let i = 0; i < k; i++) {
      const t = i / k,
        s = (i + 1) / k;
      P(t, 0);
      P(t, 1);
      P(s, 1);
      P(t, 0);
      P(s, 1);
      P(s, 0);
    }
  }

  // thin lens from a to b
  seam(ax, ay, bx, by, w, c, m, e, t1 = 1, sd = 0) {
    if (m < 0) {
      if (!(w > 0) || c[3] <= 0 || t1 <= 0 || (ax === bx && ay === by)) return;
      this.brushed = true;
      // The extra margin holds the loose brush hairs, not the damage box.
      w = m === M.BEAM ? w * 1.86 + 4 : m === M.TRACE ? w * 1.58 + 4 : m === M.FAN ? w * 1.26 + 5.2 : w * 1.56 + 7;
    }
    const dx = bx - ax,
      dy = by - ay,
      l = hyp(dx, dy) || 1,
      nx = -dy / l,
      ny = dx / l,
      k = m < 0 ? clamp(Math.ceil(l / 72), 3, 18) : 18;
    const P = (t, v) => {
      const q = t * t1;
      this.v(ax + dx * q + nx * v * w, ay + dy * q + ny * v * w, sd, l, t, v, c, m, e);
    };
    for (let i = 0; i < k; i++) {
      const t = i / k,
        s = (i + 1) / k;
      P(t, -1);
      P(t, 1);
      P(s, 1);
      P(t, -1);
      P(s, 1);
      P(s, -1);
    }
  }

  glow(x, y, r, c, e = 1) {
    this.quad(x, y, r * 2, r * 2, 0, c, M.DISC, e);
  }

  copy(from, to) {
    return this.d.slice(from * STRIDE, to * STRIDE);
  }

  // raw triangles again, moved/rotated round (ox,oy) and optionally recoloured
  put(src, tx, ty, rot, ox, oy, f) {
    const n = src.length / STRIDE;
    if (this.n + n > this.max) return;
    const d = this.d,
      cs = Math.cos(rot),
      sn = Math.sin(rot);
    let o = this.n * STRIDE;
    d.set(src, o);
    for (let i = 0; i < n; i++, o += STRIDE) {
      const x = d[o] - ox,
        y = d[o + 1] - oy,
        a = d[o + 2],
        b = d[o + 3];
      d[o] = ox + tx + x * cs - y * sn;
      d[o + 1] = oy + ty + x * sn + y * cs;
      const m = d[o + 10];
      if (m < 0 && m !== M.RETURN) this.brushed = true;
      else if (m < 5 || (m > 9.5 && m < 15.5)) {
        d[o + 2] = a * cs - b * sn;
        d[o + 3] = a * sn + b * cs;
      }
      if (f) f(d, o);
    }
    this.n += n;
  }
}

// smooth curve through control points
export function spline(p, per = 5) {
  const out = [],
    n = p.length;
  for (let i = 0; i < n - 1; i++) {
    const a = p[Math.max(0, i - 1)],
      b = p[i],
      c = p[i + 1],
      d = p[Math.min(n - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per,
        t2 = t * t,
        t3 = t2 * t;
      out.push(
        [0, 1].map(
          (j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3),
        ),
      );
    }
  }
  out.push([p[n - 1][0], p[n - 1][1]]);
  return out;
}

export const ramp = (k, n) => {
  // resample a list of radii to n points
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (k.length - 1),
      a = Math.floor(t),
      f = t - a;
    out.push(lerp(k[a], k[Math.min(k.length - 1, a + 1)], f * f * (3 - 2 * f)));
  }
  return out;
};
