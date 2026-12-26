// 醉倒的侍卫: a guard of the painted boat, asleep over his cup. He does not wake, whatever happens to the others.
import { Spear } from './spear.js';

export class Zui extends Spear {
  static is = { name: '醉倒的侍卫', asleep: true, moves: {} };

  constructor(g, o) {
    super(g, { as: 'spear', tint: [1.16, 0.92, 0.56, 1], ...o });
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
      { r: -0.3 + Math.sin(this.t * 1.4 + this.home) * 0.02, y: -16, x: 14 },
      60,
    );
  }
}
