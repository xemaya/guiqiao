// At the bridge both decisions begin with a bent knee. The hand at the
// tear stays there. The hand on the closed blade brings it up to the hip.
import { M, STRIDE } from '../../batch.js';
import { cutout } from '../../drawings/cutout.js';
import { Zhu } from '../../people/zhu.js';
import { clamp, lerp, smooth } from '../../util.js';
import { MOUTH } from './place.js';
import { Stride } from './stride.js';

// Progress goes from upright to kneeling. Transfer the load to the standing
// boot first. The folded pose takes over while the sleeve is moving fastest.
function weight(amount, atTear) {
  const arc = smooth(0.02, 0.91, amount);
  const planted = arc < 0.54;
  const bend = smooth(0, 0.56, arc);
  const settling = 1 - smooth(0.48, 0.99, arc);
  const recoil = Math.sin(Math.PI * smooth(0.8, 1, amount));
  return {
    planted,
    atTear,
    lean: (atTear ? -0.17 : -0.063) * bend,
    shift: (atTear ? 5 : -28) * bend,
    drop: 28 * bend,
    rise: 17 * settling - 2.1 * recoil,
    reach: bend,
    elbow: -0.62 + 0.64 * bend,
  };
}

export class Transfer {
  constructor(page, kind) {
    this.page = page;
    this.start = page.t;
    this.atTear = kind === 'stay';
    this.gettingUp = kind === 'rise';
    this.inHand=kind==='reach' && !!page.holdingThrough;
    this.duration = this.gettingUp ? 1.15 : this.atTear ? 0.83 : 0.82;
    const p = page.g.player;
    this.stance = new Stride(p, p.x);
    this.update();
  }

  update() {
    const page = this.page;
    const t = clamp((page.t - this.start) / this.duration);
    this.amount = this.inHand ? 1 : this.gettingUp ? 1 - t : t;
    this.load = weight(this.amount, this.atTear);
    // On the bridge she reaches with an empty hand. At the tear she
    // has just drawn the blade to cross it.
    this.load.carry = this.atTear;
    const p = this.stance.p;
    // The wick travels on the collar, never ahead of the falling shoulder.
    if (!this.gettingUp) {
      const u = smooth(0.02, 0.84, this.amount);
      const target = this.atTear ? p.x - 35 : MOUTH - page.mouth.out - 83;
      page.lapel = [lerp(p.x + p.f * 20, target, u), lerp(104, this.atTear ? 78 : 75, u)];
    }
    return t < 1;
  }

  // The wrist has one path, even when the sleeve passes in front.
  // At rest the fist is 26 units behind the brass, then on the way up
  // it meets the rotated forearm of the standing pose.
  fist() {
    const p = this.stance.p;
    const u = smooth(0.54, 0.99, this.amount);
    const w = this.load;
    const angle = w.elbow;
    const dx = 23 + 21 * Math.cos(angle) + 10 * Math.sin(angle);
    const dy = 21 + 21 * Math.sin(angle) - 10 * Math.cos(angle);
    const x = p.x + w.shift + dx * Math.cos(w.lean) - dy * Math.sin(w.lean);
    const y = p.y + 85 - w.drop + dx * Math.sin(w.lean) + dy * Math.cos(w.lean);
    const settled = 1 - smooth(0, 0.27, this.amount);
    const a = 0.23 + 0.012 * Math.sin(p.rig.t * 2);
    return [
      lerp(lerp(x, p.x + 14 + 18 * Math.cos(a), settled), MOUTH - 26, u),
      lerp(lerp(y, p.y + 84 + 18 * Math.sin(a), settled), this.page.at(MOUTH), u),
    ];
  }

  // She turns the closed scabbard through depth. Keep the two brass ends
  // together even as the tip passes towards us and its visible length falls.
  sword() {
    const p = this.stance.p;
    const u = smooth(0, 0.99, 1 - this.amount);
    const turn = Math.PI * smooth(0.02, 0.93, u);
    const tilt = 0.23 + 0.012 * Math.sin(p.rig.t * 2);
    const dx = Math.cos(turn) * Math.cos(tilt * u);
    const dy = 0.16 * Math.sin(turn) + Math.cos(turn) * Math.sin(tilt * u);
    const [x, y] = this.fist();
    const offset = lerp(26, 18, u);
    return {
      x: x + offset * dx,
      y: y + offset * dy,
      wrist: [x, y],
      angle: Math.atan2(dy, dx),
      depth: Math.hypot(dx, dy),
      length: lerp(198, 110, u),
      hilt: lerp(66, 39, u),
      height: lerp(24, 14, u),
      u,
    };
  }

  drawWeapon(b, front) {
    const q = this.sword();
    const dx = Math.cos(q.angle) * q.depth, dy = Math.sin(q.angle) * q.depth;
    const d = front ? lerp(104, 54, q.u) : lerp(-32, -18, q.u);
    const x = q.x + dx * d, y = q.y + dy * d;
    if (front && q.u < 0.92) {
      // Keep the little brass neck that joins the two paintings until
      // the hilt overlaps the sleeve of the scabbard at her belt.
      const at = u => [q.x + dx * u, q.y + dy * u];
      b.tube([at(-2), at(24)], [4.5, 5], [0.32, 0.22, 0.115, 1 - smooth(0.8, 0.92, q.u)], M.BODY, 0.05, 0);
    }
    cutout(b, 'last', front ? 'end.sheath' : 'end.hilt', x, y,
      (front ? q.length : q.hilt) * q.depth, front ? lerp(14, 13, q.u) : q.height, { angle: q.angle });
  }
}

// A lamp settles on the paper. At the change of pose her head and lantern
// have the same height in both original paintings, 48 world units apart.
export class ReturningLight extends Zhu {
  act(dt) {
    super.act(dt);
    if (!this.sits) return;
    this.lower = (this.lower || 0) + dt;
    if (this.rig) this.rig.clean = true;
    const t = this.lower;
    this.pose = t < 0.67 ? 'stand' : 'sit';
    const next = this.pose === 'sit' ? 48 : 0;
    this.lift = next - 48 * smooth(0.14, 0.96, t);
  }

  paint(b) {
    const first = b.n * STRIDE;
    super.paint(b);
    if (!this.sits || this.lower >= 0.96) return;
    // The hem touches before she sits, then pools on the paper. Never
    // squash the lantern or pull her face down to make a shorter figure.
    for (let k = first; k < b.n * STRIDE; k += STRIDE) {
      const height = b.d[k + 1] - this.y;
      if (this.pose === 'sit') {
        b.d[k + 1] -= this.lift * (1 - smooth(10, 36, height));
      } else if (height < 12) {
        b.d[k + 9] *= smooth(-5, 12, height);
        b.d[k + 1] = Math.max(b.d[k + 1], this.y);
      }
    }
  }
}
