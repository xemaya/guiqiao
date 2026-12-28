// The white page itself: her steps leave rings of thin ink on it, the old roads come up in it and go out again, and one line runs across all of it that nobody sees the end of.
// Whoever sits at the bridge has a hand on that line; it goes where his hand goes.
import { clamp, damp, hash, lerp, PI, rnd, smooth, TAU } from '../../util.js';
import { frameOf, stamp } from '../../figure.js';
import { mark } from '../../drawings/strikes.js';
import { cutout } from '../../drawings/cutout.js';
import { M, STRIDE } from '../../batch.js';
import { gapOf } from '../../gap.js';
import { Rule } from '../../rules/rule.js';
import { loadHaoliang } from '../haoliang/scene.js';
import { BREAK, MOUTH as MOUTH_, SEAT } from './place.js';
import { PaperScenery } from './scene.js';
import { reflection } from './wash.js';
import { Stride } from './stride.js';
import { Transfer } from './parting.js';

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
    this.stains = {};
    this.wet = 0;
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
    this.scene.page = this;
    if (g.r && g.r.gl) loadHaoliang(g.r).catch((e) => console.error(e));
  }

  onThread() {}

  // Only a live fight. The opening bank, the kneeling handover, both endings
  // and the returning title use the original page and the original water.
  get opponent() {
    const him = this.g.bossFoe;
    return him && !him.over && him.st !== 'intro' && !this.torn && !this.closed ? him : null;
  }

  // ---- the pictures. now: at once
  show(id, now) {
    if (this.opponent) {
      const previous = this.stains[this.road];
      if (previous) previous.leaving = this.t;
      this.road = id;
      // Lock to the point where the hand opened this scene. Following him
      // through a dash would pull the whole painting along with his wrist.
      if (id) this.stains[id] = { x: this.crack.x, y: this.crack.y, began: this.t - (now ? 1 : 0) };
    }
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
  wipe(id, x = this.crack.x, y = this.crack.y) {
    const g = this.g;
    const stain = this.opponent && this.stains[id];
    this.to[id] = 0;
    if (stain) stain.cut = { x, y, at: this.t };
    else this.scene.k[id] = 0.2;
    g.sfx('wipe');
    // Retain the original number, lifetimes and random draws. Only these
    // flecks of loosened ink fall away from the place the player touched.
    for (let i = 0; i < 9; i++) {
      const dx = rnd(-520, 520), h = rnd(40, 330);
      if (!stain) {
        g.fx.ink(g.cam.x + dx, h, 5, 260);
        continue;
      }
      const first = g.fx.p.length;
      g.fx.ink(x + dx * 0.115, y + (h - 165) * 0.13, 5, 115);
      for (let j = first; j < g.fx.p.length; j++) {
        const q = g.fx.p[j];
        q.size *= 0.16;
        q.vx += dx * 0.42;
        q.vy += 76;
        q.g = 380;
        q.c = [0.044, 0.053, 0.065, 0.44];
      }
    }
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
    const foe = this.opponent;
    this.wet = damp(this.wet, foe?.phase === 3 ? 1 : foe?.phase === 2 ? 0.3 : 0, foe ? 2.2 : 16, dt);
    for (const k of REST) S.k[k] = damp(S.k[k] || 0, this.to[k], this.to[k] ? 1.5 : 2.4, dt);
    S.hush = damp(S.hush, this.hush, 4, dt);
    this.pull = damp(this.pull, this.torn, 2.2, dt);
    C.a = damp(C.a, C.on, 1.6, dt);
    if (C.cut) C.cut += dt * 1500;
    this.mouth.a = damp(this.mouth.a, this.mouth.to, 2.6, dt);
    // Only during the scripted handover. Walking up to the seam and deciding
    // whether to cross or close it always use her normal controllable poses.
    const holding = !p.ctl && this.mouth.a > 0.08 && (p.rig.fr === 'sh1' || p.rig.fr === 'sh2');
    S.grip = holding || this.bearing || this.closed ? this : null;
    if (holding && !this.bearing) this.lapel = [MOUTH_ - this.mouth.out - 83, 75];
    if (this.walk && !p.ctl) {
      if (this.transfer && !this.transfer.update()) this.transfer = null;
      S.grip ||= this.transfer ? this : this.walk;
    }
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

  changePose(kind) {
    this.transfer = new Transfer(this, kind);
    this.scene.grip = this;
  }

  // Her fist replaces his. Use the unarmed, kneeling reach on both the
  // last page and its returning title. The down pose drops the blade.
  bear() {
    const p = this.g.player, q = frameOf('last', 'end.take');
    this.bearing = true;
    this.scene.grip = this;
    this.hold(p.x - (q.t[0] - q.o[0]) * q.s, (q.o[1] - q.t[1]) * q.s);
    this.lapel = [p.x - 35, 78];
  }

  // the height of the line at x
  at(x) {
    const C = this.crack,
      y0 = (u) => {
        const a = Math.floor(u / 68),
          f = u / 68 - a;
        const wash = lerp(hash(a * 1.7), hash((a + 1) * 1.7), f * f * (3 - 2 * f));
        return LOW + (u - SEAT) * 0.03 + (wash - 0.5) * 14 + 1.3 * Math.sin(u * 0.085);
      },
      k = Math.exp(-(((x - C.x) / 210) ** 2));
    const paper =
      lerp(y0(x), C.y, k) +
      Math.sin(this.t * 47 + x * 0.05) * 2.6 * this.shake * (this.opponent ? smooth(0, 46, Math.abs(x - C.x)) : 1) +
      Math.sin(this.t * 31 + x) * this.pull * 1.4 * Math.exp(-(((x - BREAK) / 200) ** 2));
    // While the blade is visible the crack meets the rigid parts at both ends.
    const d = x - MOUTH_,
      lock = this.mouth.a * smooth(-168, -84, d) * (1 - smooth(224, 328, d));
    return lerp(paper, C.y + Math.sin(this.t * 43) * 1.4 * this.shake, lock);
  }

  draw(b, x, hw) {
    const S = this.scene,
      paper = 1 - S.dawn;
    if (paper < 0.02) return;
    for (const q of this.rings) {
      const u = q.t / q.life,
        r = q.r * (0.25 + 0.75 * (1 - (1 - u) ** 2)),
        a = q.a * (1 - u) * paper;
      if (this.opponent) {
        // Each step leaves a shallow ink ripple, broken at the dry edges.
        for (const side of [-1, 1]) {
          const arc = [], pressure = [];
          for (let i = 0; i <= 10; ++i) {
            const angle = (i - 5) * 0.263;
            const grain = hash(q.x * 0.1 + i + side);
            arc.push([q.x + Math.sin(angle) * r, q.y - 4 + Math.cos(angle) * r * 0.16 * side + grain]);
            pressure.push(Math.cos(angle) * (0.34 + 1.13 * grain));
          }
          b.tube(arc, pressure, [0.12, 0.16, 0.17, a * (0.43 + this.wet * 0.2)], M.PAPER, 0, 0);
        }
        continue;
      }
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
    const start = b.n * STRIDE;
    this.line(b, x, hw, paper);
    const talk = this.g.talk;
    if (this.walk && this.mark && talk.on && talk.cur && talk.L[talk.i][1].length >= 8) {
      // The seam is still there, only paler under the dialogue. Both
      // measurements were taken by Talk when this column was placed.
      const width = talk.cur.wide;
      const center = parseFloat(talk.cur.style.left) * 0.01 + width * 0.5;
      if (Number.isFinite(center)) {
        const { cam, r } = this.g;
        const scale = cam.zoom / (2 * r.halfW);
        for (let i = start; i < b.n * STRIDE; i += STRIDE) {
          const u = Math.abs((b.d[i] - cam.x) * scale + 0.5 - center) - width * 0.33;
          b.d[i + 9] *= 0.12 + 0.88 * smooth(0, 0.022, u);
        }
      }
    }
    this.blade(b);
    if(this.scene.choice?.on)this.tear(b);
  }

  line(b, x, hw, paper) {
    const C = this.crack,
      a = C.a * paper,
      held = this.opponent,
      stain = held && this.stains[this.road],
      source = stain?.cut || stain;
    if (a < 0.02 || this.closed) return;
    const x0 = Math.max(x - hw - 40, SEAT - 1500),
      x1 = Math.min(x + hw + 40, SEAT + 1500);
    if (x1 <= x0) return;
    for (const s of [0, 1]) {
      // two pieces, left and right of where it has already closed
      const u0 = s ? Math.max(x0, C.cut ? SEAT + C.cut : x0) : x0,
        u1 = s ? x1 : Math.min(x1, C.cut ? SEAT - C.cut : x1);
      if ((!C.cut && s) || u1 - u0 < 20) continue;
      const n = Math.ceil((u1 - u0) / 8),
        anchor = held && C.x > u0 && C.x < u1 ? Math.round(n * (C.x - u0) / (u1 - u0)) : -1,
        P = [],
        W = [],
        R = [],
        wisps = [];
      for (let i = 0; i <= n; i++) {
        const u = i === anchor ? C.x : lerp(u0, u1, i / n),
          far = clamp(1.25 - Math.abs(u - SEAT) / 1250),
          open = this.pull * (this.mark ? 0.25 : 1) * Math.exp(-(((u - BREAK) / 120) ** 2));
        // Pressure runs along the split first. On a successful reply its
        // point of departure becomes the intersection of the two strokes.
        const arrival = source ? this.t - (source.at ?? source.began) - Math.abs(u - source.x) * 0.00052 : -1;
        const surge = smooth(-0.02, 0.075, arrival) * (1 - smooth(0.075, 0.26, arrival));
        const dry = hash(Math.floor(u / 8) * 3.3),
          d = Math.abs(u - C.x),
          grip = held ? (1 - smooth(12, 114, d)) * smooth(1, 32, d) : 0,
          width = (1.1 + dry * 0.94 + grip * (2.4 + dry) + surge * (0.4 + 2.8 * dry) + open * (5.4 + dry * 3.6)) * far;
        P.push([u, this.at(u) + surge * smooth(0, 46, d) * (stain?.cut ? -3 : 3)]);
        W.push([width * (1 + 0.13 * dry), width * (0.78 + 0.24 * hash(Math.floor(u / 12) * 1.83))]);
        R.push((0.42 + open * (2.6 + dry * 2.7)) * far);
        wisps.push([u, P[i][1] + width * (1.65 + dry * 0.35)]);
      }
      if (anchor >= 0) {
        // Where his thumb pinches the paper, the lip splits on either side
        // of the grip and flattens again away from the hand.
        const lo = Math.max(anchor - 22, 0), hi = Math.min(n, anchor + 22);
        const under = [], fold = [], sizes = [];
        for (let i = lo; i <= hi; ++i) {
          const [x, y] = P[i], d = Math.abs(x - C.x);
          const lift = smooth(0, 39, d) * (1 - smooth(34, 156, d));
          const k = lift * (0.48 + 0.52 * hash(Math.floor(x / 13)));
          under.push([x, y - 4 * lift]);
          fold.push([x, y + (5 + k * 8) * lift]);
          sizes.push(k);
        }
        b.tube(under, sizes.map((k) => 9 * k), [0.12, 0.15, 0.16, 0.24 * a], M.PAPER, 0, 0);
        b.tube(fold, sizes.map((k) => 2.2 * k), [1, 0.95, 0.78, 0.77 * a], M.GLOW, 0, 0);
      }
      b.tube(P, W, [0.06, 0.045, 0.075, 0.83 * a], M.PAPER, 0, 0);
      b.tube(
        wisps,
        R.map((r, i) => r * 0.26 * (0.5 + 0.5 * Math.sin(P[i][0] * 0.062))),
        [0.25, 0.09, 0.06, 0.34 * a],
        M.PAPER,
        0,
        0,
      );
      if (this.pull > 0.02) b.tube(P, R, [...RED, a * this.pull], M.GLOW, 0.12, 0);
    }
  }

  // The ordinary sheath pose includes a second blade. Here her glove meets
  // the moving hilt. Keep the knee planted while her arm reaches forward.
  take(b) {
    const motion = this.transfer;
    if (motion?.gettingUp) motion.drawWeapon(b, false);
    this.posture(b, motion);
    if (motion?.gettingUp) motion.drawWeapon(b, true);
  }

  posture(b, motion) {
    if (motion?.load.planted) {
      motion.stance.draw(b, true, motion.load);
      return;
    }
    if (this.closed && !motion) {
      const p = this.g.player;
      (this.scene.stride || (this.still ??= new Stride(p, p.x))).draw(b, true);
      return;
    }
    const rise = motion?.load.rise || 0;
    if (this.bearing) {
      const q = frameOf('last', 'end.take');
      const { x } = this.crack, y = this.at(x);
      const t = this.t, first = b.n;
      stamp(b, 'last', 'end.take', (u, v, w) => {
        const sleeve = 1 - smooth(0.31, 0.76, u / q.r[2]);
        const gust = Math.sin(t * 2.25 + v * 0.019) * sleeve * w;
        const wrist = smooth(0.56, 0.93, u / q.r[2]) * smooth(83, 121, v);
        return [
          x - (u - q.t[0]) * q.s + 6 * gust + rise * 1.72 * wrist,
          (q.o[1] - v) * q.s + 3.5 * gust + (y - this.crack.y) * wrist + rise * (1 - smooth(182, 262, v)) * (1 - 0.72 * wrist),
        ];
      });
      // The returning light falls on the folds nearest the lamp. It is
      // the same moving lamp that just flew out of her lapel.
      const light = this.g.beats.who.zhu;
      if (light?.alpha > 0.02 && Math.abs(light.x - x) < 430) {
        const [lx, ly] = light.lamp();
        for (let k = first * STRIDE; k < b.n * STRIDE; k += STRIDE) {
          const dx = b.d[k] - lx, dy = b.d[k + 1] - ly;
          const warm = light.alpha * light.lit * Math.exp(-(dx * dx + dy * dy) / 15800);
          b.d[k + 6] *= 1 + warm * 1.1;
          b.d[k + 7] *= 1 + warm * 0.43;
          b.d[k + 8] *= 1 - warm * 0.14;
        }
      }
      const contact = 1 - smooth(2, 7, Math.abs(rise));
      b.glow(x, y, 20, [0.58, 0.82, 1, 1], contact * (0.15 + 0.06 * Math.sin(t * 3)));
      return;
    }
    const { out } = this.mouth;
    // In the slow final push the eye stays on the same hand. Her gaze
    // lifts during the close view, when guard and sheath actually touch.
    const n = out > (this.walk ? 0 : 9) ? 'end.take' : 'end.push',
      q = frameOf('last', n);
    const blade = motion?.gettingUp ? motion.sword() : null;
    const tx = MOUTH_ - out - 26, ty = this.at(MOUTH_);
    const hand = blade?.wrist || [tx, ty];
    stamp(b, 'last', n, (u, v, w) => {
      // This row starts below the jaw in both paintings. Foreshortening
      // belongs to the embroidered sleeve, never the face or the planted leg.
      const arm = smooth(83, 121, v) * (1 - smooth(168, 250, v));
      const reach = (q.t[0] - u) / q.r[2];
      const shoulder = this.walk ? (1 - smooth(0.1, 0.49, reach)) * arm : 1 - smooth(0.13, 0.42, reach);
      const tail = w * (1 - shoulder) * Math.sin(2.8 * this.t - v * 0.019);
      const lift = rise * (1 - smooth(171, 264, v));
      const waist = tx + out - (n === 'end.take' ? 15 : 3) + lift * (blade ? 0.69 : 1.02);
      return [
        lerp(waist, hand[0], shoulder) + (u - q.t[0]) * q.s + 5 * tail,
        (q.o[1] - v) * q.s + (hand[1] - (q.o[1] - q.t[1]) * q.s) * shoulder + 2.8 * tail + lift * (1 - shoulder),
      ];
    });
  }

  // where he holds it: the hilt, half an inch of cold light, and the sheath that is the line
  blade(b) {
    const { a, out } = this.mouth;
    if (a < 0.02 || this.closed) return;
    const x = MOUTH_,
      y = this.at(x),
      P = (u) => [x + u, y],
      opt = { alpha: a };
    // The fingers close over the hilt and the narrow brass neck.
    b.tube([P(-2), P(24)], [4.5, 5], [0.32, 0.22, 0.115, a], M.BODY, 0.05, 0);
    cutout(b, 'last', 'end.hilt', x - out - 32, y, 66, 24, opt);
    if (out > 0.4) {
      const m = P(-out / 2);
      b.tube([P(-out), P(1)], [3.5, 3.5], [0.86, 0.94, 1, a], M.GLOW, 0.7, 0);
      b.glow(m[0], m[1], 34, [0.4, 0.75, 1, 1], 0.5 * a);
      const k = (this.t * 0.35) % 1;
      const choice = this.scene.choice;
      if (choice?.on) {
        const pulse = this.answerLight();
        mark(b, 'silver', m[0], m[1], 94 + pulse * 54, 17, 0, pulse * a, 0.33);
      } else if (k < 0.24) b.quad(m[0], m[1], 120 * Math.sin((k / 0.24) * PI), 2, 0, [0.35, 0.62, 0.8, a], M.GLOW, 1);
    }
  }

  overlay(b) {
    const foe = this.opponent;
    if (foe) reflection(this.g.r.back, b, this.t, this.wet, this.g.player, foe);
    // The slim neck is held by his fingers. From the far edge of that
    // grip the scabbard lies on top of the sleeve and robe.
    if (!this.closed && this.mouth.a > 0.02)
      cutout(b, 'last', 'end.sheath', MOUTH_ + 104, this.at(MOUTH_), 198, 14, { alpha: this.mouth.a });
    if(!this.scene.choice?.on)this.tear(b);
  }

  answerLight() {
    const c = this.scene.choice;
    if (!c?.on || !c.free) return 0;
    const t = (c.elapsed - c.readyAt) % 3.6;
    return smooth(0, 0.38, t) * (1 - smooth(0.38, 1.34, t));
  }

  tear(b) {
    if (this.pull < 0.05 || this.scene.dawn > 0.5 || this.crack.cut) return;
    const t=this.t;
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
    // A curved tear needs the travelling flecks above. The rigid, straight
    // links used by the sluice would float above this line.
    const pulse = this.answerLight();
    b.glow(q.x, q.y, 64 + 26 * pulse, [1, 0.18, 0.07, 1], (0.36 + 0.12 * Math.sin(t * 6) + 0.32 * pulse) * this.pull);
    if (pulse > 0)
      for (const dir of [-1, 1]) {
        const x = q.x + dir * (32 + 11 * pulse);
        mark(b, 'scarlet', x, this.at(x), dir * 84, 15, 0, 0.66 * pulse, 0.16);
      }
  }
}
