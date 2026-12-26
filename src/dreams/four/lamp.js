// 宵烛一挑灯芯，十万盏灯齐亮. Played live: every shot is a function of the time, nothing is stored between two frames.
import { clamp, lerp, inv, smooth, hash } from '../../util.js';
import { Figure, place, mix3 } from '../../live/stage.js';
import { LEAP_LIGHT, SWOOP, leapDepth, diveAt, diveTransform, expression, wickAction, WICK, FIRE, PIN, SOCKET } from './lamp-motion.js';

// figures that really move: a short take each, made from the one drawing of the figure
const TAKES = ['dieWind', 'maskWind', 'zhuShout', 'zhuSwoop', 'zhuHover'];
const ART = ['cityL', 'cityD', 'cityLs', 'cityDs', 'leap', 'face', 'blink', 'talk', 'lamp', 'hand', 'eave', 'stump', 'ice', 'lantern', 'plank'];
const h = (n) => hash(n),
  io = (t) => t * t * (3 - 2 * t),
  out = (t) => 1 - (1 - t) ** 3;
const NIGHT = [0.3, 0.4, 0.72],
  WARM = [1.5, 0.72, 0.24],
  COLDRIM = [0.35, 0.55, 1.0];

// the street picture: vanishing point, height of the eye over the ice, half the width, how far it goes
const STREET = { lit: 'cityL', dark: 'cityD', pic: [0.8889, 0.5, 0, -0.327], box: [1.6, 12.3, 100, 0], shift: 1.9 };

const HER = [-0.42, -1.5, -3.8]; // where she stands
// ---- shots: [from, to, draw]
const LONG = 32;
class LampScene {
  constructor(st) {
    this.st = st;
    const T = st.takes;
    this.die = (t, o) => T.dieWind.draw(t * 1.12, HER[0], HER[1], HER[2], { h: 1.9, foot: [0.44, 0.95], loop: true, round: 0.5, ...o });
    // Pivot the lamp about the ring in her hand. The face never shares
    // a depth gradient with the skirt.
    this.leap = new Figure(st, 'leap', {
      h: 2,
      foot: LEAP_LIGHT,
      nx: 48,
      ny: 48,
      deep: leapDepth,
      joints: [{ at: [0.126, 0.495], mid: LEAP_LIGHT, reach: [0.101, 0.192], soft: 0.32, turn: () => this.swing }],
      strands: [
        { path: [[0.35, 0.29], [0.47, 0.27], [0.6, 0.19], [0.72, 0.13]], wide: 0.075, amp: 0.045, speed: 7, len: 5, fan: 0.6 },
        { path: [[0.33, 0.28], [0.42, 0.24], [0.5, 0.13]], wide: 0.03, amp: 0.04, speed: 8, len: 6 },
        { path: [[0.6, 0.38], [0.7, 0.3], [0.77, 0.26]], wide: 0.09, amp: 0.02, speed: 6, len: 4 },
        { path: [[0.5, 0.48], [0.68, 0.42], [0.9, 0.4]], wide: 0.17, amp: 0.028, speed: 6.4, len: 5, fan: 0.2 },
        { path: [[0.2, 0.5], [0.32, 0.58], [0.45, 0.62]], wide: 0.06, amp: 0.022, speed: 6.6, len: 4 },
        { path: [[0.15, 0.76], [0.18, 0.82], [0.24, 0.87]], wide: 0.04, amp: 0.02, speed: 7, len: 4 },
      ],
    });
    this.open = {}; // how the picture before it is cut away, see live.js
  }

  // ---- things the shots share
  halo(x, y, z, k, r = 1) {
    const st = this.st,
      f = k * (0.94 + 0.06 * Math.sin(st.t * 11) * Math.sin(st.t * 7.3));
    st.dot(x, y, z, 0.05 * r, [6, 4.2, 2.2], f);
    st.dot(x, y, z, 0.24 * r, [1.5, 0.72, 0.22], f * 0.8);
    st.dot(x, y, z, 1.1 * r, [0.34, 0.15, 0.042], f * 0.6);
    st.dot(x, y, z, 3.0 * r, [0.06, 0.024, 0.008], f * 0.6);
    st.flush();
  }

  // embers that stay behind on the way the lamp has come; way(q) = where it was q seconds ago
  trail(t, way, { n = 150, life = 1.3, k = 1, seed = 0, spread = 0.16, size = 0.011 } = {}) {
    const st = this.st;
    for (let i = 0; i < n; i++) {
      const every = life / n,
        q = (((t + i * every) % life) + life) % life,
        id = i + n * Math.floor((t + i * every) / life),
        p = way(q);
      if (!p) continue;
      const e = h(id * 3.3 + seed),
        a = h(id * 5.7 + seed) * 6.283,
        r = spread * (0.25 + e) * (0.2 + q),
        g = 1 - q / life;
      st.dot(p[0] + Math.cos(a) * r + 0.5 * q * q * 0.5, p[1] + Math.sin(a) * r - 0.12 * q, p[2] + Math.cos(a * 3) * r, size * (0.5 + e) * (0.4 + 0.6 * g), [4.2, 2.0, 0.6], g * g * k * (0.5 + 0.5 * Math.sin(q * 20 + e * 30) ** 2));
    }
    st.flush();
  }

  ice(o, eat = 0) {
    const st = this.st;
    [
      [-8.2, -14.5, 3.6, 1, 0.5],
      [8.4, -14.2, 3.4, 0, 0.5],
      [-2.6, -13.2, 3.5, 0, 0.62],
      [3.4, -12.8, 3.3, 1, 0.62],
      [-7.2, -11.0, 2.5, 1, 0.82],
      [7.0, -10.8, 2.4, 0, 0.82],
      [-3.0, -10.2, 2.2, 0, 0.92],
      [3.1, -9.9, 2.1, 1, 0.92],
      [0.2, -9.7, 1.75, 0, 1],
    ].forEach(([x, z, hh, flip, k], i) =>
      st.hang('ice', x, -1.98, z, hh, { ...o, flip, tint: o.tint.map((v) => v * k), eat: eat ? clamp(eat * 1.3 - (8 - i) * 0.036) : 0 }),
    );
  }

  bridge(t, t0, lit = 1) {
    const st = this.st,
      N = 77;
    for (let i = 0; i < N; i++) {
      const z = -36 + i * 0.42,
        a = inv(t0 + i * 0.024, t0 + i * 0.024 + 0.5, t);
      if (a <= 0) continue;
      const k = out(a),
        m = place((1 - k) * (h(i) - 0.5) * 1.6, -1.42 + (1 - k) * (0.9 + h(i + 9)), z, { pitch: -Math.PI / 2 + (1 - k) * (h(i + 3) - 0.5) * 5, roll: (1 - k) * (h(i + 5) - 0.5) * 2 });
      for (let q = 0; q < 3; q++) (m[q] *= 3), (m[4 + q] *= 0.375);
      st.board('plank', m, { heat: (1 - smooth(0.2, 1, a)) * 1.1 + 0.55 * Math.exp(-3 * Math.max(0, t - t0 - i * 0.024 - 0.4)) + 0.1, seed: [0.003, 0.195, 0.4, 0.607, 0.812][(i * 3) % 5], tint: mix3([0.25, 0.3, 0.5], [1.0, 0.74, 0.6], lit), alpha: Math.min(1, a * 4) });
    }
    for (let i = 0; i < 26; i++) {
      const z = -36 + i * 1.22,
        a = inv(t0 + i * 0.07, t0 + i * 0.07 + 0.6, t);
      if (a <= 0) continue;
      for (const s of [-1, 1]) {
        for (let q = 0; q < 5; q++) st.dot(s * 1.56, -1.42 + q * 0.1 * a, z, 0.022, [2.2, 1.15, 0.36], a * 0.8);
        st.dot(s * 1.56, -0.93, z, 0.06, [4.4, 2.5, 1.0], a);
        st.dot(s * 1.56, -0.93, z, 0.34, [0.7, 0.32, 0.1], a);
      }
    }
    st.flush();
  }

  // ice that turned to sparks
  sparks(t, t0, { n = 1100, w = 7.6, top = 2.6, z = -10.5, life = 7 } = {}) {
    const st = this.st;
    for (let i = 0; i < n; i++) {
      const a = h(i * 2.3 + 11) * 2 - 1,
        b = h(i * 4.1 + 12),
        e = h(i * 6.7 + 13),
        born = t0 + 0.15 + Math.abs(a) * 0.35 + e * 0.8,
        q = t - born;
      if (q < 0) continue;
      const k = q / (life * (0.5 + e * 0.6));
      if (k > 1) continue;
      const g = 1 - Math.exp(-q * 1.4),
        sw = 0.5 + 1.6 * g,
        x = a * w * (1 - 0.35 * b) + Math.sin(q * 0.9 + e * 30) * 0.7 * g + a * g * 2.4,
        y = -1.6 + b * top * (1 - Math.abs(a) * 0.5) + (0.5 + e * 1.1) * q * 0.62 + Math.sin(q * 1.7 + b * 30) * 0.3 * g,
        zz = z + (h(i * 9.1) - 0.5) * 2 + Math.cos(q * 0.8 + a * 20) * sw + g * h(i * 3.7) * 6.5,
        bl = 0.55 + 0.45 * Math.sin(q * (3 + 5 * e) + e * 60),
        r = 0.02 + 0.022 * h(i * 8.3);
      const f = Math.min(1, q * 5) * (1 - k) ** 0.6 * (0.35 + 0.65 * bl);
      st.dot(x, y, zz, r, [3.4, 1.75, 0.5], f);
      st.dot(x, y, zz, r * 5, [0.42, 0.19, 0.05], f * 0.7);
    }
    st.flush();
  }

  // rows of far lights thrown out of focus, for the close-ups
  bokeh(t, on, { n = 230, z0 = -6, seed = 0, k = 1 } = {}) {
    const st = this.st,
      c = st.cam;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1,
        d = h(i * 3.3 + seed),
        z = z0 - d * 34,
        x = c.x + side * (3.2 + h(i * 5.9 + seed) * 1.6) * (0.75 + d * 1.5),
        y = c.y - 1.6 + Math.floor(h(i * 7.1 + seed) * 9) * 0.55 * (0.8 + d),
        tw = 0.85 + 0.15 * Math.sin(t * 3 + i * 5),
        lit = smooth(d * 0.5, d * 0.5 + 0.25, on);
      const r = 0.2 + 0.09 * -z * 0.35;
      st.dot(x, y, z, r, [1.0 * k, 0.36 * k, 0.085 * k], lit * 0.62 * tw, 0.15);
    }
    st.flush(1);
  }

  far(on, x = 0, y = 0, hh = 7.4) {
    const o = { tint: [0.8, 0.85, 1] },
      c = this.st.cam;
    if (on < 1) this.st.hang('cityDs', c.x * 0.7 + x, y - hh / 2, -7, hh, o);
    if (on > 0) this.st.hang('cityLs', c.x * 0.7 + x, y - hh / 2, -7, hh, { tint: [1.05, 0.98, 0.95], alpha: on });
  }

  frameLanterns(t, lit) {
    // strings that hang into the picture from above, close to us
    const st = this.st;
    [[-3.1, 2.55, -4.6, 0.62], [-2.45, 2.75, -6.2, 0.62], [3.05, 2.6, -5.0, 0.62], [2.6, 2.9, -7.4, 0.62]].forEach(([x, y, z, s], i) => {
      const a = 0.09 * Math.sin(t * 1.5 + i * 1.9) + 0.05 * Math.sin(t * 2.6 + i),
        d = Math.hypot(x - st.wave[0], y - st.wave[1], z - st.wave[2]),
        on = smooth(-0.5, 1.2, st.wave[3] - d) * lit;
      const m = place(x + Math.sin(a) * s, y - s * 1.5, z, { roll: a });
      const T = st.tex.lantern;
      for (let q = 0; q < 3; q++) (m[q] *= (s * 1.5 * T.w) / T.h), (m[4 + q] *= s * 1.5);
      st.card('lantern', m, { tint: mix3([0.05, 0.065, 0.12], [1.5, 1.25, 1.05], on), glow: on * 1.8, blur: 1.2, rim: mix3([0.1, 0.14, 0.26], [0, 0, 0], on), rimD: [0, 1] });
      st.gl.bindVertexArray(st.sq);
      st.gl.drawArrays(st.gl.TRIANGLES, 0, 6);
      st.dot(x, y - s * 0.95, z, 1.0, [0.5, 0.17, 0.045], on * 0.5);
    });
    st.flush();
  }

  // ---- 1 the storm: she stands where the bridge ends
  storm(t, p) {
    const st = this.st;
    st.wave = [0, 0, 0, -99];
    st.begin({ x: lerp(0.5, 0.16, io(p)), y: lerp(0.32, 0.06, io(p)), z: lerp(0.75, -0.75, io(p)), k: 0.46, yaw: lerp(0.05, 0.01, p), roll: 0.006 * Math.sin(t * 1.1) }, t);
    const see = smooth(0, 0.7, p);
    st.room({ ...STREET, dim: 0.9, darkC: [0.62, 0.72, 0.95], fog: lerp(0.07, 0.026, see), fogC: [0.012, 0.018, 0.036], spark: 0.2 });
    this.ice({ tint: [0.15, 0.2, 0.33], fog: 0.3, fogC: [0.012, 0.018, 0.036] });
    st.snow({ n: 2400, wind: [12, -3.2, 2], cold: 0.3, box: [30, 14, 24], size: 0.017, seed: 40 });
    st.hang('stump', 0, -2.14, -3.9, 4.6, { tint: [0.2, 0.27, 0.45], fade: 0 });
    this.die(t, { tint: [0.17, 0.2, 0.32], rim: [0.2, 0.3, 0.55], rimD: [-0.8, 0.6] });
    st.snow({ n: 700, wind: [13, -3.4, 2.4], cold: 0.5, box: [14, 8, 6], size: 0.0085, seed: 90 });
    st.end({ exp: 1.15, vig: 0.7, lift: [0.0, 0.03, 0.09], ...this.open });
  }

  // ---- 2 a bean of light hops along the ridge; where it stops, the lamp opens her out of its light, and she shouts
  bean(t, p, s) {
    const st = this.st;
    st.wave = [0, 0, 0, -99];
    const X = (u) => (u - 0.5) * 8.71,
      Y = (v) => -2.45 + (1 - v) * 4.9,
      HOPS = [[0.62, 0.3], [0.5, 0.265], [0.43, 0.315], [0.355, 0.315], [0.285, 0.305], [0.2068, 0.2275]],
      go = clamp((s - 0.15) / 0.95) * (HOPS.length - 1),
      a = Math.min(HOPS.length - 2, Math.floor(go)),
      f = go - a,
      here = [X(lerp(HOPS[a][0], HOPS[a + 1][0], f)), Y(lerp(HOPS[a][1], HOPS[a + 1][1], f)) + 0.62 * f * (1 - f), -4.86],
      grow = smooth(1.05, 1.85, s),
      on = 0.35 * smooth(0.05, 0.3, s) + 0.65 * smooth(0.95, 1.5, s),
      flick = 0.9 + 0.1 * Math.sin(t * 17) * Math.sin(t * 9.1);
    const q = io(clamp(p * 1.08));
    st.begin({ x: lerp(-0.3, -1.86, q), y: lerp(-0.15, 1.13, q), z: lerp(0.3, -2.62, q), k: 0.42, roll: lerp(0.014, -0.014, p) }, t);
    st.snow({ n: 900, wind: [9, -2.6, 1], cold: 0.2, box: [34, 18, 24], size: 0.024, seed: 17 });
    // she leans out, further with the second shout
    const lean = 0.05 * smooth(1.7, 2.1, s) + 0.07 * smooth(2.45, 2.9, s),
      take = st.takes.zhuShout,
      gx = X(0.262),
      gy = Y(0.352),
      H = 1.06,
      // The final three source frames clip the lamp on the left edge.
      picture = grow > 0 && take.position((s - 0.95) * 0.86, gx, gy, -4.9, { h: H, foot: [0.47, 0.94], roll: lean }),
      L = picture ? picture.light : here;
    st.hang('eave', 0, -2.45, -5, 4.9, { tint: [0.34, 0.42, 0.66], lamp: [L[0], L[1], -4.75, 0.55 + 0.5 * grow], lampC: [2.1 * on * flick, 1.05 * on * flick, 0.36 * on * flick] });
    st.snow({ n: 1100, wind: [9, -2.6, 1], cold: 0.34, box: [26, 14, 20], size: 0.024, seed: 7 });
    // light runs in from all sides, then out through her
    if (s > 0.8 && s < 2.1)
      for (let i = 0; i < 170; i++) {
        const b = 0.85 + h(i * 2.1) * 0.6,
          k = (s - b) / 0.42;
        if (k < 0 || k > 1) continue;
        const r = (1 - k * k) * (0.35 + 0.8 * h(i * 3.7)),
          w = h(i * 5.9) * 6.283 + k * 2.6;
        st.dot(L[0] + Math.cos(w) * r, L[1] + Math.sin(w) * r * 0.8, -4.85, 0.007 + 0.006 * h(i), [4, 2, 0.6], k * 0.9);
      }
    st.flush();
    if (grow > 0)
      take.drawAt(picture, {
        near: 0.62, round: 0.9,
        born: grow < 1 ? -0.1 + 1.75 * grow : null,
        tint: [0.2, 0.19, 0.27], lampC: [0.62 * flick, 0.4 * flick, 0.21 * flick], rim: [0.16, 0.26, 0.55], rimD: [1, 0.4],
      });
    this.halo(L[0], L[1], L[2], (0.5 * smooth(0.02, 0.2, s) + 0.1 * grow + 1.7 * Math.exp(-(((s - 1.3) / 0.16) ** 2))) * flick, 0.42 - 0.1 * grow);
    if (s < 1.7)
      this.trail(t, (b) => {
        const g = clamp((s - b - 0.15) / 0.95) * (HOPS.length - 1),
          c = Math.min(HOPS.length - 2, Math.floor(g)),
          e = g - c;
        return s - b < 0.15 ? null : [X(lerp(HOPS[c][0], HOPS[c + 1][0], e)), Y(lerp(HOPS[c][1], HOPS[c + 1][1], e)) + 0.62 * e * (1 - e), -4.86];
      }, { n: 90, life: 0.8, spread: 0.12, size: 0.009 });
    st.snow({ n: 700, wind: [10, -3, 1.6], cold: 0.55, box: [12, 7, 5], size: 0.013, seed: 21, lamp: [...L, 0.1 * on] });
    st.end({ exp: 1.15, vig: 0.7, lift: [0, 0.02, 0.07] });
  }

  // ---- 3a she jumps: out of the depth, past the roofs, right up to the glass
  dive(t, p, s) {
    const st = this.st;
    st.wave = [0, 0, 0, -99];
    const g = diveAt(p), follow = smooth(0, 1, p);
    st.begin({ x: lerp(0.5, 0.39 + 0.05 * Math.sin(t * 0.6), follow), y: lerp(0.9, 0.82, follow),
      z: lerp(0.35, 0.78, follow), yaw: 0.12 * follow, k: lerp(0.4, 0.42, follow), roll: lerp(0.05, -0.055, follow) }, t);
    this.swing = -0.25 * (1 - smooth(0.06, 0.81, p)) + 0.062 * Math.sin(p * 2 * Math.PI);
    const m = diveTransform(p),
      L = this.leap.bend(t, 1.3).world(m, ...LEAP_LIGHT),
      lit = { lamp: [L[0], L[1], L[2], 2.6], lampC: [1.5, 0.75, 0.27] };
    st.hang('eave', 4.2, 1.2, -13.5, 7.5, { tint: [0.17, 0.22, 0.38], blur: 1.4, fade: 0.4, ...lit });
    st.hang('eave', -5.6, -3.4, -10.5, 6.4, { flip: 1, tint: [0.13, 0.17, 0.3], blur: 1.8, fade: 0.4, ...lit });
    st.snow({ n: 1300, wind: [-5, 3.4, 7], cold: 0.4, box: [20, 12, 16], size: 0.02, seed: 60, lamp: [...L, 0.3] });
    this.trail(s, (q) => {
      if (s - q < 0) return null;
      const b = diveAt((s - q) / 1.1);
      return [b[0] + L[0] - g[0], b[1] + L[1] - g[1], b[2] + L[2] - g[2]];
    }, { n: 240, life: 0.9, spread: 0.4, size: 0.016 });
    this.leap.draw(m, {
      round: 0.9, lamp: [...L, 0.85], lampC: [0.72, 0.45, 0.24], tint: [0.25, 0.24, 0.33], rim: [0.2, 0.32, 0.66], rimD: [0.8, 0.6],
    });
    this.halo(...L, 0.5 + 1.2 * smooth(0.9, 1, p), 0.4 + 0.11 * smooth(0.85, 1, p));
    st.snow({ n: 700, wind: [-6, 4, 9], cold: 0.5, box: [7, 5, 4], size: 0.009, seed: 75, lamp: [...L, 0.16] });
    st.end({ exp: 1.12, vig: 0.6, lift: [0, 0.015, 0.05], flash: 0.95 * smooth(0.93, 1, p), flashC: [1, 0.95, 0.84] });
  }

  // ---- 3b she brakes in the air: legs down, skirt up, and hangs there
  brake(t, p, s) {
    const st = this.st;
    st.wave = [0, 0, 0, -99];
    const fall = Math.exp(-s * 1.5), // how much of the speed is left
      y = 0.92 * fall - 0.05 * Math.sin(s * 1.9) * (1 - fall),
      x = 0.12 + 0.55 * fall;
    st.begin({ x: 0.05 + 0.34 * fall + 0.05 * Math.sin(t * 0.6), y: 0.8 * fall + lerp(0.02, 0.06, p), z: lerp(0.78, 0.02, io(p)), yaw: lerp(0.12, -0.035, io(p)), k: 0.42, roll: lerp(-0.055, 0.014, io(p)) }, t);
    const take = st.takes.zhuSwoop,
      z = lerp(-2.05, -2.75, smooth(0, 0.8, p)),
      picture = take.position(s * 1.04, x, y, z, { ...SWOOP, roll: -0.1 * fall + 0.02 * Math.sin(s * 1.3) }),
      L = picture.light,
      lit = { lamp: [L[0], L[1], L[2] - 3, 3.4], lampC: [0.7, 0.35, 0.12] };
    st.hang('eave', 3.6, 0.1 + 0.9 * fall, -11, 7.5, { tint: [0.15, 0.19, 0.33], blur: 2.6, fade: 0.45, ...lit });
    st.hang('eave', -4.8, -3.6 + 1.6 * fall, -9, 5.8, { flip: 1, tint: [0.12, 0.15, 0.27], blur: 3, fade: 0.45, ...lit });
    st.snow({ n: 1200, wind: [3.2, 0.5 + 3 * fall, 0.4], cold: 0.4, box: [20, 12, 16], size: 0.022, seed: 60 });
    // she stops, the snow around her does not: it is thrown out on all sides
    for (let i = 0; i < 520; i++) {
      const a = h(i * 2.7) * 6.283,
        q = s - 0.04 - h(i * 4.9) * 0.3;
      if (q < 0) continue;
      const v = 1.1 + 2.6 * h(i * 6.1),
        e = Math.exp(-q * 2.3),
        r = 0.55 + v * (1 - e),
        k = 1 - q / (1.0 + 0.9 * h(i));
      if (k <= 0) continue;
      const ca = Math.cos(a),
        sa = Math.sin(a) * 0.72,
        w = 0.006 + 0.034 * v * e;
      st.dot(x + 0.15 + ca * r, y + 0.2 + sa * r - 0.16 * q * q, z + 0.5 * (h(i * 9) - 0.45) * r, 0.006 + 0.011 * h(i * 8), [0.86, 0.84, 0.94], k * k * 0.55, 0.35, ca * w, sa * w, 0);
    }
    st.flush();
    take.drawAt(picture, { near: 0.95, round: 0.85, tint: [0.27, 0.26, 0.35], lampC: [0.6, 0.38, 0.2], rim: [0.07, 0.13, 0.3], rimD: [1, 0.35] });
    this.halo(...L, 0.5, 0.42);
    this.trail(t, (q) => (s < q ? null : [L[0] + 0.55 * (Math.exp(-(s - q) * 1.5) - fall), L[1] + 0.92 * (Math.exp(-(s - q) * 1.5) - fall), z + 0.02]), { n: 130, life: 1.1, spread: 0.2, size: 0.0085, seed: 5 });
    st.snow({ n: 800, wind: [3.6, 0.8 + 3.4 * fall, 0.8], cold: 0.5, box: [7, 5, 3.4], size: 0.011, seed: 75, lamp: [...L, 0.16] });
    st.end({ exp: 1.12, vig: 0.6, lift: [0, 0.015, 0.05], flash: 0.95 * (1 - smooth(0, 0.2, s)), flashC: [1, 0.95, 0.84] });
  }

  // ---- 4 the wick
  wick(t, p, s) {
    const st = this.st;
    st.wave = [0, 0, 0, -99];
    const motion = this.touch = wickAction(s);
    const { lift, burst, heat, roll } = motion;
    st.begin({ x: lerp(-0.04, 0.03, io(p)), y: 0.03, z: lerp(-0.3, -0.62, io(p)), k: 0.42, roll: lerp(0.012, -0.01, p) }, t);
    const big = 0.32 + 0.58 * lift + 1.4 * burst,
      fl = 1 + 0.08 * Math.sin(t * 13) + 0.05 * Math.sin(t * 23.7);
    const glow = 0.32 + 0.68 * lift + 2.2 * burst + 0.14 * heat;
    this.lampFig ||= new Figure(st, 'lamp', {
      h: 1.36,
      foot: [0.503, 0.475],
      nx: 72,
      ny: 96,
      joints: [{
        at: SOCKET, mid: WICK, reach: [0.038, 0.066], soft: 0.55,
        turn: () => this.touch.bend, move: () => [0, this.touch.height / 1.36],
      }],
      strands: [{ path: [[0.5, 0.74], [0.54, 0.83], [0.66, 0.91], [0.85, 0.92]], wide: 0.07, amp: 0.03, speed: 2.2, len: 4, fan: 0.6 }],
    });
    // A short swing about the suspension point. The brass stays rigid.
    const suspension = 1.36 * 0.475;
    const mount = place(0.1 + suspension * Math.sin(roll), 0.012 + suspension * (1 - Math.cos(roll)), -1.55, { roll });
    this.lampFig.bend(t, 1 + 0.48 * lift);
    const contact = this.lampFig.world(mount, ...WICK);
    const G = this.lampFig.world(mount, ...FIRE);
    this.halo(G[0], G[1], G[2], 0.19 + 0.42 * lift + 2.4 * burst, 0.55);
    this.lampFig.draw(mount, { tint: [0.35, 0.42, 0.6], lamp: [...G, 0.34], lampC: [1.5 * glow, 0.85 * glow, 0.36 * glow], glow: 0.4 });
    // the flame itself
    for (let i = 0; i < 26; i++) {
      const q = i / 25,
        w = Math.sin(Math.PI * Math.min(1, q * 0.82 + 0.16)) * (1 - q * 0.55),
        x = G[0] + (Math.sin(t * 7 + q * 3) * 0.006 + 0.04 * motion.bend) * q * big,
        y = G[1] + q * 0.105 * big * fl;
      st.dot(x, y, G[2], 0.021 * w * (0.6 + 0.5 * big), mix3([3.4, 2.3, 1.1], [2.6, 0.9, 0.18], q), 0.42);
    }
    st.flush();
    this.handAt(contact, motion, glow, G);
    if (heat > 0.01) {
      st.dot(...contact, 0.007, [5, 3.7, 1.4], heat);
      st.dot(...contact, 0.026, [1.6, 0.76, 0.22], heat * 0.53);
    }
    for (let i = 0; i < 46; i++) {
      const b = 2.3 + h(i) * 0.7,
        q = s - b;
      if (q < 0) continue;
      const a = h(i + 70) * 6.283,
        v = 0.12 + 0.5 * h(i + 30);
      st.dot(G[0] + Math.cos(a) * v * out(Math.min(1, q)), G[1] + Math.sin(a) * v * out(Math.min(1, q)) + q * 0.1, G[2] + 0.1, 0.004, [4, 2.2, 0.7], Math.max(0, 1 - q * 1.2));
    }
    st.flush();
    st.snow({ n: 420, wind: [0.9, -0.35, 0.1], cold: 0.3, box: [5, 3, 2.6], size: 0.006, seed: 130, lamp: [G[0], G[1], G[2], 0.035 * glow] });
    st.end({ exp: 1.1, vig: 0.65, flash: smooth(2.95, 3.28, s), flashC: [1, 0.965, 0.88] });
  }

  handAt([x, y, z], { dx, dy, wrist }, glow, G) {
    // The rigid needle pivots about its measured tip. Only the cloth
    // hanging from the wrist continues on after the lift.
    this.handFig ||= new Figure(this.st, 'hand', {
      foot: PIN, h: 1.04, nx: 32, ny: 24,
      strands: [{ path: [[0.31, 0.45], [0.29, 0.7], [0.27, 1]], wide: 0.19, amp: 0.014, speed: 3.4, len: 3 }],
    });
    const m = place(x + dx, y + dy, z, { roll: wrist, yaw: 0.145, pitch: 0.018 });
    this.handFig.bend(this.st.t).draw(m, {
      tint: [0.2, 0.24, 0.4],
      lamp: [...G, 0.36],
      lampC: [0.85 * glow, 0.5 * glow, 0.25 * glow],
      rim: [0.3 * glow, 0.15 * glow, 0.05 * glow],
      rimD: [1, 0.1],
    });
  }

  // ---- 5 the lights. s runs through the cut-in of the mask, the wave goes on meanwhile
  lights(t, s, cam, after) {
    const st = this.st;
    const G = [1.0, 0.62 + 0.1 * Math.sin(t * 0.9), -7.6];
    st.wave = [G[0] - 0.7, G[1] + 0.9, G[2] - 4, s < 0.25 ? -9 : Math.max(0, (s - 0.25) * 20 + (s - 0.25) ** 2 * 26)];
    st.front = 0.12;
    const lit = smooth(0.4, 1.5, s);
    st.begin(cam, t);
    st.room({ ...STREET, darkC: [0.62, 0.72, 0.95], glow: 0.6, spark: 0.45, fog: lerp(0.012, 0.003, lit), fogC: mix3([0.012, 0.018, 0.036], [0.16, 0.06, 0.02], lit) });
    const melt = after === undefined ? 0 : after;
    if (melt < 1.5) this.ice({ tint: mix3([0.17, 0.23, 0.38], [0.62, 0.44, 0.42], lit), lamp: [G[0], G[1], -11, 4], lampC: [0.5, 0.25, 0.09], rim: mix3([0.1, 0.16, 0.3], [0.9, 0.42, 0.12], lit), rimD: [0, 1] }, smooth(0, 1.5, melt));
    if (after !== undefined) this.bridge(t, t - after + 0.6);
    const L = st.takes.zhuHover.draw(t, G[0], G[1], G[2], { h: 2.1, foot: [0.45, 0.92], loop: true, roll: 0.04 * Math.sin(t), near: 1.1, round: 0.6, tint: [0.72, 0.62, 0.56], lampC: [0.45, 0.27, 0.12], rim: [0.7, 0.32, 0.1], rimD: [0, 1] });
    this.halo(...L, 0.75 + 2.6 * Math.exp(-s * 2.2), 0.75);
    st.snow({ n: 1700, wind: [2.6, -1.5, 0.4], cold: 0.34 * (1 - lit), warm: 0.62 * lit, box: [30, 16, 26], size: 0.024, seed: 40 });
    if (after !== undefined) this.sparks(t, t - after);
    this.frameLanterns(t, 1);
    st.hang('stump', 0, -2.14, -3.9, 4.6, { tint: mix3([0.2, 0.27, 0.45], [0.62, 0.42, 0.36], lit), rim: [0.9 * lit, 0.42 * lit, 0.12 * lit], rimD: [0, 1] });
    this.die(t, { tint: mix3([0.17, 0.2, 0.32], [0.46, 0.33, 0.33], lit), rim: mix3([0.2, 0.3, 0.55], [2.3, 1.05, 0.32], lit), rimD: [0.25, 0.9] });
    st.snow({ n: 700, wind: [2.8, -1.7, 0.6], cold: 0.5 * (1 - lit), warm: 0.7 * lit, box: [12, 7, 5], size: 0.012, seed: 90 });
  }

  // ---- 6 the light comes over her mask
  mask(t, p, s) {
    const st = this.st,
      on = smooth(0.0, 0.9, s);
    st.wave = [0, 0, 0, -99];
    st.begin({ x: lerp(0.06, -0.03, p), y: 0, z: lerp(0, -0.1, p), k: 0.42, roll: lerp(0.015, -0.005, p) }, t);
    this.far(smooth(0.0, 0.5, s), 0.4 - 0.2 * p, 0.6);
    // the light comes from the right and walks across the mask
    const sweep = lerp(1.9, 0.95, smooth(0.0, 1.0, s));
    st.takes.maskWind.draw(s, -0.12, 0, -1.6, {
      h: 1.52,
      foot: [0.5, 0.5],
      roll: -0.012 * p,
      tint: mix3([0.1, 0.14, 0.27], [0.24, 0.2, 0.26], on),
      lamp: [sweep, 0.12, -1.6, 1.05],
      lampC: [1.2 * on, 0.68 * on, 0.3 * on],
      rim: mix3([0.1, 0.16, 0.34], [1.9, 0.86, 0.26], on),
      rimD: [1, 0.15],
    });
    st.snow({ n: 420, wind: [1.6, -0.9, 0.2], cold: 0.45 * (1 - on), warm: 0.6 * on, box: [5, 3, 2.4], size: 0.0075, seed: 318 });
    st.end({ exp: 1.05, vig: 0.5 });
  }

  // ---- 7 a lamp. haven't you seen one?
  smile(t, p, s) {
    const st = this.st;
    st.wave = [0, 0, 0, -99];
    st.begin({ x: lerp(-0.05, 0.03, io(p)), y: lerp(0.0, 0.01, p), z: lerp(0.0, -0.16, io(p)), k: 0.42, roll: lerp(-0.012, 0.012, p) }, t);
    this.far(1, 0.3 - 0.25 * p, 0.7);
    this.bokeh(t, 9, { seed: 80, k: 0.6, n: 60 });
    this.faceFig ||= new Figure(st, 'face', {
      h: 1.74,
      foot: [0.5, 0.5],
      strands: [
        { path: [[0.56, 0.4], [0.7, 0.55], [0.85, 0.66], [1, 0.72]], wide: 0.15, amp: 0.026, speed: 2.3, len: 4, fan: 0.4 },
        { path: [[0.57, 0.25], [0.7, 0.285], [0.85, 0.2], [0.97, 0]], wide: 0.04, amp: 0.026, speed: 3.1, len: 5 },
        { path: [[0.57, 0.3], [0.72, 0.4], [0.88, 0.3], [1, 0.24]], wide: 0.04, amp: 0.026, speed: 2.8, len: 5 },
        { path: [[0.33, 0.52], [0.29, 0.66], [0.33, 0.79]], wide: 0.04, amp: 0.014, speed: 2.4, len: 4 },
      ],
      joints: [{ at: [0.47, 0.62], mid: [0.43, 0.3], reach: [0.3, 0.33], soft: 0.45, turn: () => this.tilt || 0 }],
    });
    this.tilt = lerp(-0.045, 0.05, smooth(1.7, 2.7, s)) + 0.008 * Math.sin(t * 1.7);
    const { lid, mouth } = expression(s);
    this.faceFig.bend(t, 1).draw(place(0, -0.15 + 0.008 * Math.sin(t * 1.4), -1.6), {
      alt: 'blink',
      lid,
      eyes: [0.353, 0.548, 0.035, 0.033],
      eyeR: [0.436, 0.579, 0.043, 0.037],
      say: 'talk',
      talk: mouth,
      lips: [0.417, 0.436, 0.055, 0.057],
      tint: [0.76, 0.67, 0.64],
      lamp: [-0.9, -0.35, -1.5, 0.8],
      lampC: [0.42, 0.26, 0.12],
      rim: [0.9, 0.42, 0.13],
      rimD: [0.8, 0.5],
    });
    for (let i = 0; i < 60; i++) {
      const a = h(i * 3.3),
        b = h(i * 5.1),
        e = h(i * 7.9),
        y = ((b + s * (0.05 + 0.07 * e)) % 1) * 1.7 - 0.85;
      st.dot(a * 2.6 - 1.3 + Math.sin(s * 1.1 + e * 20) * 0.06, y, -1.75 + e * 0.75, 0.0045 + 0.004 * e, [3, 1.5, 0.45], 0.4 + 0.6 * Math.sin(s * (2 + 3 * e) + a * 30) ** 2);
    }
    st.flush();
    st.snow({ n: 360, wind: [1.1, -0.7, 0.2], cold: 0, warm: 0.62, box: [5, 3, 2.4], size: 0.0075, seed: 400 });
    st.end({ exp: 1.05, vig: 0.45, fade: smooth(0.94, 1, p) });
  }

  // the takes of the shot that comes next are opened a little before it begins
  ahead(t) {
    const T = this.st.takes;
    for (const [from, name, s, loop] of [
      [5.95, 'zhuShout', 0, false],
      [9.25, 'zhuSwoop', 0, false],
      [15.9, 'dieWind', 15.9 * 1.12, true],
      [15.9, 'zhuHover', 15.9, true],
      [18.9, 'maskWind', 0, false],
      [21, 'dieWind', 21 * 1.12, true],
      [21, 'zhuHover', 21, true],
    ])
      if (t < from && t > from - 0.7) T[name].warm(s, loop);
  }

  // the whole, at second t
  at(t) {
    this.ahead(t);
    const S = (a, b) => [t, clamp((t - a) / (b - a)), t - a];
    if (t < 5) return this.storm(...S(0, 5));
    if (t < 8.15) return this.bean(...S(5, 8.15));
    if (t < 9.25) return this.dive(...S(8.15, 9.25));
    if (t < 12.6) return this.brake(...S(9.25, 12.6));
    if (t < 15.9) return this.wick(...S(12.6, 15.9));
    const W = 15.9;
    if (t < 18.9) {
      const [, p, s] = S(W, 18.9);
      this.lights(t, s, { x: lerp(-0.2, 0.05, io(p)), y: lerp(-0.1, 0.34, io(p)), z: lerp(-1.0, 0.55, io(p)), k: 0.5, roll: lerp(-0.012, 0.004, p) });
      return this.st.end({ exp: 1.05, vig: 0.5, bloom: 0.38, flash: Math.exp(-s * 9) * (1 - smooth(0.3, 0.5, s)), flashC: [1, 0.965, 0.88] });
    }
    if (t < 21) return this.mask(...S(18.9, 21));
    if (t < 26.9) {
      const [, p, s] = S(21, 26.9);
      this.lights(t, t - W, { x: lerp(0.7, 0.05, io(p)), y: lerp(0.9, 0.24, io(p)), z: lerp(0.5, -0.5, io(p)), yaw: lerp(0.07, 0.0, io(p)), pitch: lerp(-0.07, 0.0, io(p)), k: 0.5 }, s - 0.5 > 0 ? s - 0.5 : 0);
      return this.st.end({ exp: 1.05, vig: 0.5, bloom: 0.38 });
    }
    return this.smile(...S(26.9, LONG));
  }
}

// what live.js wants to know. times: when each of the first lines at the bridge is said (words.said.lamp)
export const LAMP = {
  id: 'lamp',
  Scene: LampScene,
  long: LONG,
  art: ART,
  takes: TAKES,
  music: 'lamp',
  times: [
    [6.35, 8.9],
    [21.6, 23.9],
    [24.0, 26.6],
    [27.3, 28.6],
    [29.0, 31.6],
  ],
};
