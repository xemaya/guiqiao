// 水袖、纸鸢. Hits between counters draw blood from the same exchange
// as the eventual knockdown. A cast can strike the head and several ribs.
import { Keeper } from './pillar.js';

// Shares of maximum life, except shareOfHit and shareOfExchange.
const WOUND = {
  shareOfHit: 0.45,
  perBlade: 0.009,
  allBlades: 0.035,
  shareOfExchange: 0.4,
  followUp: 0.078,
  charged: 0.105,
};

export class ExchangeKeeper extends Keeper {
  advanced = 0;
  cutsPaid = 0;
  paid = new WeakMap();

  // Reconstruct the life at the start of this guard. A cut cannot reduce
  // the number of knockdowns required for the current phase.
  get exchangeDamage() {
    const boundary = this.turns[this.phase - 1];
    const end = boundary ? this.maxHp * boundary - 0.5 : 0;
    const left = Math.max(0, this.hp + this.advanced - end);
    return this.portion(left);
  }

  // Always leave most of the exchange for the chase. A parry can leave
  // the owner in recoil (stun + off) before a torn sleeve is registered.
  advance(amount) {
    if (this.over || this.open || this.left <= 0 || !(this.st === 'fight' || (this.st === 'stun' && this.off)))
      return 0;
    const allowance = this.exchangeDamage * WOUND.shareOfExchange;
    // A sliver of a point can separate an actual phase change from a
    // missed follow-up. Leave that last cut to a deliberate opening.
    const end = (this.turns[this.phase - 1] || 0) * this.maxHp;
    const pay = Math.min(amount, allowance - this.advanced, this.hp - end - 1);
    if (pay <= 1e-6) return 0;
    const whole = this.whole,
      hp = this.hp;
    this.whole = true;
    this.hurtBy(pay / (this.st === 'stun' ? 1.35 : 1));
    this.whole = whole;
    this.advanced += hp - this.hp;
    return hp - this.hp;
  }

  breach() {
    const floor = this.hp + this.advanced - this.exchangeDamage;
    super.breach();
    this.breakFloor = Math.max(0, floor);
    this.advanced = this.cutsPaid = 0;
  }

  // Only an actual weapon swing or sheath carries an edge. A graze,
  // the free trace on its own, or a failed counter still just stores a cut.
  bladeDamage(d, release = true, edge) {
    if (!this.open && edge && !edge.reflected && (!edge.S || edge.S.some((s) => !s.free))) {
      const used = this.paid.get(edge) || 0;
      const part = Math.min(
        d * WOUND.shareOfHit,
        this.maxHp * WOUND.perBlade - used,
        this.maxHp * WOUND.allBlades - this.cutsPaid,
      );
      const paid = this.advance(part);
      this.cutsPaid += paid;
      this.paid.set(edge, used + paid);
      d -= paid;
    }
    super.bladeDamage(d, release, edge);
  }

  hurtBy(d, edge) {
    // Count the head, weapon, charge bonus and folded ribs against one
    // action, even when its hit box crosses several simulation steps.
    if (!this.open || !edge) return super.hurtBy(d);
    const hp = this.hp,
      used = this.paid.get(edge) || 0;
    const limit = edge.charged ? WOUND.charged : WOUND.followUp;
    const available = Math.max(0, this.maxHp * limit - used);
    super.hurtBy(Math.min(d, available / (1.35 * (this.whole ? 1 : this.share))));
    this.paid.set(edge, used + hp - this.hp);
  }
}
