// The white page itself: her steps leave rings of thin ink on it, the old roads come up in it and go out again, and one line runs across all of it that nobody sees the end of.
// Whoever sits at the bridge has a hand on that line; it goes where his hand goes.
import { clamp, damp, hash, lerp, PI, rnd, TAU } from '../../util.js';
import { M } from '../../batch.js';
import { gapOf, strained } from '../../gap.js';
import { Rule } from '../../rules/rule.js';
import { loadHaoliang } from '../haoliang/scene.js';
import { BREAK, MOUTH as MOUTH_, SEAT } from './place.js';
import { PaperScenery } from './scene.js';

const STRIDE_ = 74, // from one step to the next
  INK = [0.1, 0.1, 0.13],
  RED = [0.62, 0.05, 0.03],
  LOW = 88, // how high the line runs
  REST = ['tai', 'yu', 'sha', 'deng', 'yun', 'cheng'];

export class Page extends Rule {
  constructor(g, level) {
    super(g, level);
    this.t = 0;
    this.rings = [];
    this.last = null;
    this.to = Object.fromEntries(REST.map((k) => [k, 0]));
    this.shake = 0; // his hand trembles, and the paper with it
    this.hush = 1; // where the light of all the pictures is going
    this.crack = { x: SEAT - 30, y: LOW, a: 0, on: 1, cut: 0 }; // where the hand is; a: how black; cut: so far it has mended, from the middle outwards
    this.torn = 0; // the break behind him: 0 closed, 1 pulled open
    this.pull = 0;
    this.mark = null; // her seam across it
    this.break_ = gapOf(this, BREAK, LOW, 0, 330);
    this.mouth = { a: 0, to: 0, out: 17 }; // the sheath of the whole world, once one can see it; out: how far the blade still stands out of it
  }

  enter() {
    const g = this.g;
    this.scene = g.scn = new PaperScenery(this.level);
    if (g.r && g.r.gl) loadHaoliang(g.r).catch((e) => console.error(e));
  }

  onThread() {}

  // ---- the pictures. now: at once
  show(id, now) {
    for (const k of REST) this.to[k] = k === id ? 1 : 0;
    if (now) this.scene.k = { ...this.to };
  }

  // two of them go by without stopping
  *pass(L, sec = 0.9) {
    for (const k of L) {
      this.show(k);
      yield sec;
    }
  }

  // what stood there runs off the paper
  wipe(id) {
    const g = this.g;
    this.to[id] = 0;
    this.scene.k[id] = 0.2;
    g.sfx('wipe');
    for (let i = 0; i < 9; i++) g.fx.ink(g.cam.x + rnd(-520, 520), rnd(40, 330), 5, 260);
  }

  // rings on the paper
  ring(x, y, r, a = 0.6, life = 1.5) {
    this.rings.push({ x, y, r, a, life, t: 0 });
  }

  step(dt) {
    const g = this.g,
      p = g.player,
      S = this.scene,
      C = this.crack;
    this.t += dt;
    for (const k of REST) S.k[k] = damp(S.k[k] || 0, this.to[k], this.to[k] ? 1.5 : 2.4, dt);
    S.hush = damp(S.hush, this.hush, 4, dt);
    this.pull = damp(this.pull, this.torn, 2.2, dt);
    C.a = damp(C.a, C.on, 1.6, dt);
    if (C.cut) C.cut += dt * 1500;
    this.mouth.a = damp(this.mouth.a, this.mouth.to, 2.6, dt);
    for (const q of this.rings) q.t += dt;
    this.rings = this.rings.filter((q) => q.t < q.life);
    if (S.dawn > 0.3 || p.hide) return;
    if (this.last === null || Math.abs(p.x - this.last) > 400) this.last = p.x;
    if (p.ground && Math.abs(p.x - this.last) > STRIDE_) {
      this.last = p.x;
      this.ring(p.x - p.f * 14, p.y + 3, 74);
    }
  }

  // hers, across the break
  seam() {
    const y = this.at(BREAK);
    return { a: [BREAK - 172, y + 3], b: [BREAK + 172, y - 3] };
  }

  // the hand has it
  hold(x, y) {
    this.crack.x = x;
    this.crack.y = y;
  }

  // the height of the line at x
  at(x) {
    const C = this.crack,
      y0 = (u) => LOW + (u - SEAT) * 0.03 + (hash(Math.round(u / 46) * 1.7) - 0.5) * 17,
      k = Math.exp(-(((x - C.x) / 210) ** 2));
    return (
      lerp(y0(x), C.y, k) +
      Math.sin(this.t * 47 + x * 0.05) * 2.6 * this.shake +
      Math.sin(this.t * 31 + x) * this.pull * 1.4 * Math.exp(-(((x - BREAK) / 200) ** 2))
    );
  }

  draw(b, x, hw) {
    const S = this.scene,
      paper = 1 - S.dawn;
    if (paper < 0.02) return;
    for (const q of this.rings) {
      const u = q.t / q.life,
        r = q.r * (0.25 + 0.75 * (1 - (1 - u) ** 2)),
        a = q.a * (1 - u) * paper;
      for (const [k, v] of [
        [1, 1],
        [0.62, 0.5],
      ])
        b.tube(
          Array.from({ length: 25 }, (_, i) => [
            q.x + Math.cos((i / 24) * TAU) * r * k,
            q.y + Math.sin((i / 24) * TAU) * r * k * 0.2,
          ]),
          Array.from({ length: 25 }, (_, i) => 0.7 + 0.8 * hash(i % 24)),
          [...INK, a * v],
          M.GLOW,
          0,
          0,
        );
    }
    this.line(b, x, hw, paper);
  }

  line(b, x, hw, paper) {
    const C = this.crack,
      a = C.a * paper;
    if (a < 0.02) return;
    const n = 64,
      x0 = Math.max(x - hw - 40, SEAT - 1500),
      x1 = Math.min(x + hw + 40, SEAT + 1500);
    if (x1 <= x0) return;
    for (const s of [0, 1]) {
      // two pieces, left and right of where it has already closed
      const u0 = s ? Math.max(x0, C.cut ? SEAT + C.cut : x0) : x0,
        u1 = s ? x1 : Math.min(x1, C.cut ? SEAT - C.cut : x1);
      if ((!C.cut && s) || u1 - u0 < 20) continue;
      const P = [],
        W = [],
        R = [];
      for (let i = 0; i <= n; i++) {
        const u = lerp(u0, u1, i / n),
          far = clamp(1.25 - Math.abs(u - SEAT) / 1250),
          open = this.pull * (this.mark ? 0.25 : 1) * Math.exp(-(((u - BREAK) / 120) ** 2));
        P.push([u, this.at(u)]);
        W.push((1.1 + 1.6 * hash(i * 3.3) + open * 13) * far);
        R.push((0.3 + open * 8.5) * far);
      }
      b.tube(P, W, [0.05, 0.045, 0.06, 0.92 * a], M.GLOW, 0, 0);
      if (this.pull > 0.02) b.tube(P, R, [...RED, a * this.pull], M.GLOW, 0.12, 0);
    }
  }

  // where he holds it: the hilt, half an inch of cold light, and the sheath that is the line
  blade(b) {
    const { a, out } = this.mouth;
    if (a < 0.02) return;
    const x = MOUTH_,
      P = (u) => [x + u, this.at(x + u)],
      dark = [0.07, 0.06, 0.08, a];
    b.tube([P(0), P(60), P(130), P(210)], [8, 7, 5, 1.6], dark, M.BODY, 0.03);
    b.tube([P(2), P(9)], [9.5, 9.5], [0.42, 0.34, 0.18, a], M.BODY, 0.06, 0);
    if (out > 0.4) {
      const m = P(-out / 2);
      b.tube([P(-out), P(1)], [5.4, 5.4], [0.86, 0.94, 1, a], M.GLOW, 0.7, 0);
      b.glow(m[0], m[1], 34, [0.4, 0.75, 1, 1], 0.5 * a);
      const k = (this.t * 0.35) % 1;
      if (k < 0.24) b.quad(m[0], m[1], 120 * Math.sin((k / 0.24) * PI), 2, 0, [0.35, 0.62, 0.8, a], M.GLOW, 1);
    }
    b.tube([P(-out - 5), P(-out)], [13, 13], [0.3, 0.25, 0.16, a], M.BODY, 0.05, 0);
    b.tube([P(-out - 76), P(-out - 5)], [6.4, 6.8], [0.16, 0.13, 0.17, a], M.BODY, 0.04);
  }

  overlay(b) {
    const t = this.t;
    this.blade(b);
    if (this.pull < 0.05 || this.scene.dawn > 0.5 || this.crack.cut) return;
    this.break_.y = this.at(BREAK);
    if (this.mark) {
      const { a, b: c } = this.mark,
        j = Math.sin(t * 60) * 1.2 * this.pull;
      for (const [w, k] of [
        [15, 0.4],
        [6, 1],
      ])
        b.seam(a[0], a[1] + j, c[0], c[1] - j, w, [0.12, 0.62, 0.86, k], M.SEAM, 0.6, 1, 3);
      return;
    }
    // red strokes that run outwards, away from each other: the same as at the sluice and at the bridge
    const q = this.break_,
      L = q.len / 2;
    for (const e of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.7 + i / 3) % 1,
          X = q.x + e * (14 + u * L);
        b.tube(
          [
            [X, this.at(X)],
            [X + e * 15, this.at(X + e * 15) + 1],
            [X + e * 34, this.at(X + e * 34)],
          ],
          [0.6, 3.4, 0.4],
          [0.78, 0.09, 0.05, 0.9 * Math.sin(u * PI) * this.pull],
          M.GLOW,
          0.2,
          0,
        );
      }
    strained(b, q, t, this.pull, false);
  }
}
