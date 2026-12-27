// Every effect is synthesised on the spot; the cues are recordings that open up when a fight starts.
import { clamp, lerp, damp, rnd } from './util.js';

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
// Everything with a pitch is written in A and played in the key of the music: up lifts it there, steps are the five notes it may use.
const FIVE = { minor: [0, 3, 5, 7, 10], major: [0, 2, 4, 7, 9] };
const KEYS = {
  Am: { up: 0, steps: FIVE.minor },
  Dm: { up: 5, steps: FIVE.minor },
  Gm: { up: -2, steps: FIVE.minor },
  Em: { up: -5, steps: FIVE.minor },
  D: { up: 5, steps: FIVE.major },
};
// name: { src: assets/music/<src>.mp3, v: loudness, key, bpm, beat: the second its first beat falls on }. A dream brings its own, see dreams/index.js
const CALM = { src: 'calm', v: 0.6, key: 'Am', bpm: 65.72, beat: 0.124 };
export const CUES = { calm: CALM, title: CALM };
export const hasKey = (k) => k in KEYS;

const BED = 0.2; // as loud as it was when it still went through the compressor
export class Sound {
  constructor() {
    this.muted = false;
    this.ducked = false;
    this.ctx = null;
    this.buf = {};
    this.cue = null;
    this.want = null;
    this.heat = 0;
    this.last = {};
    this.vol = 1;
    this.key = KEYS.Am;
  }

  // the d-th of the five notes above root (69: A), in the key of the music
  deg(d, root = 69) {
    const { up, steps } = this.key;
    return hz(root + up + steps[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5));
  }

  // seconds from now to where the music would next put a note: `div` of them to a beat, not sooner than `least`
  next(div = 4, least = 0) {
    // There is no score running when the butterflies land at the stele.
    const q = this.cue;
    if (!q?.bpm) return least;
    const t0 = q.runs.filter((t) => t <= this.now).pop();
    if (t0 === undefined) return least;
    const step = 60 / q.bpm / div,
      past = (this.now + least - t0 - q.beat) % step;
    return least + ((step - past) % step);
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      this.wire(new C({ latencyHint: 'interactive' }));
      if (this.want) this.music(this.want);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  wire(ctx) {
    this.ctx = ctx;
    const G = (v, to) => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    const lim = (this.lim = ctx.createDynamicsCompressor());
    lim.threshold.value = -9;
    lim.ratio.value = 12;
    lim.attack.value = 0.002;
    lim.release.value = 0.12;
    const cv = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) {
      const v = (i / 1024 - 1) * 3,
        a = Math.abs(v);
      cv[i] = Math.sign(v) * (a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36));
    }
    const clip = ctx.createWaveShaper();
    clip.curve = cv;
    clip.connect(ctx.destination);
    this.main = G(1, clip); // everything passes here, the last rounding-off comes after it
    const down = G(0.62 / 3, this.main);
    lim.connect(down); // the compressor adds its own gain: take it back
    this.out = G(0.9, lim);
    this.fx = G(0.85, this.out);
    this.mus = G(0, G(BED, this.main)); // the music goes round the compressor: a loud blow must not push it down
    this.lp = ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 1800;
    this.lp.Q.value = 0.3;
    this.lp.connect(this.mus);
    const n = ctx.sampleRate * 2,
      nb = (this.noise = ctx.createBuffer(1, n, ctx.sampleRate)),
      d = nb.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const L = Math.floor(ctx.sampleRate * 2.2),
      ir = ctx.createBuffer(2, L, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const q = ir.getChannelData(c);
      let y = 0;
      for (let i = 0; i < L; i++) {
        const t = i / L;
        y += (Math.random() * 2 - 1 - y) * lerp(0.75, 0.16, t);
        q[i] = y * (1 - t) ** 3.2;
      }
    }
    this.rev = ctx.createConvolver();
    this.rev.buffer = ir;
    const rg = G(0.55, this.out);
    this.rev.connect(rg);
  }

  // ---- bricks
  env(t, a, d, v, wet = 0, pan = 0) {
    const c = this.ctx,
      g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v * 0.006), t + a + d);
    g.gain.linearRampToValueAtTime(0, t + a + d + 0.03);
    let o = g;
    if (pan) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      o = p;
    }
    o.connect(this.fx);
    if (wet) {
      const w = c.createGain();
      w.gain.value = wet;
      o.connect(w);
      w.connect(this.rev);
    }
    return g;
  }

  n(o) {
    const c = this.ctx,
      t = this.now + (o.at || 0),
      s = c.createBufferSource(),
      f = c.createBiquadFilter();
    s.buffer = this.noise;
    s.playbackRate.value = o.rate || 1;
    f.type = o.type || 'bandpass';
    f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + (o.sw || o.a + o.d));
    s.connect(f);
    f.connect(
      this.env(
        t,
        o.a || 0.002,
        o.d * 1.25,
        o.v *
          (f.type === 'bandpass'
            ? clamp(Math.sqrt((13000 * f.Q.value) / Math.sqrt(o.f * (o.f1 || o.f))), 1.2, 6)
            : 1.9) *
          1.35,
        o.wet,
        o.pan,
      ),
    );
    s.start(t, Math.random() * 1.2);
    s.stop(t + (o.a || 0) + o.d * 1.25 + 0.05);
  }

  o(o) {
    const c = this.ctx,
      t = this.now + (o.at || 0),
      s = c.createOscillator();
    s.type = o.type || 'sine';
    s.frequency.setValueAtTime(o.f, t);
    if (o.f1) s.frequency.exponentialRampToValueAtTime(o.f1, t + (o.sw || o.d));
    s.connect(this.env(t, o.a || 0.002, o.d, o.v, o.wet, o.pan));
    s.start(t);
    s.stop(t + (o.a || 0) + o.d + 0.05);
  }

  bell(f, d, v, wet = 0.4, at = 0, P = [1, 2.76, 5.4, 8.93]) {
    P.forEach((p, i) => {
      if (f * p < 16000)
        this.o({ f: f * p * (1 + rnd(-0.002, 0.002)), d: d / (1 + i * 0.75), v: v / (1 + i * 1.1), wet, at });
    });
  }

  pluck(f, d, v, wet = 0.3, at = 0) {
    // a string: Karplus-Strong, baked once a pitch
    const c = this.ctx,
      k = 'p' + Math.round(f);
    if (!this.buf[k]) {
      const sr = c.sampleRate,
        N = Math.max(2, Math.round(sr / f)),
        L = Math.floor(sr * 1.6),
        b = c.createBuffer(1, L, sr),
        q = b.getChannelData(0),
        z = new Float32Array(N);
      let y = 0;
      for (let i = 0; i < N; i++) {
        y += (Math.random() * 2 - 1 - y) * 0.7;
        z[i] = y;
      }
      let p = 0;
      for (let i = 0; i < L; i++) {
        const a = z[p],
          e = z[(p + 1) % N];
        z[p] = (a + e) * 0.4985;
        q[i] = a;
        p = (p + 1) % N;
      }
      this.buf[k] = b;
    }
    const s = c.createBufferSource();
    s.buffer = this.buf[k];
    s.connect(this.env(this.now + at, 0.001, d, v, wet));
    s.start(this.now + at);
    s.stop(this.now + at + d + 0.05);
  }

  drum(f, d, v, at = 0, wet = 0.25) {
    this.o({ f: f * 2.4, f1: f, sw: 0.06, d, v, at, wet });
    this.n({ f: 900, f1: 200, a: 0.001, d: 0.05, v: v * 0.45, at, type: 'lowpass' });
  }

  play(name, x) {
    if (!this.ctx || this.muted || (this.ctx.state !== 'running' && !this.offline)) return;
    const F = this[`_${name}`];
    if (!F) return;
    this.now = this.ctx.currentTime + (this.offAt || 0);
    const gap = { step: 0.09, mark: 0.03, hit: 0.03, glint: 0.05, silk: 0.06, wing: 0.05 }[name] || 0.02;
    if (!this.offline) {
      if (this.now - (this.last[name] || -9) < gap) return;
      this.last[name] = this.now;
    }
    // An exception escaping through a scene generator closes it permanently,
    // sometimes with the player's controls still locked. Only drop this cue.
    try {
      F.call(this, x);
    } catch (error) {
      if (this.offline || !(error instanceof TypeError || error instanceof DOMException)) throw error;
      this.warned ??= new Set();
      if (!this.warned.has(name)) console.warn('音效未能播放', name, error);
      this.warned.add(name);
    }
  }

  // ---- moving
  // A brush touching the menu. Keep the full latch sound for the blade.
  _browse() {
    this.n({ f: 2100, f1: 940, sw: 0.08, a: 0.012, d: 0.068, v: 0.075, q: 1.4, wet: 0.21 });
    this.o({ f: 415, f1: 230, d: 0.048, v: 0.055, wet: 0.15 });
  }

  _step(first = false) {
    this.n({ f: first ? 850 : rnd(700, 1100), q: 1.2, a: 0.002, d: 0.045, v: first ? 0.038 : 0.05 });
    this.o({ f: 120, f1: 70, d: 0.05, v: 0.09 });
  }

  _jump() {
    this.n({ f: 500, f1: 1700, a: 0.01, d: 0.16, v: 0.16, q: 0.8 });
  }

  _flap() {
    for (let i = 0; i < 3; i++)
      this.n({ f: 1500, f1: 600, a: 0.006, d: 0.07, v: 0.2 - i * 0.05, at: i * 0.055, q: 0.7 });
  }

  _land(v = 0.5) {
    this.o({ f: 130, f1: 52, d: 0.12, v: 0.2 + 0.3 * v });
    this.n({ f: 420, a: 0.002, d: 0.08, v: 0.14 + v * 0.12, type: 'lowpass' });
  }

  _slam() {
    this.drum(46, 0.5, 0.95);
    this.n({ f: 1500, f1: 120, a: 0.002, d: 0.35, v: 0.5, type: 'lowpass', wet: 0.3 });
  }

  _splash() {
    this.n({ f: 900, f1: 300, a: 0.01, d: 0.6, v: 0.5, wet: 0.4, q: 0.6 });
    this.n({ f: 4200, a: 0.02, d: 0.35, v: 0.14, q: 0.7, at: 0.05 });
    this.o({ f: 260, f1: 90, d: 0.25, v: 0.2 });
  }

  // ---- 斩
  _swing(k = 0) {
    const p = rnd(0.92, 1.1);
    // The same noise source follows each gesture. Peak near contact, with
    // enough space after it to hear a block, a footfall or the next swing.
    if (typeof k === 'string') {
      const turn = k === 'a3' || k === 'j3',
        rise = k === 'a2' || k === 'j2' || k === 'up';
      const big = k === 'a4' || k === 'charged';
      const time = big ? (k === 'a4' ? 0.108 : 0.086) : turn ? 0.054 : 0.043;
      const from = big ? 420 : rise ? 970 : turn ? 2800 : 4400;
      const to = big ? 2810 : rise ? 5630 : turn ? 790 : 1250;
      this.n({
        f: from * p,
        f1: to * p,
        sw: time + 0.031,
        a: time,
        d: big ? 0.125 : 0.079,
        v: big ? 0.36 : turn ? 0.29 : 0.255,
        q: turn ? 1.14 : 1.8,
      });
      if (turn || big)
        this.n({
          f: big ? 820 : 440,
          f1: big ? 250 : 1260,
          sw: time + 0.022,
          a: time * 0.8,
          d: 0.12,
          v: big ? 0.24 : 0.116,
          q: 0.86,
        });
      return;
    }
    this.n({
      f: (k > 1 ? 900 : 1600) * p,
      f1: (k > 1 ? 3600 : 5200) * p,
      sw: 0.07,
      a: 0.018,
      d: k > 1 ? 0.17 : 0.1,
      v: k > 1 ? 0.42 : 0.28,
      q: 1.7,
    });
    if (k > 1) this.n({ f: 300, f1: 900, a: 0.02, d: 0.14, v: 0.25, q: 0.9 });
  }

  _hit() {
    const p = rnd(0.9, 1.12);
    this.n({ f: 2600 * p, f1: 500, a: 0.001, d: 0.12, v: 0.95, q: 0.7 });
    this.o({ f: 190 * p, f1: 62, d: 0.14, v: 0.95 });
    this.n({ f: 6200, a: 0.001, d: 0.06, v: 0.4, q: 1.5 });
    this.o({ f: 2900 * p, f1: 2500, d: 0.07, v: 0.09, type: 'triangle' });
  }

  _hitBig() {
    this._hit();
    this.drum(58, 0.26, 0.8);
    this.n({ f: 1200, f1: 180, a: 0.001, d: 0.2, v: 0.5, type: 'lowpass', wet: 0.2 });
  }

  _kill() {
    this.n({ f: 5200, f1: 900, a: 0.002, d: 0.24, v: 0.42, wet: 0.35, q: 0.8 });
    this.n({ f: 700, f1: 160, a: 0.001, d: 0.24, v: 0.6, type: 'lowpass' });
    this.o({ f: 92, f1: 38, d: 0.24, v: 0.6 });
    for (let i = 0; i < 4; i++) this.n({ f: rnd(2600, 5200), a: 0.001, d: 0.03, v: 0.16, q: 6, at: 0.04 + i * 0.035 });
  }

  _split() {
    this._kill();
    this.n({ f: 3400, f1: 6800, a: 0.03, d: 0.3, v: 0.16, wet: 0.5, at: 0.03, q: 3 });
  }

  _clang() {
    this.bell(1240 * rnd(0.97, 1.04), 0.34, 0.3, 0.4, 0, [1, 1.52, 2.41, 3.83, 5.2]);
    this.n({ f: 5200, a: 0.001, d: 0.06, v: 0.4, q: 1 });
  }

  // ---- 穿 and 归鞘. Each seam left hanging sounds the next note up; the blade going home resolves them.
  _dash(k = 0) {
    this.n({ f: 700, f1: 6200, sw: 0.12, a: 0.02, d: 0.2, v: 0.42, q: 1.1, wet: 0.2 });
    this.n({ f: 260, f1: 90, a: 0.004, d: 0.16, v: 0.4, type: 'lowpass' });
  }

  _seam(k = 1) {
    this.pluck(this.deg(Math.min(9, k - 1) + 5, 57), 1.1, 0.5, 0.5, 0.02);
    this.o({ f: this.deg(Math.min(9, k - 1) + 10, 57), d: 0.5, v: 0.07, wet: 0.7, a: 0.03 });
  }

  _hull() {
    [0, 2, 4].forEach((d, i) => this.pluck(this.deg(d + 8, 57), 1.3, 0.34, 0.6, 0.05 + i * 0.045));
    this.n({ f: 2400, f1: 7000, a: 0.15, d: 0.4, v: 0.1, wet: 0.6, q: 4 });
  }

  _mark() {
    this.n({ f: 7200, f1: 4200, a: 0.002, d: 0.07, v: 0.24, q: 3, wet: 0.2 });
    this.o({ f: 1900, f1: 2600, d: 0.06, v: 0.05 });
  }

  // o, for hers: { click: seconds until the blade is home, n seams lighting up, first, gap: when, and how far apart }
  _sheath(o) {
    if (!o) {
      this.n({ f: 1900, f1: 5400, sw: 0.2, a: 0.03, d: 0.2, v: 0.3, q: 5, wet: 0.35 });
      this.n({ f: 3800, f1: 8200, sw: 0.2, a: 0.03, d: 0.18, v: 0.12, q: 7 });
      return;
    }
    // steel sliding home: one breath that grows until the click and is never broken
    const T = o.click;
    this.n({ f: 1500, f1: 5600, sw: T, a: T * 0.9, d: 0.07, v: 0.26, q: 4, wet: 0.3 });
    this.n({ f: 3400, f1: 8400, sw: T, a: T * 0.9, d: 0.05, v: 0.1, q: 7 });
    this.n({ f: 420, f1: 900, sw: T, a: T * 0.5, d: T * 0.4, v: 0.16, q: 0.8 });
    // a hand drawn across the strings, one string to each seam. All of it is laid out now, so that no slow frame can make it stumble
    for (let i = 0; i < o.n; i++) {
      this.pluck(this.deg(Math.min(i, 9) + 5, 57), 0.9, 0.2, 0.5, o.first + i * o.gap);
      this.n({ f: 900 + i * 160, f1: 380, a: 0.03, d: 0.1, v: 0.12, q: 0.8, at: o.first + i * o.gap });
    }
  }

  _sheathSoft() {
    this.n({ f: 1500, f1: 3600, a: 0.03, d: 0.14, v: 0.14, q: 4 });
    this.o({ f: 2600, d: 0.12, v: 0.07, at: 0.17, wet: 0.4 });
    this.n({ f: 3000, a: 0.001, d: 0.02, v: 0.22, q: 2, at: 0.17 });
  }

  _click(k = 0) {
    // the one sound the whole game leans on: wood on wood, and the home note of the music ringing out of it
    this.n({ f: 3300, a: 0.0006, d: 0.022, v: 0.95, q: 1.2 });
    this.n({ f: 900, a: 0.0006, d: 0.03, v: 0.6, q: 1 });
    this.bell(this.deg(0, 93), 1.15, 0.18, 0.95, 0.002, [1, 1.5, 2.002, 3.01, 4.02]);
    this.o({ f: 330, f1: 210, d: 0.05, v: 0.5 });
    if (k) {
      const low = this.deg(0, 33);
      this.drum(low > 56 ? low / 2 : low, 0.75, 0.95, 0.035, 0.5);
      this.n({ f: 6500, f1: 500, a: 0.004, d: 0.55, v: 0.26, at: 0.035, wet: 0.7, q: 0.6 });
      [0, 3, 5].slice(0, k + 1).forEach((d, i) => this.pluck(this.deg(d + 5, 57), 1.5, 0.28, 0.7, 0.05 + i * 0.03));
      // what is left of it falls in with the music: two notes, on its next two half beats
      const at = this.next(2, 0.16),
        half = this.cue && this.cue.bpm ? 30 / this.cue.bpm : 0.2;
      this.pluck(this.deg(8, 57), 1.6, 0.17, 0.8, at);
      this.pluck(this.deg(10, 57), 2, 0.15, 0.9, at + half);
    }
  }

  _perfect() {
    this.bell(this.deg(0, 93), 1.5, 0.17, 0.9);
    this.bell(this.deg(3, 93), 1.2, 0.1, 0.9, 0.06);
    this.n({ f: 9000, f1: 700, sw: 0.5, a: 0.004, d: 0.6, v: 0.2, wet: 0.5, q: 0.8 });
    this.o({ f: 78, f1: 40, d: 0.5, v: 0.5 });
  }

  _wing(n = 1) {
    const at = this.next(4); // they come home in step with the music
    this.o({ f: this.deg(9 + n, 69), d: 0.32, v: 0.075, wet: 0.7, a: 0.004, at });
    this.o({ f: this.deg(9 + n, 69) * 2.01, d: 0.18, v: 0.03, wet: 0.7, at });
  }

  _lamp() {
    this.n({ f: 500, f1: 1500, a: 0.02, d: 0.24, v: 0.24, q: 0.8 });
    this.pluck(this.deg(7, 57), 1.0, 0.4, 0.6);
    this.pluck(this.deg(9, 57), 1.0, 0.34, 0.6, 0.06);
  }

  _empty() {
    this.n({ f: 420, a: 0.004, d: 0.09, v: 0.2, q: 2 });
    this.o({ f: 150, f1: 110, d: 0.1, v: 0.16 });
  }

  // ---- them
  _alert() {
    this.o({ f: 620, f1: 980, sw: 0.08, d: 0.24, v: 0.18, type: 'triangle', wet: 0.4 });
    this.n({ f: 2200, a: 0.002, d: 0.06, v: 0.2, q: 2 });
    this.drum(120, 0.14, 0.3);
  }

  _glint() {
    this.bell(3136, 0.34, 0.1, 0.6, 0, [1, 1.5, 2.2]);
  }

  _bow() {
    this.pluck(110, 0.4, 0.7, 0.1);
    this.n({ f: 1300, f1: 3800, a: 0.003, d: 0.16, v: 0.3, q: 1.4 });
  }

  _spin() {
    for (let i = 0; i < 6; i++)
      this.n({ f: 900, f1: 2400, a: 0.02, d: 0.09, v: 0.22 - i * 0.02, q: 1.6, at: i * 0.09 });
  }

  _silk() {
    this.n({ f: 800, f1: 3200, sw: 0.13, a: 0.02, d: 0.26, v: 0.4, q: 0.8, wet: 0.2 });
    this.n({ f: 2600, f1: 900, a: 0.001, d: 0.06, v: 0.38, q: 0.8, at: 0.12 });
  }

  _faces() {
    [0, 0.07, 0.14, 0.3].forEach((at, i) => {
      this.n({ f: 3800, a: 0.001, d: 0.05, v: 0.4, q: 1.5, at });
    });
    this.gong(440, 0.5, 0.3, 0.3, 1.25);
  }

  _decoy() {
    this.n({ f: 2400, f1: 600, a: 0.004, d: 0.2, v: 0.3, q: 0.8 });
    this.o({ f: 500, f1: 240, d: 0.18, v: 0.12, type: 'triangle' });
  }

  gong(f, d, v, at = 0, bend = 0.86) {
    const c = this.ctx,
      t = this.now + at;
    [1, 1.48, 2.05, 2.7, 3.36, 4.3].forEach((p, i) => {
      this.o({
        f: f * p,
        f1: f * p * bend,
        sw: d * 0.5,
        a: 0.004 + i * 0.012,
        d: d / (1 + i * 0.35),
        v: v / (1 + i * 0.7),
        wet: 0.4,
        at,
      });
    });
    this.n({ f: f * 7, a: 0.004, d: d * 0.4, v: v * 0.3, q: 0.7, at, wet: 0.4 });
  }

  _roar() {
    this.o({ f: 118, f1: 52, sw: 0.7, a: 0.05, d: 0.9, v: 0.42, type: 'sawtooth', wet: 0.4 });
    this.o({ f: 171, f1: 70, sw: 0.7, a: 0.06, d: 0.8, v: 0.24, type: 'sawtooth', wet: 0.4 });
    this.n({ f: 700, f1: 190, sw: 0.7, a: 0.05, d: 0.9, v: 0.6, q: 0.9, wet: 0.4 });
    this.n({ f: 2600, f1: 900, a: 0.08, d: 0.6, v: 0.18, q: 2, wet: 0.5 });
  }

  _gong() {
    this.gong(98, 2.6, 0.5);
    this.drum(44, 0.7, 0.6);
  }

  _open() {
    [0, 2, 4, 5].forEach((d, i) => this.pluck(this.deg(d + 5, 57), 1.5, 0.34, 0.7, i * 0.08));
  }

  _break() {
    this.gong(220, 1.1, 0.5, 0, 1.2);
    this.drum(50, 0.5, 0.9);
    for (let i = 0; i < 8; i++) this.n({ f: rnd(3000, 7000), a: 0.001, d: 0.06, v: 0.2, q: 5, at: i * 0.022 });
  }

  _palm() {
    this.n({ f: 870, f1: 165, sw: 0.092, a: 0.003, d: 0.144, v: 0.34, q: 0.62 });
    this.n({ f: 2380, f1: 481, sw: 0.07, a: 0.003, d: 0.086, v: 0.14, q: 0.88 });
  }

  _hurt() {
    this.drum(64, 0.3, 0.9);
    this.n({ f: 1400, f1: 240, a: 0.001, d: 0.24, v: 0.6, q: 0.7 });
    this.o({ f: 340, f1: 120, d: 0.2, v: 0.2, type: 'sawtooth' });
  }

  _die() {
    this.gong(73, 3.2, 0.4, 0, 0.7);
    for (let i = 0; i < 5; i++) this.pluck(this.deg(9 - i * 2, 57), 1.6, 0.34, 0.8, i * 0.17);
  }

  _wind() {
    this.n({ f: 300, f1: 900, sw: 1.4, a: 0.7, d: 1.6, v: 0.3, q: 0.6, wet: 0.3 });
  }

  _whale() {
    this.o({ f: 92, f1: 138, sw: 1.6, a: 0.5, d: 3.4, v: 0.42, wet: 0.9 });
    this.o({ f: 185, f1: 262, sw: 1.8, a: 0.7, d: 3.0, v: 0.14, wet: 0.9 });
  }

  // ---- stone. A chime for every line gone through, one step up each time; and the sound of it coming apart
  _qing(k = 0) {
    const f = this.deg(Math.min(12, k) + 5, 57);
    this.bell(f, 1.9, 0.26, 0.8, 0, [1, 2.32, 4.25, 6.6]);
    this.n({ f: 5200, a: 0.001, d: 0.025, v: 0.22, q: 2 });
  }

  _jie(k = 0) {
    this.n({ f: 420, f1: 2600, sw: 0.09, a: 0.004, d: 0.14, v: 0.5, q: 1.2, wet: 0.3 });
    this.n({ f: 260, f1: 90, a: 0.002, d: 0.5, v: 0.6, type: 'lowpass', wet: 0.3 });
    this.bell(this.deg(Math.min(12, k) + 5, 57), 2.4, 0.2, 0.9, 0.01, [1, 2.32, 4.25]);
  }

  _beng() {
    this.drum(38, 0.8, 0.9);
    for (let i = 0; i < 9; i++)
      this.n({
        f: rnd(260, 1400),
        a: 0.002,
        d: rnd(0.06, 0.16),
        v: 0.34 * (1 - i * 0.08),
        q: 1.4,
        at: i * 0.055 + rnd(0.03),
        wet: 0.3,
      });
  }

  _snip() {
    this.n({ f: 4200, a: 0.001, d: 0.03, v: 0.5, q: 3 });
    this.pluck(this.deg(4, 57), 0.5, 0.4, 0.3);
    this.o({ f: 900, f1: 240, d: 0.12, v: 0.16 });
  }

  _snag() {
    this.bell(820, 0.3, 0.24, 0.4, 0, [1, 1.9, 3.1]);
    this.o({ f: 300, f1: 620, sw: 0.2, d: 0.26, v: 0.14, type: 'triangle' });
  }

  _shing() {
    this.n({ f: 3000, f1: 8800, sw: 0.4, a: 0.12, d: 0.4, v: 0.2, q: 5, wet: 0.5 });
    for (let i = 0; i < 4; i++) this.bell(rnd(2400, 3600), 0.6, 0.06, 0.7, i * 0.05);
  }

  _wipe() {
    this.n({ f: 2600, f1: 5200, sw: 0.5, a: 0.2, d: 0.4, v: 0.16, q: 3, wet: 0.4 });
  }

  // ---- the story
  _brush(n = 4) {
    for (let i = 0; i < Math.min(n, 9); i++)
      this.n({ f: rnd(1500, 2300), f1: rnd(700, 1100), a: 0.05, d: 0.16, v: 0.15, q: 0.8, at: i * 0.17 });
  }

  _say(n = 5) {
    for (let i = 0; i < Math.min(5, Math.ceil(n / 3)); i++)
      this.n({ f: rnd(1900, 2600), f1: 1000, a: 0.03, d: 0.1, v: 0.14, q: 0.9, at: i * 0.17 });
    this.pluck(this.deg(4 + Math.floor(rnd(3)), 57), 1.4, 0.26, 0.7);
  }

  _sayIt(n = 5) {
    for (let i = 0; i < Math.min(5, Math.ceil(n / 3)); i++)
      this.n({ f: rnd(1100, 1600), f1: 600, a: 0.03, d: 0.12, v: 0.16, q: 0.9, at: i * 0.17 });
    this.pluck(this.deg(Math.floor(rnd(3)), 45), 1.8, 0.36, 0.7);
  }

  _slip() {
    for (let i = 0; i < 7; i++) this.bell(rnd(620, 980), 0.09, 0.12 - i * 0.012, 0.25, i * 0.045 + rnd(0.02), [1, 2.4]);
    this.pluck(this.deg(7, 57), 1.5, 0.2, 0.7, 0.1);
  }

  _wood() {
    this.bell(300, 0.12, 0.45, 0.4, 0, [1, 2.7]);
    this.drum(90, 0.12, 0.45);
  }

  _yao() {
    this.bell(1240, 0.35, 0.2, 0.5, 0, [1, 2.7]);
    this.bell(1660, 0.3, 0.14, 0.5, 0.07, [1, 2.7]);
  }

  _drink() {
    this.n({ f: 900, f1: 260, a: 0.001, d: 0.05, v: 0.5, q: 3 });
    [0.12, 0.21, 0.3].forEach((t, i) =>
      this.o({ f: 210 + i * 34, f1: 330 + i * 40, sw: 0.05, a: 0.008, d: 0.07, v: 0.3, at: t }),
    );
    [0, 2, 4].forEach((d, i) => this.pluck(this.deg(d + 5, 57), 1.4, 0.26, 0.7, 0.2 + i * 0.07));
  }

  _shard() {
    for (let i = 0; i < 5; i++) this.bell(rnd(1900, 4200), 0.09, 0.12, 0.3, i * 0.018, [1, 2.3]);
    this.n({ f: 5200, a: 0.001, d: 0.05, v: 0.14, q: 1.5 });
  }

  _mask() {
    this.bell(1150, 0.1, 0.2, 0.4, 0, [1, 1.9, 3.1]);
    this.bell(820, 0.12, 0.13, 0.4, 0.09, [1, 2.2]);
  }

  _breath() {
    this.n({ f: 420, f1: 760, sw: 0.7, a: 0.5, d: 0.5, v: 0.13, q: 0.7, wet: 0.3 });
    this.n({ f: 700, f1: 300, sw: 0.9, a: 0.3, d: 0.9, v: 0.1, q: 0.7, at: 1.0, wet: 0.3 });
  }

  // The lantern lights the first plank. Two short rustles spread out across the bridge.
  _lotus() {
    this.n({ f: 640, f1: 1780, sw: 0.32, a: 0.07, d: 0.36, v: 0.115, q: 1.1, wet: 0.34 });
    this.n({ f: 2200, f1: 1250, sw: 0.37, a: 0.07, d: 0.53, v: 0.058, q: 0.74, at: 0.22, wet: 0.42 });
    this.o({ f: 640, f1: 1090, sw: 0.083, a: 0.008, d: 0.12, v: 0.103, at: 0.045, wet: 0.54 });
  }

  // The weight of a city coming loose, then just a few flakes landing on cloth.
  _snow() {
    this.n({ f: 375, f1: 1280, sw: 0.7, a: 0.28, d: 1.24, v: 0.098, q: 0.58, wet: 0.47 });
    this.n({ f: 3600, f1: 1900, sw: 0.62, a: 0.32, d: 0.95, v: 0.052, q: 0.77, wet: 0.3, at: 0.11 });
    for (const at of [0.55, 0.78, 1.08])
      this.n({ f: 4050, f1: 2430, sw: 0.047, a: 0.009, d: 0.07, v: 0.053, q: 1.6, at, wet: 0.14 });
  }

  _drip() {
    this.o({ f: 900, f1: 1500, sw: 0.05, d: 0.09, v: 0.32, wet: 0.8 });
    this.o({ f: 1250, f1: 1900, sw: 0.04, d: 0.07, v: 0.16, wet: 0.8, at: 0.24 });
  }

  _bird() {
    const f = rnd(2700, 3600),
      n = 2 + Math.floor(rnd(3));
    for (let i = 0; i < n; i++)
      this.o({
        f: f * rnd(0.94, 1.08),
        f1: f * rnd(1.1, 1.3),
        sw: 0.06,
        a: 0.012,
        d: 0.09,
        v: 0.08,
        wet: 0.7,
        at: i * 0.13,
      });
  }

  // 隐几先生 beats his clay pot; v: how hard
  _pot(v = 1) {
    this.bell(v > 0.8 ? 172 : 236, 0.2, 0.5 * v, 0.35, 0, [1, 1.52, 2.7]);
    this.drum(v > 0.8 ? 74 : 104, 0.16, 0.42 * v);
    this.n({ f: 1500, a: 0.001, d: 0.02, v: 0.16 * v, q: 1.4 });
  }

  // one string of the 琴. o: k which note, v how near
  _qin(o) {
    this.pluck(this.deg(o.k, 45), 2.6, 0.5 * o.v, 0.75);
    this.pluck(this.deg(o.k, 57), 1.3, 0.12 * o.v, 0.8, 0.004);
  }

  _paper() {
    this.n({ f: 2800, f1: 1200, a: 0.01, d: 0.18, v: 0.2, q: 0.7 });
  }

  _tune(k = 0) {
    // the butterfly's four notes with nobody playing along: twice in the dark, once in the morning
    let t = 0.05;
    for (const [m, n] of [
      [
        [45, 8],
        [48, 4],
        [50, 4],
        [52, 16],
      ],
      [
        [55, 8],
        [52, 4],
        [50, 4],
        [48, 8],
        [45, 16],
      ],
      [
        [69, 6],
        [72, 3],
        [74, 3],
        [76, 12],
        [79, 5],
        [76, 14],
      ],
    ][k]) {
      this.pluck(440 * 2 ** ((m - 69) / 12), 2.6, k > 1 ? 0.3 : 0.55, 0.8, t);
      t += n * 0.1;
    }
  }

  // ---- music
  async music(id) {
    this.want = id;
    if (!this.ctx) return;
    if (!id) {
      this.hush();
      return;
    }
    const q = CUES[id];
    if (q) this.key = KEYS[q.key] || KEYS.Am;
    if (!q || (this.cue && this.cue.src === q.src)) {
      if (this.cue && q) this.cue.v = q.v;
      return;
    }
    const c = this.ctx;
    if (!this.buf[q.src]) {
      try {
        this.buf[q.src] = await c.decodeAudioData(await (await fetch(`assets/music/${q.src}.mp3`)).arrayBuffer());
      } catch (e) {
        return;
      }
      if (this.want !== id) return;
    }
    const old = this.cue;
    if (old) {
      old.g.gain.setTargetAtTime(0, c.currentTime, 0.7);
      old.dead = 1;
      for (const s of old.S) s.stop(c.currentTime + 4);
    }
    const g = c.createGain();
    g.gain.value = 0;
    g.connect(this.lp);
    g.gain.setTargetAtTime(1, c.currentTime + (old ? 0.5 : 0), 0.6);
    // runs: when the recording was started, once for every time round
    this.cue = { ...q, g, S: [], runs: [], next: c.currentTime + (old ? 0.5 : 0.05), b: this.buf[q.src] };
  }

  hush() {
    const old = this.cue;
    if (!old) return;
    const c = this.ctx;
    old.g.gain.setTargetAtTime(0, c.currentTime, 0.5);
    old.dead = 1;
    for (const s of old.S) s.stop(c.currentTime + 3);
    this.cue = null;
  }

  // a recording is brought here before it is needed
  fetch(name) {
    if (!this.ctx || this.buf[name] || this.getting === name) return;
    this.getting = name;
    fetch(`assets/music/${name}.mp3`)
      .then((r) => r.arrayBuffer())
      .then((a) => this.ctx.decodeAudioData(a))
      .then((d) => {
        this.buf[name] = d;
        this.getting = null;
      })
      .catch(() => {});
  }

  // one recording locked to a film: start at the film's own second, start again if the two drift apart.
  // own: it was made with this very instrument (dreams/four/lamp-sound.js) and has been through the limiter already
  clip(name, t = 0, tail = 0.05, own = false) {
    const c = this.ctx,
      q = this.reel;
    if (!name) {
      if (q && c) {
        q.g.gain.setTargetAtTime(0, c.currentTime, tail / 3);
        q.s.stop(c.currentTime + tail + 0.1);
      }
      this.reel = null;
      return;
    }
    if (!c || c.state !== 'running') return;
    const b = this.buf[name];
    if (!b) {
      this.fetch(name);
      return;
    }
    if (q && Math.abs(c.currentTime - q.t0 - t) < 0.14) return;
    if (q) this.clip(null);
    if (t > b.duration - 0.2) return;
    const s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = b;
    s.connect(g);
    g.connect(own ? this.main : this.out);
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(own ? 1 : 0.8, c.currentTime + (t < 0.05 ? 0.005 : 0.03));
    s.start(c.currentTime, t);
    this.reel = { s, g, t0: c.currentTime - t };
  }

  feed() {
    // the recording laid end over end, tails crossing
    const q = this.cue,
      c = this.ctx,
      X = 2.2;
    if (!q || q.dead || q.next > c.currentTime + 1.5) return;
    const s = c.createBufferSource(),
      g = c.createGain(),
      t = Math.max(q.next, c.currentTime + 0.02),
      D = q.b.duration;
    s.buffer = q.b;
    s.connect(g);
    g.connect(q.g);
    g.gain.setValueAtTime(q.S.length ? 0 : 1, t);
    if (q.S.length) g.gain.linearRampToValueAtTime(1, t + X);
    g.gain.setValueAtTime(1, t + D - X);
    g.gain.linearRampToValueAtTime(0, t + D);
    s.start(t);
    s.stop(t + D + 0.1);
    q.S = q.S.slice(-1).concat(s);
    q.runs = q.runs.slice(-1).concat(t);
    q.next = t + D - X;
  }

  duck(on) {
    this.ducked = on;
  }

  toggle() {
    this.muted = !this.muted;
    if (this.main) this.main.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.02);
    if (!this.muted) this.unlock();
  }

  update(dt, g) {
    // calm: far away and soft. fighting: the whole band.
    const c = this.ctx;
    if (!c) return;
    this.feed();
    const p = g.player,
      hot =
        g.mode !== 'play'
          ? 0
          : g.bossFoe && !g.bossFoe.over
            ? 1
            : g.arena
              ? 1
              : g.foes.some((e) => !e.lamp && !e.gone && e.awake && Math.abs(e.x - p.x) < 900)
                ? 0.85
                : 0.12;
    this.heat = damp(this.heat, hot, hot > this.heat ? 2.4 : 0.55, dt);
    // The blade going home: the music holds its breath with her and lets it go on the click. One movement down and one up; it is never cut off
    const q = this.cue,
      held = g.seq && !g.seq.done ? (g.seq.big ? 1 : 0.4) : 0,
      calm = q && q.src === 'calm',
      own = calm ? 1 : lerp(0.8, 1.05, this.heat),
      far = clamp((g.slow - 0.16) / 0.3), // while the world crawls it sounds from far away; the short crawl after a sheath does not count
      open = (calm ? 15000 : lerp(2600, 16000, this.heat ** 1.3)) * lerp(1, 0.15, far);
    this.mus.gain.setTargetAtTime(
      (q ? q.v : 0) * own * (this.ducked ? 0.25 : lerp(1, 0.5, held)),
      c.currentTime,
      held ? 0.05 : 0.14,
    );
    this.lp.frequency.setTargetAtTime(
      this.ducked ? 420 : open * (Math.min(900, open) / open) ** held,
      c.currentTime,
      held ? 0.05 : 0.12,
    );
  }
}
