// Those on this road who do nothing to anybody: two old ones in the mud, who keep each other alive with what foam they have; and what the water shows when there is water again.
import { clamp, damp, E, hash, hex, lerp, PI, smooth } from '../../util.js';
import { M } from '../../batch.js';
import { Figure } from '../../figure.js';
import { cutout } from '../../drawings/cutout.js';
import { pearl } from '../../drawings/marsh.js';

const MUD = hex(0x4a3524);

// One blows a mouthful of foam to the other, and gets one back. At some time one of them bites
export class Old {
  constructor(g, x) {
    Object.assign(this, { g, x, y: 0, w: 120, t: 0, bit: 0, top: '20vh' });
    this.rigs = ['man', 'woman'].map(
      (pose) => new Figure('barge', 'old', { hip: 64, first: 'sleep', scale: 0.94, names: { sleep: pose } }),
    );
  }

  // they do not know that anybody is looking
  bite() {
    if (this.bite_) return;
    this.bite_ = 1;
    this.g.sfx('snip');
  }

  update(dt) {
    this.t += dt;
    this.bit = damp(this.bit, this.bite_ ? 1 : 0, 5, dt);
    this.rigs.forEach((r, i) => {
      const s = i ? 1 : -1,
        turn = Math.sin(this.t * 1.1 + (i ? PI : 0));
      r.update(
        dt,
        this.x + s * lerp(74, 56, this.bit),
        -4,
        -s,
        'sleep',
        { r: -Math.max(0, turn) * 0.05 - (i ? 0 : this.bit * 0.08), y: 0 },
        6,
      );
    });
  }

  draw(b, x, hw) {
    if (Math.abs(this.x - x) > hw + 300) return;
    b.quad(this.x, 0, 367, 23, 0, [...MUD.slice(0, 3), 0.54], M.DISC, 0.02);
    this.rigs.forEach((r) => r.draw(b));
    // what goes to and fro between them
    if (this.bit < 0.5) {
      const u = (this.t * 0.35) % 2,
        k = u < 1 ? E.io(u) : 1 - E.io(u - 1),
        [p, q] = this.rigs.map((r) => r.j.tip);
      for (let i = 0; i < 4; i++)
        pearl(
          b,
          lerp(p[0], q[0], clamp(k + (i - 1.5) * 0.06)),
          lerp(p[1], q[1], k) + Math.sin(this.t * 4 + i) * 4,
          9 - i * 1.4,
          1,
        );
    }
    b.quad(this.x, 1, 290, 11, 0, [...MUD.slice(0, 3), 0.65], M.DISC, 0.03);
    b.quad(this.x - 24, 4, 103, 3, 0, [0.72, 0.6, 0.44, 0.5], M.DISC, 0.1);
  }
}

// 雨后水洼. The flock circles low, then folds into a reflection. These
// anchors line up with the knot, shoulders, sleeve, stick and rim of the basin.
const FLOCK = [
  [32, 173],
  [41, 143],
  [21, 133],
  [51, 117],
  [9, 105],
  [-4, 89],
  [31, 72],
  [73, 87],
  [80, 49],
  [40, 37],
  [6, 41],
  [-27, 39],
  [-53, 40],
  [-72, 66],
  [-63, 83],
  [-34, 92],
  [-10, 65],
  [-93, 44],
];
export class Mirror {
  constructor(g, x) {
    Object.assign(this, {
      g,
      x,
      y: 0,
      t: 0,
      k: 0,
      show: 0,
      open: 0,
      form: 0,
      beat: 0,
      lamp: null,
      wet: false,
      rain: 0,
    });
    this.taps = [2, 2, 2];
    this.notes = 0;
  }

  tap(strong) {
    this.beat = strong ? 1 : 0.8;
    this.taps[this.notes++ % 3] = 0;
  }

  update(dt) {
    this.t += dt;
    if (this.g.bossFoe?.rain || this.open) this.wet = true;
    this.rain = damp(this.rain, this.wet ? 1 : 0, 2.35, dt);
    this.k = damp(this.k, this.open, 1.9, dt);
    this.beat = Math.max(0, this.beat - dt * 4.1);
    for (let i = 0; i < this.taps.length; i++) this.taps[i] = Math.min(2, this.taps[i] + dt);
    this.form = damp(this.form, smooth(0.21, 0.97, this.show), this.show < 0.4 ? 2.65 : 6.5, dt);
  }

  draw(b, x, hw) {
    if (this.k < 0.09 || Math.abs(this.x - x) > hw + 410) return;
    const { k, t, form } = this;
    FLOCK.forEach(([u, v], i) => {
      const seed = hash(i * 31 + 9),
        phase = t * (0.51 + seed * 0.47) + i * 2.39;
      const fold = smooth(seed * 0.24, 0.91, form);
      const px = lerp(Math.cos(phase) * (96 + seed * 119), u, fold);
      const py = lerp(93 + Math.sin(phase * 1.37) * (39 + hash(i * 5) * 32), v, fold);
      const flap = 0.31 + 0.69 * Math.abs(Math.sin(t * (2.86 + seed) + i));
      const w = (14 + seed * 15) * smooth(0.08, 0.68, k) * (1 - 0.44 * fold);
      const sway = Math.sin(t * 3 + py * 0.24);
      const a = k * (0.72 + 0.16 * sway) * (1 - smooth(0.52, 1, form) * 0.96);
      if (a < 0.05) return;
      cutout(b, 'delta', 'water.wing', this.x + px * k + 1.51 * sway, -py * k, flap * w, -w * 0.65, {
        angle: 0.33 * Math.sin(t * 1.91 + i) + 0.25 * Math.sin(phase),
        alpha: a,
        tint: [0.62, 0.96, 1, 1],
      });
      b.glow(this.x + px * k, -py * k, w * 0.82, [0.25, 0.77, 0.81, 1], a * 0.18);
    });
  }

  front(b, x, hw) {
    if (this.rain < 0.015) return;
    const tile = 532;
    for (let j = Math.floor((x - hw - 82) / tile); j <= Math.floor((x + hw) / tile); j++) {
      for (let i = 0; i < 43; i++) {
        const seed = j * 73 + i,
          z = hash(seed + 0.5),
          phase = this.t * (0.91 + z * 0.62) + hash(seed + 15.4),
          u = phase % 1,
          n = Math.floor(phase),
          X = tile * (j + hash(seed * 7.2 + n)) + (1 - u) * 78,
          end = -hash(seed * 3.8) * 87,
          Y = end + 683 * (1 - u),
          length = 8 + z * 18;
        // Vary the distance of each plane and let the taper touch the ground.
        const a = (0.096 + z * 0.18) * this.rain * smooth(0, 0.048, 1 - u);
        b.tube(
          [
            [X + length * 0.12, Y + length],
            [X, Y],
          ],
          [0.09, 0.24 + 0.28 * z],
          [0.67, 0.86, 0.9, a],
          M.GLOW,
          0.11,
          0,
        );
      }
    }
  }
}
