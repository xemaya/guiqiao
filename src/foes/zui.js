// 醉倒的侍卫: a guard of the painted boat, asleep over his cup. He does not wake, whatever happens to the others.
import { Spear } from './spear.js';

export class Zui extends Spear {
  static is = { name: '醉倒的侍卫', asleep: true, moves: {} };

  constructor(g, o) {
    super(g, {
      cast: 'barge',
      as: 'drunk',
      poses: { sleep: String(Math.round(((o.x || 10040) - 10040) / 96) & 1), hurt: '1' },
      fig: { lamp: 0, scale: 1.02 },
      ...o,
    });
    this.awake = false;
  }

  wake() {}
  see() {}

  update(dt) {
    super.update(dt);
    if (this.gone || this.st !== 'calm') return;
    // over the table, breathing
    this.rig.update(
      0,
      this.x,
      this.y,
      this.f,
      'sleep',
      { r: Math.sin(this.t * 1.4 + this.home) * 0.02, y: 0, x: 3 },
      60,
    );
  }
}
