// Her three unhurried walks on the bridge. The front boot stays planted
// until the other has landed. Distance, including the last short step,
// comes from the actor herself. Rendering never advances the choreography.
import { clamp, smooth } from '../../util.js';
import { forearm, piece } from '../../drawings/standing.js';
import { cutout } from '../../drawings/cutout.js';

// At the hem the legs pass behind the three folds. Each shoe is separate
// from its shin so the sole can stay flat while the knee goes past it.
const folds = [
  [[0, 264, 423], [30, 277, 423], [72, 249, 423], [106, 218, 423], [118, 0, 423],
    [143, 0, 339], [162, 0, 335], [185, 0, 343], [195, 0, 349], [200, 0, 364], [201, 0, 423], [327, 0, 423]],
  [[327, 0, 198], [340, 0, 188], [366, 0, 175], [380, 0, 145]],
  [[327, 219, 343], [338, 231, 337], [345, 239, 336], [378, 214, 344], [398, 210, 337]],
  [[327, 361, 410], [332, 365, 410], [346, 366, 410]],
];
const hair = [[0, 0, 276], [30, 0, 290], [72, 0, 254], [106, 0, 223], [118, 0, 184]];
// Same coat, with the blade and tassel cut away after the one final click.
const home = [
  ...folds[0].slice(0, 7), [185, 151, 343], [195, 158, 349], [200, 164, 364], [201, 165, 423],
  [207, 173, 423], [256, 173, 423], [260, 164, 423], [265, 76, 423], [285, 39, 423],
  [303, 13, 423], [307, 0, 423], [327, 0, 423],
];
// The underfolds are visible only when the foot that was in front of
// one has lifted away. Take the lining from inside the same robe.
const lining = [[315, 241, 303], [354, 230, 305], [374, 225, 295], [386, 244, 278]];
const legs = [
  {
    ankle: -43,
    angle: 0.49,
    shin: [[322, 194, 227], [339, 188, 222], [375, 173, 194], [390, 165, 188]],
    shoe: [[378, 168, 192], [391, 159, 191], [422, 149, 198]],
  },
  {
    ankle: 30,
    angle: -0.25,
    shin: [[322, 332, 364], [342, 337, 364], [375, 346, 367], [390, 349, 371]],
    shoe: [[377, 345, 371], [390, 345, 380], [422, 341, 420]],
  },
];

export class Stride {
  constructor(player, to) {
    this.p = player;
    this.from = player.x;
    this.length = Math.max(1, Math.abs(to - this.from) - 7);
    this.cycle = this.length / Math.ceil(this.length / 154);
  }

  foot(i) {
    const d = clamp(Math.abs(this.p.x - this.from), 0, this.length);
    const cycles = Math.floor(d / this.cycle);
    const u = clamp(2 * (d / this.cycle - cycles) - i);
    const lift = Math.sin(u * Math.PI);
    return {
      x: legs[i].ankle + this.cycle * (cycles + smooth(0, 1, u)) - d,
      y: Math.min(12, this.cycle * 0.09) * lift * lift,
    };
  }

  draw(b, closed = false) {
    const p = this.p;
    const feet = [this.foot(0), this.foot(1)];
    const rise = (feet[0].y + feet[1].y) * 0.28;
    for (const dx of [-20, 21]) piece(b, p, lining, (x, y) => [x + dx, y + rise + 1]);
    for (const [i, leg] of legs.entries()) {
      const { x, y } = feet[i];
      // The knee travels under the skirt. Its distance from the ankle is
      // constant. The ankle can flex without rotating the boot into the floor.
      const r = Math.atan2(x + 7, 63) + leg.angle;
      const c = Math.cos(r), s = Math.sin(r);
      piece(b, p, leg.shin, (u, v) => [
        x + (u - leg.ankle) * c - (v - 15) * s,
        y + 15 + (u - leg.ankle) * s + (v - 15) * c,
      ]);
      piece(b, p, leg.shoe, (u, v) => [x + u - leg.ankle, y + v]);
    }
    const phase = (Math.abs(p.x - this.from) * 2 * Math.PI) / this.cycle;
    const atRest = this.length === 1;
    const a = atRest ? 0.038 * Math.sin(p.rig.t * 2.3) : 0.074 * Math.sin(2 * phase - 0.4),
      c = Math.cos(a),
      s = Math.sin(a);
    forearm(b, p, atRest ? -0.62 : 0.29 * (Math.cos(phase) - 1), rise);
    piece(b, p, hair, (x, y) => [-7 + (x + 7) * c - (y - 148) * s, rise + 148 + (x + 7) * s + (y - 148) * c]);
    for (const fold of folds) piece(b, p, closed && fold === folds[0] ? home : fold, (x, y) => [x, y + rise]);
    if (closed) {
      const angle = 0.23 + 0.012 * Math.sin(p.rig.t * 2);
      const x = p.x + 14, y = p.y + 84 + rise;
      const part = (name, length, height, offset) =>
        cutout(b, 'last', name, x + offset * Math.cos(angle), y + offset * Math.sin(angle), -length, height, { angle });
      part('end.sheath', 110, 13, -54);
      part('end.hilt', 39, 14, 18);
    }
  }
}
