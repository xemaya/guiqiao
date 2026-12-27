// Paints what is behind and in front of the play plane. What there is to paint, and in which light, a dream says in its look.js (see look.js).
import { lerp, clamp, smooth, mix, hash, PI, wob } from './util.js';
import { M } from './batch.js';
import { WATER } from './level.js';
import ART from './art.json' with { type: 'json' };

// the painting a kind of ground is made of
export const groundOf = (t) => (ART['ground_' + t] ? 'ground_' + t : 'ground_stone');
export class Scenery {
  constructor(level, look) {
    this.lv = level;
    this.look = look;
    this.looks = look.lights;
    this.grass = new Map();
    this.s = 0;
  }

  weight(x) {
    if (this.force !== undefined) return clamp(this.force, 0, this.looks.length - 1); // position in the list of looks, 0..n-1, for a camera x
    if (this.lv.lookAt) return clamp(this.lv.lookAt(x), 0, this.looks.length - 1);
    return 0;
  }

  env(x) {
    const s = (this.s = this.weight(x)),
      i = Math.min(Math.floor(s), this.looks.length - 1),
      j = Math.min(i + 1, this.looks.length - 1),
      t = smooth(0, 1, s - i),
      A = this.looks[i],
      B = this.looks[j],
      m = (k) => (Array.isArray(A[k]) ? mix(A[k], B[k], t) : lerp(A[k], B[k], t));
    const mist = m('mist');
    this.A = A;
    this.B = B;
    this.t = t;
    const kk = m('kk'),
      k = m('key')
        .slice(0, 3)
        .map((v) => v * kk);
    return {
      A,
      B,
      mix: t,
      sun: m('sun'),
      key: k,
      sky: m('sky').slice(0, 3),
      gnd: m('gnd').slice(0, 3),
      rim: m('rim').slice(0, 3),
      fog: m('fog'),
      deep: [...m('deep').slice(0, 3), 0.92],
      glint: m('glint'),
      ripple: m('ripple'),
      exp: m('exp'),
      gain: m('gain'),
      rayC: m('ray'),
      rk: m('rk'),
      mist: [...mist.slice(0, 3), mist.at(-1)], // older palettes add opacity after RGBA
      star: m('star'),
      vig: t > 0.5 ? B.vig : A.vig,
      ink: lerp(A.ink || 0, B.ink || 0, t),
      bloom: m('bloom'),
      water: this.lv.water === undefined ? WATER : this.lv.water,
      season: i + t,
    };
  }

  sunAt(r, L, pan) {
    const ar = ART[L.far][0] / ART[L.far][1];
    return [((L.sunU[0] - 0.5 - pan) * ar) / r.asp + 0.5, L.sunU[1] - (this.skyY || 0)];
  }

  back(r, env) {
    // everything behind the path
    const { A, B, mix: t } = env,
      gl = r.gl,
      cam = r.cam,
      pan = (this.pan = clamp((cam.x - this.lv.mid) * 0.0000165, -0.2, 0.2));
    const sky = (this.skyY = this.look.fixedSky ? 0 : (cam.y - 116) * 0.00016 - 0.075);
    gl.disable(gl.BLEND);
    const T = (n) => r.tex[n] && r.tex[n].tex;
    if (!T(A.far)) return;
    r.full(r.P.sky, {
      uA: T(A.far),
      uB: T(B.far) || T(A.far),
      uMix: t,
      uT: r.t,
      uPan: pan,
      uAsp: r.asp,
      uZoom: 1 + (cam.zoom - 1) * 0.12,
      uY: sky,
      uTint: [1, 1, 1, 1],
      uARa: [ART[A.far][0] / ART[A.far][1], ART[B.far][0] / ART[B.far][1]],
      uStar: env.star,
    });
    gl.enable(gl.BLEND);
    const sa = this.sunAt(r, A, pan),
      sb = this.sunAt(r, B, pan);
    this.sunS = [lerp(sa[0], sb[0], t), lerp(sa[1], sb[1], t)];
    env.sunX = cam.x + ((this.sunS[0] * 2 - 1) * r.halfW) / cam.zoom;
    const L = this.looks,
      s = this.s,
      vis = (k) => clamp(1.35 - Math.abs(s - k) * 1.6);
    const strip = (name, w, y, p, o) => {
      const h = (w * ART[name][1]) / ART[name][0],
        c = cam.x * p,
        hw = (r.halfW / (1 + (cam.zoom - 1) * p)) * 1.1;
      for (let i = Math.floor((c - hw) / w + (o.off || 0)); (i - (o.off || 0)) * w < c + hw; i++)
        r.sprite(name, (i - (o.off || 0)) * w, y, w + 1, h, p, { ...o, flip: (i & 1) !== 0 });
    };
    const fog = (a) => [env.fog[0], env.fog[1], env.fog[2], a];
    if (this.look.clouds) this.clouds(r, env, strip, fog);
    else
      for (let k = 0; k < L.length; k++) {
        const a = vis(k);
        if (a > 0.01 && L[k].mid) {
          strip(L[k].mid, 2500, -120, 0.2, {
            alpha: a,
            fog: fog(0.2),
            base: 0.35,
            sway: L[k].midSway ?? 0.3,
            off: 0.37,
          });
        }
      }
    r.mist(cam.x * 0.3 - 4000, -160, 8000, 420, 0.3, env.mist, 0.0016);
    for (const o of this.lv.props || []) if (o.p < 0.999) this.prop(r, env, o, fog);
    r.mist(cam.x * 0.8 - 4000, -170, 8000, 250, 0.8, [...env.mist.slice(0, 3), env.mist[3] * 0.75], 0.0024);
    if (env.rk > 0.01) {
      gl.blendFunc(gl.ONE, gl.ONE);
      r.full(r.P.rays, { uSun: this.sunS, uCol: [...env.rayC.slice(0, 3), env.rk], uT: r.t, uAsp: r.asp });
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
  }

  prop(r, env, o, fog) {
    const bare = this.look.bareInInk ? 1 - env.ink : 1;
    if (bare < 0.02) return;
    const [aw, ah] = ART[o.n],
      w = o.w,
      h = (w * ah) / aw;
    r.sprite(o.n, o.x * o.p - w / 2, o.y || -50, w, h, o.p, {
      flip: o.flip,
      sway: o.sway === undefined ? (o.n.startsWith('tree') ? 1 : 0) : o.sway,
      seed: o.x,
      fog: fog(o.fog === undefined ? (1 - o.p) * 0.75 : o.fog),
      base: o.base === undefined ? 0.25 : o.base,
      tint: o.tint,
      blur: o.blur || 0,
      glow: o.glow || 0,
      alpha: bare,
    });
  }

  clouds(r, env, strip, fog) {
    const cam = r.cam;
    strip('cloud_a', 2600, -190, 0.14, { alpha: 0.3, fog: fog(0.75), sway: 0.6, off: 0.2 + r.t * 0.004 });
    strip('cloud_a', 3300, -330, 0.32, { alpha: 0.52, fog: fog(0.62), sway: 0.6, off: 0.6 + r.t * 0.007 });
    for (const o of this.lv.beasts || []) {
      if (!ART[o.n]) continue;
      const a = clamp(o.a(cam.x, this.s));
      if (a < 0.01) continue;
      const b = r.t * 0.35 + o.p * 9,
        [aw, ah] = ART[o.n],
        w = o.w,
        h = (w * ah) / aw;
      r.sprite(
        o.n,
        cam.x * o.p + o.off + Math.sin(b * 0.31) * 130 - w / 2,
        o.y + Math.sin(b) * 26 - (1 - a) * 160,
        w,
        h,
        o.p,
        { flip: o.flip, fog: fog(o.fog || 0.2), sway: 1.1, seed: 3, alpha: a, base: 0.1 },
      );
    }
    strip('cloud_a', 3000, -400, 0.62, { alpha: 0.62, fog: fog(0.53), sway: 0.7, off: 0.1 + r.t * 0.011 });
  }

  // the path itself: painted blocks, their mirror image in the water, and the living edge
  near(r, env) {
    const cam = r.cam,
      hw = (r.halfW / cam.zoom) * 1.05,
      wl = env.water;
    for (const o of this.lv.props || [])
      if (o.p >= 0.999) this.prop(r, env, { ...o, fog: o.fog || 0 }, (a) => [env.fog[0], env.fog[1], env.fog[2], a]);
    for (const g of this.lv.plats) {
      if (g.x1 < cam.x - hw || g.x0 > cam.x + hw || g.hide) continue;
      if (g.skin) {
        // The lip of each hanging island is the collision surface. Wide
        // platforms share a continuous lip with several tapered reefs below.
        const N = Math.max(1, Math.round((g.x1 - g.x0) / 1040));
        const w = (g.x1 - g.x0) / N;
        for (let i = 0; i < N; i++) {
          const h = Math.min(391, w * (0.31 + 0.12 * hash(i * 31 + g.x0)));
          r.sprite(g.skin, g.x0 + i * w - 2, g.y - h - 12, w + 4, h, 1, { flip: i & 1, tint: [0.8, 0.78, 0.86, 1] });
        }
      }
      const n = groundOf(g.t),
        [aw, ah] = ART[n],
        tw = 1150,
        th = (tw * ah) / aw,
        H = g.skin ? 22 : g.h || 62,
        v1 = this.look.crop[g.t] || 1,
        v0 = Math.max(0, v1 - H / th);
      const bare = g.tint || this.look.groundTint,
        tint = this.look.groundInk ? mix(bare, this.look.groundInk, env.ink) : bare;
      // The spine is one long animal. Keep the walkable rim at its
      // actual height while the underside curves back into the cloud.
      // A single UV span gives the wash a continuous world coordinate.
      if (g.t === 'kun') {
        const width = g.x1 - g.x0,
          depth = H * 1.94;
        r.sprite(n, g.x0, g.y - depth, width, depth, 1, {
          uv: [0, v0, width / tw, v1],
          tint,
          flank: true,
          fog: [...env.fog.slice(0, 3), this.look.groundFog],
        });
        continue;
      }
      for (let i = Math.floor(g.x0 / tw); i * tw < g.x1; i++) {
        const a = Math.max(g.x0, i * tw),
          b = Math.min(g.x1, (i + 1) * tw);
        if (b <= a) continue;
        const fl = i & 1,
          ua = (a - i * tw) / tw,
          ub = (b - i * tw) / tw,
          uv = fl ? [1 - ua, v0, 1 - ub, v1] : [ua, v0, ub, v1];
        r.sprite(n, a, g.y - H, b - a + 0.6, H, 1, {
          uv,
          tint,
          fog: [env.gnd[0], env.gnd[1], env.gnd[2], this.look.groundFog],
        });
        if (g.y - H < wl + 260 && wl > -9000)
          r.sprite(n, a, 2 * wl - g.y, b - a + 0.6, H, 1, {
            uv: [uv[0], uv[3], uv[2], uv[1]],
            tint: tint.map((v, k) => (k < 3 ? v * 0.7 : 1)),
            alpha: 0.88,
            fog: [env.deep[0], env.deep[1], env.deep[2], 0.3],
          });
      }
    }
  }

  edge(b, env, cam, hw, movers, t) {
    // grass, snow caps and block ends, as triangles
    const s = env.season,
      paper = env.ink > 0.5,
      cold = this.look.snow,
      winter = cold > 0 ? smooth(cold - 0.55, cold, s) : 0;
    for (const g of this.lv.plats) {
      const x0 = Math.max(g.x0, cam.x - hw),
        x1 = Math.min(g.x1, cam.x + hw);
      if (x1 <= x0 || g.hide || g.skin) continue;
      const H = g.h || 62;
      // Flush sections (e.g. dry riverbed meeting the deck) have no projecting stone end.
      if (!g.flush && g.t !== 'kun') {
        if (g.float || g.x0 > cam.x - hw) this.end(b, g.x0, g.y, H, -1, env, g.t === 'wood' || g.t === 'dock');
        if (g.float || g.x1 < cam.x + hw) this.end(b, g.x1, g.y, H, 1, env, g.t === 'wood' || g.t === 'dock');
      }
      if (g.root) {
        // the root of an island: hanging rock and vines
        const W = g.x1 - g.x0,
          n = Math.max(8, Math.round(W / 46)),
          top = [],
          bot = [];
        for (let i = 0; i <= n; i++) {
          const u = i / n,
            X = lerp(g.x0 + 2, g.x1 - 2, u),
            k = Math.sin(PI * u) ** 0.6;
          top.push([X, g.y - H + 6, 0]);
          bot.push([
            X + (hash(i + g.x0) - 0.5) * 20,
            g.y - H - k * (50 + W * 0.09) * (0.55 + 0.75 * hash(i * 3.3 + g.x0)),
          ]);
        }
        for (let i = 0; i < n; i++)
          b.shape(
            [top[i], top[i + 1], [...bot[i + 1], 1], [...bot[i], 1]].map((q, j) => (j < 2 ? q : [q[0], q[1]])),
            mix([0.03, 0.07, 0.13, 1], [0.05, 0.12, 0.17, 1], hash(i + 7)),
            M.BODY,
            0,
            14,
          );
        for (let i = 1; i < n; i += 1) {
          const L = 40 + hash(i * 5.1 + g.x0) * 90,
            sw = Math.sin(t * 1.1 + i) * 6;
          b.tube(
            [
              [bot[i][0], bot[i][1] + 8],
              [bot[i][0] + sw * 0.4, bot[i][1] - L * 0.5],
              [bot[i][0] + sw, bot[i][1] - L],
            ],
            [1.6, 1.3, 0.4],
            [0.06, 0.2, 0.15, 1],
            M.BODY,
            0.02,
            0,
          );
        }
      }
      const step = paper ? 26 : 5.2;
      if (g.bare) continue;
      for (let i = Math.ceil(x0 / step); i * step < x1; i++) {
        const h = hash(i + g.y * 3.1),
          h2 = hash(i * 1.7 + 5),
          x = i * step + (h - 0.5) * step;
        if (h2 < 0.16) continue;
        const k = clamp(Math.floor(this.weight(x) + 0.5 + (h2 - 0.5) * 0.7), 0, this.looks.length - 1),
          G = this.looks[k],
          tuft = Math.sin(x * 0.011 + g.y) * 0.5 + 0.5,
          wn = k === cold;
        let L = (9 + h * 15) * (0.45 + tuft * 1.1) * (wn ? 0.5 : 1);
        if (h > 0.93 && !wn) L *= 1.7;
        let bend = wob(t * 1.3 + x * 0.006, 0) * 0.3 + Math.sin(t * 2.4 + x * 0.045) * 0.1 + (h2 - 0.5) * 0.7;
        for (const m of movers) {
          const d = x - m.x,
            near = Math.abs(d) < 70 && Math.abs(m.y - g.y) < 40;
          if (near) bend += (m.vx * 0.0016 + Math.sign(d) * 0.35) * (1 - Math.abs(d) / 70);
        }
        const c = mix(G.grass[0], G.grass[1], h2),
          tx = x + Math.sin(bend) * L,
          ty = g.y + Math.cos(bend) * L,
          mx = x + Math.sin(bend * 0.4) * L * 0.55,
          my = g.y + L * 0.55,
          w = 1.7 + h * 1.1;
        b.v(x - w, g.y - 3, 0, 0, 0, -1, c, M.LEAF, 0);
        b.v(x + w, g.y - 3, 0, 0, 0, 1, c, M.LEAF, 0);
        b.v(mx, my, 0, 0, 0.6, 0.6, c, M.LEAF, 0);
        b.v(x - w, g.y - 3, 0, 0, 0, -1, c, M.LEAF, 0);
        b.v(mx, my, 0, 0, 0.6, 0.6, c, M.LEAF, 0);
        b.v(tx, ty, 0, 0, 1, 0, c, M.LEAF, 0);
        if (h > 0.9 && !paper && !wn) b.quad(tx, ty, 6.5, 6.5, h * 9 + bend, G.bloom, M.PETAL, 0.25, h * 6 + t * 0.4);
        if (paper && h > 0.9) b.quad(tx, ty, 5, 5, h * 9, G.bloom, M.PETAL, 0.2, h);
      }
      if (winter > 0.02) {
        const pts = [],
          rad = [];
        for (let x = Math.floor(x0 / 24) * 24; x <= x1 + 24; x += 24) {
          const X = clamp(x, g.x0, g.x1),
            w = clamp((this.weight(X) - (cold - 0.55)) * 2.4);
          pts.push([X, g.y - 1]);
          rad.push([(3 + hash(Math.round(X / 24)) * 5) * w, (3 + hash(Math.round(X / 24) + 9) * 9) * w]);
        }
        if (pts.length > 1) b.tube(pts, rad, [0.75, 0.82, 0.95, 1], M.BODY, 0.02, 0);
      }
    }
  }

  end(b, x, y, H, d, env, wood) {
    const pa = env.ink > 0.5,
      c = pa ? [0.05, 0.05, 0.05, 1] : wood ? [0.06, 0.018, 0.014, 1] : [0.1, 0.17, 0.2, 1],
      g = [0.8, 0.42, 0.1, 1];
    if (wood && !pa) {
      b.shape(
        [
          [x - d * 14, y + 1, 0],
          [x + d * 4, y + 1.5],
          [x + d * 10, y - H * 0.25],
          [x + d * 8, y - H * 0.6],
          [x + d * 1, y - H * 0.95],
          [x - d * 14, y - H, 0],
        ],
        c,
        M.BODY,
        0,
        5,
      );
      b.tube(
        [
          [x - d * 13, y + 1],
          [x - d * 13, y - H],
        ],
        [2.4, 2.4],
        g,
        M.BODY,
        0.06,
        0,
      );
      b.tube(
        [
          [x + d * 6, y - H * 0.4],
          [x + d * 7, y - H * 0.8],
          [x + d * 6, y - H * 1.4],
        ],
        [1, 1, 3],
        [0.7, 0.03, 0.03, 1],
        M.BODY,
        0.1,
      );
    } else
      b.shape(
        [
          [x - d * 2, y + 1, 0],
          [x + d * 3, y + 1.5],
          [x + d * 7, y - H * 0.18],
          [x + d * 4, y - H * 0.42],
          [x + d * 7, y - H * 0.6],
          [x + d * 1, y - H * 0.88],
          [x - d * 2, y - H, 0],
        ],
        c,
        M.BODY,
        0,
        7,
      );
  }

  fore(r, env) {
    // dark blurred frame in front of everything
    if (this.noFore) return;
    for (const o of this.lv.frames || []) {
      const [aw, ah] = ART[o.n],
        w = o.w,
        h = (w * ah) / aw,
        y = o.low ? o.y : r.camP(o.p)[1] + r.halfH + 24 - h;
      r.sprite(o.n, o.x * o.p - w / 2, y, w, h, o.p, {
        flip: o.flip,
        sway: 1.4,
        seed: o.x,
        blur: 3.2,
        tint: [0.3, 0.3, 0.36, 1],
        edge: 0.22,
        alpha: 0.96,
      });
    }
  }
}
