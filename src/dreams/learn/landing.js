// 濠梁 · 落碑取刀. Six wings, a body, then two attempts. Timings
// belong to world updates, so pausing or rendering twice never strikes twice.
import { clamp, lerp, smooth, hash, PI } from '../../util.js';
import { M } from '../../batch.js';
import { wing } from '../../opening/wings.js';
import { drawArrival, GRAB, DISTANCE } from '../../opening/arrival.js';
import { drawSteel } from '../../opening/draw.js';
import { CONTACT, closeBlade } from '../../opening/half-inch.js';
import { STELE, SWORD, WATER } from './place.js';
const BORN = 1.97,
  FIRST = 1.33,
  ASK = 0.42,
  AGAIN = 2.36,
  AFTER = 0.95;
const TELL = { k: [['L'], '归鞘'] },
  PAD = { k: [['Y'], '归鞘'] };
const LIGHT = [0.45, 0.93, 1, 1],
  GOLD = [1, 0.74, 0.33, 1];
const roost = [
  [-17, 93],
  [-6, 103],
  [11, 110],
  [22, 100],
  [-31, 84],
  [19, 80],
];

export class Landing {
  constructor(g) {
    this.g = g;
    this.fadeIn = 310;
    this.t = this.age = 0;
    this.st = 'white';
    this.n = 0;
    this.scn = g.scn.state;
    this.scn.swordTaken = false;
    this.reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.scn.foreground = false;
    g.v.paper = 0;
    g.ui.el.classList.add('atBlade');
    g.player.x = SWORD - DISTANCE;
    this.view();
    const cam = g.cam;
    cam.bx = undefined;
    cam.by = cam.y = cam.look[2] + 116;
    cam.zoom = cam.tz;
    cam.x = cam.look[0];
    g.sfx('drip');
  }

  get shaped() {
    return this.st !== 'white';
  }
  get sinceBirth() {
    return this.age - BORN;
  }

  get close() {
    if (!this.shaped) return 0;
    if (this.st === 'last') return 1 - smooth(0.29, 0.44, this.t);
    return smooth(0.945, 1.15, this.sinceBirth);
  }

  view() {
    const { g, age } = this,
      cam = g.cam;
    const climb = smooth(0, 1.55, age),
      near = smooth(1.34, 2.95, age),
      leave = this.st === 'last' ? smooth(0.28, AFTER, this.t) : 0;
    const z = this.reduced ? 1.78 : 1.94 + 0.25 * climb + 0.5 * near;
    const ratio = clamp(g.r.halfH / 376, 1, 1.53);
    const grip = this.lifted && !this.n && !this.reduced;
    cam.tz = lerp((grip ? 4.55 : z) * ratio, 1.36, leave);
    cam.look = grip
      ? [SWORD - 26, 1, -2]
      : [lerp(STELE + 44, SWORD - 15, near) + leave * 58, 1, lerp(lerp(-61, -27, climb), -12, leave)];
  }

  step(dt) {
    const { g } = this;
    this.t += dt;
    this.age += dt;
    // A direction held through the menu fade is still a valid first step.
    if (this.age > 0.12 && g.input.x) return this.out();
    if (!this.shaped) {
      if (!this.perched && this.age >= 1.13) {
        this.perched = true;
        g.sfx('wing', 1);
      }
      if (this.age >= BORN) this.born();
    } else {
      if (!this.lifted && this.sinceBirth >= GRAB) {
        this.lifted = true;
        g.sfx('silk');
        if (!this.reduced) {
          // Cut on the closing fingers. Keep the contact at the same height
          // in the tighter shot while she straightens behind the blade.
          this.view();
          const camera = g.cam;
          const ratio = camera.zoom / camera.tz;
          camera.bx = SWORD + (camera.x - SWORD) * ratio;
          camera.by = 130 + (camera.y - 130) * ratio;
          camera.zoom = camera.tz;
        }
      }
      if (!this.n && this.t >= FIRST) this.push();
      if (this.n) {
        if (!this.struck && this.t >= CONTACT) {
          this.struck = true;
          g.sfx('wood');
          if (!this.reduced) g.shake(this.n === 1 ? 1.5 : 2.3);
        }
        if (this.st === 'last') {
          if (this.t >= AFTER) return this.out();
        } else {
          g.hintNow = this.t >= ASK ? (g.input.device === 'pad' ? PAD : TELL) : null;
          if (this.t >= AGAIN || (this.requested && this.t >= 0.54)) this.push();
        }
      }
    }
    this.view();
  }

  born() {
    const g = this.g,
      p = g.player;
    this.st = 'sword';
    this.t = 0;
    this.scn.swordTaken = true;
    p.hide = false;
    p.f = 1;
    p.rig.fresh = true;
    p.mp = p.maxMp;
    g.sfx('wing', 2);
    g.ripple?.(p.x);
    if (!this.reduced) g.v.flash = 0.12;
  }

  push() {
    this.n++;
    this.struck = false;
    this.t = 0;
    this.g.sfx('sheathSoft');
    this.g.hintNow = null;
    this.g.ui.tell(null);
    if (this.n > 1) this.st = 'last';
  }

  key(k) {
    if (k === 'ok' || k === 'l' || k === 'r' || k === 'jump' || k === 'dash') {
      this.out();
      if (k === 'jump' || k === 'dash') this.g.player.press(k);
    } else if (this.st !== 'last' && (k === 'sheath' || k === 'atk')) {
      if (this.n && this.t >= 0.3) this.push();
      else {
        this.requested = true;
        // Let the first key draw the butterflies in sooner, without skipping
        // the meaning of either stop or accepting a third attempt.
        if (!this.shaped) this.age = Math.max(this.age, 1.22);
      }
    }
    return true;
  }

  out() {
    const g = this.g,
      p = g.player;
    if (g.pro !== this) return;
    this.scn.swordTaken = true;
    this.scn.foreground = true;
    g.pro = null;
    g.v.paper = 0;
    g.cam.look = null;
    g.cam.tz = 1;
    // A skip on the grip cut must show the landing and the first step.
    g.cam.zoom = Math.min(g.cam.zoom, 2.25);
    g.hintNow = null;
    g.ui.tell(null);
    g.ui.el.classList.remove('atBlade');
    p.hide = false;
    p.ctl = true;
    p.atk = null;
    p.rig.stop();
    p.to('idle');
    g.ui.show(true);
    g.flow.announce();
    g.snd.music(g.dream.music);
    g.lesson?.next();
  }

  near(r) {
    drawArrival(r, this);
  }

  // Cold light is reflected first. The solid butterfly beneath the player
  // appears only when the flock has actually taken human shape.
  draw(b) {
    const t = this.age,
      p = this.g.player;
    if (this.st === 'last' && this.close < 0.999) drawSteel(b, p, this.t);
    if (t < 2.53) {
      const a = smooth(0.35, 1.35, t) * (1 - smooth(1.53, 2.03, t));
      if (a > 0) b.glow(STELE, 89, 92, LIGHT, a * 0.35);
      const r = smooth(1.78, 2.5, t);
      if (r > 0 && r < 1) {
        b.glow(p.x, p.y + 76, 119, LIGHT, Math.sin(r * PI) * 0.53);
        b.quad(p.x, WATER, 28 + 282 * r, 5 + 36 * r, 0, [0.82, 0.98, 1, 1 - r], M.RING, 0.65, 0.19);
      }
    }
    if (this.shaped && this.n === 0) {
      const a = smooth(0.48, 0.7, this.t);
      b.glow(SWORD, 119, 32, GOLD, 0.26 + 0.47 * a);
    }
  }

  // World anchoring keeps all six paths on the same stele at any zoom.
  over(r) {
    const { g, age: t } = this;
    if (t < 2.72)
      for (let i = 0; i < roost.length; i++) {
        const [dx, dy] = roost[i];
        const late = i * 0.084,
          arrive = smooth(0.04 + late, 1.14 + late * 0.61, t);
        const u = smooth(1.47 + late * 0.44, 2.14 + late * 0.51, t);
        const bend = i % 2 ? -1 : 1,
          drift = this.reduced ? 0.25 : 1;
        const x =
          lerp(
            lerp(STELE + (i % 3 === 1 ? -206 : 167) + hash(i) * 85, STELE + dx, arrive),
            g.player.x + (i - 3) * 17,
            u,
          ) +
          (Math.sin(arrive * 5 + i) * 40 * (1 - arrive) + Math.sin(u * PI) * bend * 22) * drift;
        const y =
          lerp(lerp(172 + hash(i + 2) * 93, dy, arrive), 45 + hash(i + 5) * 55, u) +
          (Math.sin(arrive * 6 + i) * 26 * (1 - arrive) + Math.sin(u * PI) * (40 + i * 8)) * drift;
        const [px, py] = g.cam.project(r, x, y);
        const perch = arrive > 0.982 && u < 0.02;
        const scale = (r.H / (2 * r.halfH)) * g.cam.zoom;
        const size = (19 + (i % 3) * 4 + (i === 0 ? 74 : 18) * (1 - arrive)) * scale;
        const alpha =
          (i === 0 ? 1 : smooth(late, late + 0.18, t)) * (1 - smooth(2.02 + late * 0.61, 2.32 + late * 0.73, t));
        const ang = lerp((i % 3 === 1 ? 1 : -1) * 1.33, bend * 0.34, arrive) + u * 1.65;
        const phase = (perch ? 2.1 : 10.6) * t + i * 1.57;
        const bank = bend * (0.4 + 0.16 * Math.sin(t * 2 + i));
        if (!this.shaped) {
          const m = g.cam.project(r, x, 2 * WATER - y);
          wing(r, px, 1 - m[1], size, phase, PI - ang, bank, 0.36 * alpha, 0.1, perch);
        }
        wing(r, px, 1 - py, size, phase, ang, bank, alpha, 0.018 + u * 0.24, perch);
      }
    closeBlade(r, this);
  }
}
