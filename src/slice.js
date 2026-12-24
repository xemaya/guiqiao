// Cuts a figure's triangles along lines, for real. Every piece keeps its paint; the fresh edge glows.
import { STRIDE as S, M } from './batch.js';
import { hyp } from './util.js';
import { solid } from './figure.js';

export function cut(verts, px, py, ang, hot = [1, 0.75, 0.4, 1]) {
  const nx = -Math.sin(ang),
    ny = Math.cos(ang),
    A = [],
    B = [],
    edge = [],
    n = verts.length / S,
    tri = (i) => {
      const o = i * S;
      return verts.subarray(o, o + S);
    };
  const push = (out, v) => {
      for (let k = 0; k < S; k++) out.push(v[k]);
    },
    mid = (a, b, t) => {
      const v = new Float32Array(S);
      for (let k = 0; k < S; k++) v[k] = a[k] + (b[k] - a[k]) * t;
      v[10] = a[10];
      return v;
    };
  for (let i = 0; i + 2 < n; i += 3) {
    const v = [tri(i), tri(i + 1), tri(i + 2)],
      d = v.map((q) => (q[0] - px) * nx + (q[1] - py) * ny);
    if (d[0] >= 0 && d[1] >= 0 && d[2] >= 0) {
      v.forEach((q) => push(A, q));
      continue;
    }
    if (d[0] <= 0 && d[1] <= 0 && d[2] <= 0) {
      v.forEach((q) => push(B, q));
      continue;
    }
    if (v[0][10] === M.DISC) continue; // light does not get cut
    const up = [],
      dn = [],
      cr = [];
    for (let k = 0; k < 3; k++) {
      const a = v[k],
        b = v[(k + 1) % 3],
        da = d[k],
        db = d[(k + 1) % 3];
      if (da >= 0) up.push(a);
      if (da <= 0) dn.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
        const m = mid(a, b, da / (da - db));
        up.push(m);
        dn.push(m);
        cr.push(m);
      }
    }
    for (const [poly, out] of [
      [up, A],
      [dn, B],
    ])
      for (let k = 1; k + 1 < poly.length; k++) {
        push(out, poly[0]);
        push(out, poly[k]);
        push(out, poly[k + 1]);
      }
    if (cr.length === 2 && hyp(cr[0][0] - cr[1][0], cr[0][1] - cr[1][1]) < 80) edge.push(cr);
  }

  // a painted figure lights its edge only where there is paint
  const rim = (out, s) => {
    for (const [p, r] of edge) {
      const w = 1.8 * s,
        m = solid(p[10]);
      for (const [v, k] of [
        [p, 0],
        [r, 0],
        [r, w],
        [p, 0],
        [r, w],
        [p, w],
      ])
        out.push(v[0] + nx * k, v[1] + ny * k, 0, 0, v[4], v[5], hot[0], hot[1], hot[2], 1, m, 2.2);
    }
  };
  if (A.length) rim(A, 1);
  if (B.length) rim(B, -1);
  return [A, B].filter((q) => q.length > S * 9).map((q) => new Float32Array(q));
}

export function centre(v) {
  let x = 0,
    y = 0,
    n = 0;
  for (let i = 0; i < v.length; i += S * 3) {
    if (v[i + 10] === M.DISC) continue;
    x += v[i];
    y += v[i + 1];
    n++;
  }
  return n ? [x / n, y / n] : [v[0], v[1]];
}

// cut by several lines in turn; returns pieces with the direction they slide
export function shatter(verts, lines, max = 9) {
  let P = [{ v: verts, sx: 0, sy: 0 }];
  for (const [px, py, a] of lines) {
    const out = [];
    for (const q of P) {
      if (P.length + out.length > max) {
        out.push(q);
        continue;
      }
      const h = cut(q.v, px, py, a);
      if (h.length < 2) {
        out.push(q);
        continue;
      }
      const cx = Math.cos(a),
        cy = Math.sin(a),
        s = cy > 0 ? -1 : 1;
      h.forEach((v, i) => {
        const k = i ? -1 : 1;
        out.push({
          v,
          sx: q.sx + (i ? 0 : cx * s) - Math.sin(a) * k * 0.22,
          sy: q.sy + (i ? 0 : cy * s) + Math.cos(a) * k * 0.22,
        });
      });
    }
    P = out;
  }
  return P;
}
