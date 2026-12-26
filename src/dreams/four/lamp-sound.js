// The sound of the lamp scene, made of the same bricks as every other sound of the game. Times are seconds of the scene.
import { hash } from '../../util.js';

const f = (n) => 440 * 2 ** ((n - 69) / 12), // by number of the key: 62 = D
  UP = [62, 64, 66, 69, 71], // D, five notes, bright
  pent = (i) => UP[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);

export function score(s, base, before = 0) {
  const at = (t, go) => {
    s.now = base + t;
    go();
  };
  // the quiet stretches are lifted, so that the big moment is loud and the rest is still heard
  const up = (t) => (t >= 26.9 ? 2.1 : t >= 21 ? 1.6 : t > 5 && t < 15.1 ? 1.5 : 1);
  const pad = (t, notes, k, a, d, v = k * up(t)) =>
    at(t, () =>
      notes.forEach((n, i) => {
        s.o({ f: f(n) * 1.002, type: 'triangle', a, d, v: v / (1 + i * 0.25), wet: 0.6, pan: -0.3 });
        s.o({ f: f(n) * 0.998, type: 'sine', a: a * 1.2, d, v: v / (1 + i * 0.25), wet: 0.6, pan: 0.3 });
      }),
    );
  const pluck = (t, n, v = 0.3, d = 1.6) => at(t, () => s.pluck(f(n), d, v * up(t), 0.6));
  const bell = (t, n, v = 0.08, d = 1.8) => at(t, () => s.bell(f(n), d, v * up(t), 0.8));

  // wind: one long breath of noise whose loudness follows the pictures
  const c = s.ctx,
    wind = (lo, q, line) => {
      const n = c.createBufferSource(),
        b = c.createBiquadFilter(),
        g = c.createGain();
      n.buffer = s.noise;
      n.loop = true;
      b.type = 'bandpass';
      b.Q.value = q;
      g.gain.value = 0;
      n.connect(b);
      b.connect(g);
      g.connect(s.fx);
      const T = base;
      g.gain.setValueAtTime(0, T);
      b.frequency.setValueAtTime(lo, T);
      for (let t = 0; t < 32; t += 0.35) {
        let k = line.length - 1;
        while (k > 0 && line[k][0] > t) k--;
        const [t0, v0] = line[k],
          [t1, v1] = line[Math.min(k + 1, line.length - 1)],
          v = t1 > t0 ? v0 + ((v1 - v0) * (t - t0)) / (t1 - t0) : v0,
          gust = 0.65 + 0.5 * Math.sin(t * 1.1 + lo) * Math.sin(t * 0.47 + 1) + 0.18 * Math.sin(t * 3.1);
        g.gain.linearRampToValueAtTime(Math.max(0, v * gust), T + t + 0.35);
        b.frequency.linearRampToValueAtTime(lo * (0.8 + 0.6 * gust), T + t + 0.35);
      }
      n.start(T);
      n.stop(T + 32.4);
    };
  const storm = [[0, 0], [0.5, 1], [5, 0.95], [9, 0.5], [12.4, 0.32], [12.8, 0.07], [15.9, 0.05], [16.6, 0.2], [21, 0.12], [27, 0.07], [31, 0.05], [32, 0]];
  wind(340, 0.9, storm.map(([t, v]) => [t, v * 0.95]));
  wind(980, 2.6, storm.map(([t, v]) => [t, v * 0.42]));

  // the fight that ends: two cuts and the sword put away
  if (before) {
    const b = -before;
    at(b + 0.02, () => s.play_('swing', 2));
    at(b + 0.36, () => s.play_('dash'));
    at(b + 0.44, () => s.play_('hitBig'));
    at(b + 0.4, () => s.play_('seam', 1));
    at(b + 0.86, () => s.play_('dash'));
    at(b + 0.92, () => s.play_('seam', 3));
    at(b + 1.02, () => s.play_('sheath', { click: 0.12, n: 2, first: 0.02, gap: 0.05 }));
    at(b + 1.1, () => s.drum(40, 0.9, 0.8));
  }
  // the picture is cut open
  at(0.02, () => s.play_('shing'));
  at(0.2, () => s.n({ f: 700, f1: 260, sw: 0.5, a: 0.05, d: 0.6, v: 0.5, q: 0.7, wet: 0.4 }));
  at(0.22, () => s.drum(36, 1.4, 0.7));

  // 1 storm
  pad(0.6, [38, 45], 0.1, 1.6, 6);
  pluck(2.0, 62, 0.22);
  pluck(2.9, 57, 0.2);
  pluck(3.9, 60, 0.18);
  // 2 a bean of light hops along the ridge, a note for every beast it touches
  [81, 83, 86, 88, 90].forEach((n, i) => (pluck(5.33 + i * 0.19, n, 0.13 + 0.02 * i, 0.9), at(5.33 + i * 0.19, () => s.bell(f(n + 12), 0.6, 0.02, 0.7))));
  // the light runs in, and opens
  at(5.82, () => s.n({ f: 500, f1: 4200, sw: 0.45, a: 0.4, d: 0.08, v: 0.13, q: 0.9, wet: 0.4 }));
  at(6.26, () => s.play_('lamp'));
  bell(6.3, 98, 0.05, 2.4);
  for (let i = 0; i < 9; i++) pluck(6.3 + i * 0.05, pent(4 + i), 0.09, 1.1);
  pad(6.2, [50, 57, 62], 0.045, 0.8, 3.2);
  // she shouts: two small calls
  pluck(6.62, 81, 0.24, 0.9);
  pluck(6.76, 86, 0.26, 1.1);
  pluck(7.36, 83, 0.2, 0.8);
  pluck(7.5, 88, 0.26, 1.2);
  at(7.7, () => s.bell(2090, 1.2, 0.035, 0.8));
  // 3 she jumps: the air opens, comes up and goes by
  at(8.1, () => s.play_('dash'));
  at(8.2, () => s.n({ f: 260, f1: 2600, sw: 1.0, a: 0.95, d: 0.12, v: 0.3, q: 0.7, wet: 0.35 }));
  for (let i = 0; i < 12; i++) pluck(8.28 + 0.9 * (1 - (1 - i / 12) ** 1.6), pent(12 - i), 0.07 + i * 0.014, 0.9);
  at(9.18, () => s.n({ f: 1900, f1: 240, sw: 0.7, a: 0.03, d: 0.75, v: 0.42, q: 0.6, wet: 0.5 }));
  at(9.2, () => s.drum(46, 0.7, 0.35));
  // cloth and sleeves in the wind she makes
  for (let i = 0; i < 11; i++) at(9.3 + i * 0.075 * (1 + i * 0.09), () => s.n({ f: 380 + 90 * hash(i), a: 0.012, d: 0.07, v: 0.15 * (1 - i / 12), q: 0.9, wet: 0.2, pan: 0.5 * Math.sin(i * 2) }));
  pad(9.2, [50, 57, 62, 66], 0.06, 0.3, 4);
  [[9.55, 93], [9.8, 90], [10.05, 88], [10.4, 86], [10.75, 88], [11.1, 83], [11.45, 86], [11.85, 81]].forEach(([t, n]) => (pluck(t, n, 0.2, 1.6), bell(t, n, 0.02, 1.2)));
  // 4 the wick: hushed, near
  pad(12.7, [38], 0.05, 1.2, 2.6);
  at(13.72, () => s.bell(3300, 0.5, 0.05, 0.5));
  at(13.74, () => s.n({ f: 5200, a: 0.001, d: 0.03, v: 0.08, q: 3 }));
  for (let i = 0; i < 9; i++) at(13.9 + i * 0.12, () => s.n({ f: 260 + 60 * hash(i), a: 0.03, d: 0.08, v: 0.03 + 0.012 * i, type: 'lowpass' }));
  at(14.95, () => s.play_('lamp'));
  at(15.12, () => s.n({ f: 240, f1: 5200, sw: 0.78, a: 0.74, d: 0.05, v: 0.42, q: 0.8, wet: 0.35 }));
  for (let i = 0; i < 9; i++) pluck(15.2 + i * 0.075, pent(5 + i), 0.08 + i * 0.016, 0.8);
  // 5 all of them at once
  const L = 16.12;
  at(L, () => s.gong(73.4, 4.2, 0.55));
  at(L, () => s.drum(36.7, 1.8, 1));
  at(L + 0.02, () => s.n({ f: 180, f1: 900, sw: 0.4, a: 0.06, d: 0.7, v: 0.6, type: 'lowpass', wet: 0.5 }));
  pad(L, [38, 50, 57, 62, 66, 69], 0.085, 0.35, 5.6);
  [50, 57, 62, 66, 69, 74].forEach((n, i) => pluck(L + 0.02 + i * 0.03, n, 0.3, 2.4));
  for (let i = 0; i < 74; i++) {
    const q = hash(i * 3.7),
      t = L + 0.1 + 1.9 * (i / 74) ** 1.25 + q * 0.05;
    at(t, () => {
      s.o({ f: f(pent(10 + Math.floor(hash(i * 1.3) * 9))), d: 0.7, a: 0.004, v: 0.034 * (1 - (0.6 * i) / 74), wet: 0.8, pan: hash(i * 7.1) * 1.6 - 0.8 });
      if (i % 3 === 0) s.n({ f: 420 + 400 * q, a: 0.012, d: 0.1, v: 0.09 * (1 - (0.6 * i) / 74), q: 0.8, pan: hash(i * 7.1) * 1.6 - 0.8 });
    });
  }
  // the tune
  [[16.9, 81], [17.35, 78], [17.8, 83], [18.25, 81], [18.95, 86], [19.75, 83], [20.2, 81], [20.65, 78]].forEach(([t, n]) => (pluck(t, n, 0.26, 1.8), bell(t, n, 0.028, 1.4)));
  // 6 her mask
  at(18.92, () => s.n({ f: 500, f1: 1300, sw: 0.7, a: 0.4, d: 0.35, v: 0.1, q: 0.8, wet: 0.4 }));
  // 7 the ice goes, the bridge comes
  pad(21, [43, 50, 55, 59, 62], 0.075, 0.5, 4);
  at(21.55, () => s.play_('shing'));
  for (let i = 0; i < 44; i++)
    at(21.55 + hash(i * 2.9) * 2.6, () => s.bell(f(pent(14 + Math.floor(hash(i * 4.3) * 8))), 0.9, 0.013, 0.9));
  for (let i = 0; i < 74; i++) {
    const t = 22.42 + i * 0.024;
    at(t, () => s.n({ f: 620 + i * 9 + 120 * hash(i), a: 0.001, d: 0.035, v: 0.1 + 0.0012 * i, q: 2.2, wet: 0.15, pan: 0.5 * Math.sin(i) }));
    if (i % 6 === 0) pluck(t, pent(2 + i / 6), 0.15 + i * 0.001, 1.2);
  }
  pad(24.25, [38, 50, 57, 62, 66], 0.08, 0.25, 4.2);
  at(24.25, () => s.drum(49, 0.7, 0.4));
  [[24.3, 86], [24.95, 83], [25.4, 81], [25.85, 78], [26.3, 76]].forEach(([t, n]) => (pluck(t, n, 0.24, 1.8), bell(t, n, 0.024, 1.4)));
  // 8 a lamp
  pad(26.95, [43, 50, 59, 66], 0.05, 0.7, 3);
  pluck(27.35, 62, 0.2, 1.4);
  pluck(27.8, 64, 0.18, 1.6);
  pluck(29.05, 81, 0.24, 0.9);
  pluck(29.21, 86, 0.26, 1.1);
  pluck(29.75, 83, 0.2, 0.9);
  pluck(29.95, 81, 0.2, 1.2);
  pad(30.2, [38, 50, 57, 62, 66], 0.055, 0.6, 2.6);
  [62, 66, 69, 74, 78, 81, 86].forEach((n, i) => pluck(30.25 + i * 0.1, n, 0.17, 2));
  bell(31.0, 98, 0.03, 2.2);
}

// the whole of it as sound, faster than it plays
export async function render(Sound, before, long) {
  const SR = 48000,
    c = new OfflineAudioContext(2, Math.ceil(SR * (before + long)), SR),
    s = new Sound();
  s.wire(c);
  // one of the game's own effects, at the moment set by at()
  s.play_ = (name, x) => s[`_${name}`](x);
  score(s, before, before);
  return c.startRendering();
}
