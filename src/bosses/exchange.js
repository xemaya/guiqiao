// One ledger per named defence. Changing the number of contacts in one
// swing must never multiply the opening reward (kite ribs and twin swords).
const WOUND = {
  shareOfHit: 0.45,
  perBlade: 0.009,
  allBlades: 0.035,
  shareOfExchange: 0.4,
  followUp: 0.078,
  charged: 0.105,
};

export class Exchange {
  constructor(owner) {
    this.owner = owner;
    this.phase = owner.phase;
    this.advanced = this.cutsPaid = 0;
    this.paid = new WeakMap();
  }

  get boundary() {
    const b = this.owner;
    return (b.turns?.[b.phase - 1] || 0) * b.maxHp;
  }

  get amount() {
    const b = this.owner;
    const end = this.boundary;
    // Account for the same half-point of slack as Boss.hurtBy.
    const left = Math.max(0, b.hp + this.advanced - (end ? end - 0.5 : 0));
    return b.portion(left);
  }

  // The next opening still owns most of the available life. Even at a
  // nearly spent threshold, a guarded swing cannot finish the phase.
  advance(amount) {
    const b = this.owner;
    if (b.over || b.open || b.left <= 0 || !(b.st === 'fight' || (b.st === 'stun' && b.off))) return 0;
    const allowance = this.amount * WOUND.shareOfExchange;
    const pay = Math.min(amount, allowance - this.advanced, b.hp - this.boundary - 1);
    if (pay <= 1e-6) return 0;
    const whole = b.whole,
      hp = b.hp;
    b.whole = true;
    b.hurtBy(pay / (b.st === 'stun' ? 1.35 : 1));
    b.whole = whole;
    this.advanced += hp - b.hp;
    return hp - b.hp;
  }

  breach() {
    const floor = this.owner.hp + this.advanced - this.amount;
    this.advanced = this.cutsPaid = 0;
    return Math.max(0, floor);
  }

  // A dash graze, a free trace alone and a parried projectile have
  // their own effects. Only actual swings and sheaths draw blade damage.
  cut(d, edge) {
    if (!edge || edge.reflected || (edge.S && !edge.S.some((s) => !s.free))) return 0;
    const used = this.paid.get(edge) || 0,
      hp = this.owner.maxHp;
    const part = Math.min(d * WOUND.shareOfHit, hp * WOUND.perBlade - used, hp * WOUND.allBlades - this.cutsPaid);
    const paid = this.advance(part);
    this.cutsPaid += paid;
    this.paid.set(edge, used + paid);
    return paid;
  }

  followUp(edge) {
    const limit = edge.charged ? WOUND.charged : WOUND.followUp;
    return Math.max(0, this.owner.maxHp * limit - (this.paid.get(edge) || 0));
  }

  record(edge, hp) {
    this.paid.set(edge, (this.paid.get(edge) || 0) + hp - this.owner.hp);
  }
}
