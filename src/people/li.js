// 支离疏. His hands and the sword share the same painting. The only
// moving light is on the flat of the blade he turns to inspect.
import { damp } from '../util.js';
import { emptyHanded } from '../drawings/standing.js';
import { Person } from './person.js';

export class Li extends Person {
  constructor(g, o) {
    super(g, 'li', { gap: 0.085, seat: 159, w: 40, sheet: 'carve', ...o });
    this.k = 0;
    this.nod = 0;
  }
  get pose() {
    return this._pose;
  }
  set pose(next) {
    // Talk changes the pose after the people have taken their step. Commit
    // both drawings together here, even when the player skips the last line.
    this._pose = next;
    const { scn, player } = this.g;
    if (next === 'hold') {
      this.f = player.x > this.x ? 1 : -1;
      scn.grip = this;
    } else if (scn?.grip === this) scn.grip = null;
    this.rig?.update(0, this.x, this.y + this.lift, this.f, next);
  }
  act(dt) {
    this.k = damp(this.k, this.pose === 'hold' ? 1 : 0, 6, dt);
    this.nod = damp(this.nod, 0, 3, dt);
    this.lift = Math.sin(this.t * 17) * this.nod * 2.4;
  }
  laugh() {
    this.nod = 1;
  }
  take(b) {
    emptyHanded(b, this.g.player, this.k);
  }
  paint(b) {
    this.rig.clean = true;
    this.rig.m.r = this.pose === 'hold' ? 0.023 * Math.sin(this.t * 1.4) : 0;
    super.paint(b);
  }
  over(b) {
    if (this.pose !== 'hold') return;
    const k = (this.t * 0.62) % 1.6;
    if (k > 1) return;
    const q = this.rig.frame();
    const pos = this.rig.to(q, this.rig.m, q.r[2] * (0.525 + 0.452 * k), q.r[3] * 0.44);
    b.glow(...pos, 22, [0.83, 0.94, 1, 1], 0.76 * this.k * this.alpha * Math.sin(Math.PI * k));
  }
}
