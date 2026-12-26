// The first old letter does not hang: somebody has laid it down at the head of the bridge. The paper itself is in the picture (place.js); this is the light on it.
import { Slip } from '../../slips.js';
import { CYAN } from '../../player.js';

export class Letter extends Slip {
  constructor(g, i, x, y) {
    super(g, i, x, y);
    this.h = 60;
  }

  onPass(p) {
    super.onPass(p);
    if (this.g.scn.state) this.g.scn.state.letterTaken = true;
  }

  draw(b) {
    if (this.k < 0.02) return;
    b.glow(this.x, this.y + 24, 96, [1, 0.74, 0.36, 1], 0.4 * this.k);
    this.g.fx.butterfly(
      b,
      this.x + 16,
      this.y + 44 + Math.sin(this.t * 1.7) * 3,
      10 * this.k,
      this.t * 3 + this.ph,
      0.2,
      CYAN,
      0.8,
    );
  }
}
