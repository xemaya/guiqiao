// A named guard (G.school) is broken by its owner's rule. Attacks can
// wound and bank a cut without removing a layer. The lesson,
// jade ribs, seven nails and final duel keep their dedicated rules.
import { damp, clamp } from '../util.js';
import { omen } from '../combat/omens.js';
import { Boss } from '../boss.js';
import { EASE } from '../ease.js';
import { Exchange } from './exchange.js';

const HAND = 0.62;
const CHALLENGE = { bank: 0.045, opening: 0.015, slice: 0.25, time: 2.15, recover: 0.12 };

export class Guarded extends Boss {
  constructor(g, o, G) {
    super(g, o);
    this.G = G;
    if (G.school) this.wounds = new Exchange(this);
    this.left = this.kept = G.n; // kept: the same, as the eye sees it
    this.shown = 0;
    this.breachCount = 0;
    this.banked = 0;
    this.firstOpeningHit = false;
    this.hintAfter = 0;
    this.vain = 0; // blows and sheaths spent on it since it was last worn
  }

  // it is gone, and he has not found it again yet
  get open() {
    return this.st === 'stun' && !this.off;
  }

  get relief() {
    // Give her two fresh attempts at the full encounter. Individual
    // hints still use the actual loss count, as do the training lessons.
    return this.g.tries >= EASE.steady ? this.g.tries : 0;
  }

  // she has lost to him before: more gets through
  get through() {
    return Math.min(1, this.G.through + this.relief * EASE.seep);
  }

  get share() {
    return this.open
      ? this.G.worth
      : this.st === 'stun'
        ? 1
        : this.plain
          ? Math.max(this.G.hand || HAND, this.through)
          : this.through;
  }

  // Store what didn't cut through. Only a real follow-up can cash it in.
  // An ordinary parry recoil (off) is still guarded.
  get bankLimit() {
    if (!this.G.school) return 0;
    return this.maxHp * (this.g.challenge ? Math.min(CHALLENGE.bank, this.G.bank) : this.G.bank);
  }

  bladeDamage(d, release = true, edge) {
    if (!this.G.school || this.over) return super.bladeDamage(d);
    if (!this.open) {
      const k = this.relief;
      const wounds = this.currentWounds();
      if (this.canChip) d -= wounds.cut(d, edge);
      this.banked = Math.min(this.bankLimit, this.banked + d * (0.76 + 0.07 * Math.min(k, 4)));
      return;
    }
    // Passing through puts her in position. The blow after it, a counter or a
    // placed sheath gets the stored damage. A grazing dash must not spend it.
    if (!release) return this.hurtBy(d, edge);
    const bonus = this.g.challenge ? CHALLENGE.opening : this.G.opening;
    const due = this.banked + (this.firstOpeningHit ? this.maxHp * bonus : 0);
    this.banked = 0;
    this.firstOpeningHit = false;
    // Boss.hurtBy multiplies a stagger by 1.35. Apply the stored value once
    // through the individual phase ceiling rather than multiplying it too.
    this.hurtBy(d + due / (1.35 * (this.whole ? 1 : this.share)), edge);
  }

  get canChip() {
    return true;
  }

  // A joint or a falling stone can finish an act before an opening.
  // Never subtract last act's wounds from the new act's first chase.
  currentWounds() {
    if (this.wounds.phase !== this.phase) {
      this.wounds = new Exchange(this);
      this.banked = 0;
    }
    return this.wounds;
  }

  advance(amount) {
    return this.currentWounds().advance(amount);
  }

  portion(left) {
    // The mud trap keeps its per-attempt reward for leading the fish in.
    const eased = this.G.rewardOnRetry ? this.g.tries || 0 : this.relief;
    const limit = this.g.challenge
      ? CHALLENGE.slice
      : this.G.punishLimit && eased < 3
        ? this.G.punishLimit + eased * 0.04
        : null;
    return limit ? Math.min(left, this.maxHp * limit) : left;
  }

  breach() {
    if (!this.G.school) return;
    this.breachCount++;
    this.breakFloor = this.currentWounds().breach();
    this.firstOpeningHit = true;
    this.hintAfter = 0;
  }

  hurtBy(d, edge) {
    const before = this.hp;
    let loss = this.whole ? d : d * this.share;
    // Apply one budget per real opening, not per contact, body part, or
    // action. Boss.hurtBy still owns phase thresholds and the 1.35 stagger.
    const limited = this.open && this.G.school && this.breakFloor !== undefined;
    if (this.open && this.wounds && edge) loss = Math.min(loss, this.wounds.followUp(edge) / 1.35);
    if (limited) loss = Math.min(loss, Math.max(0, this.hp - this.breakFloor) / 1.35);
    super.hurtBy(loss);
    if (this.open && this.wounds && edge) this.wounds.record(edge, before);
    if (limited && !this.over && this.hp <= this.breakFloor + 1e-6)
      this.stunT = Math.min(this.stunT, CHALLENGE.recover);
  }

  onHit(a) {
    if (!this.over && !this.open && this.st !== 'stun') this.spent(0.34);
    this.plain = true;
    const r = super.onHit(a);
    this.plain = false;
    return r;
  }

  // what does not get through does not wear him out either (`through`, in combat/blade.js)
  onCut(n, lines, ins, gold, L) {
    const was = this.poise,
      open = this.st === 'stun',
      over = super.onCut(n, lines, ins, gold, L);
    if (this.over) return over;
    if (open) this.poise = was;
    else if (!this.open) this.spent(1);
    return over;
  }

  // worn out is worn out, whichever blow it was: he loses what guards him
  stagger(t) {
    if (t === undefined) return this.expose();
    if (this.g.challenge && this.G.school && this.breakFloor !== undefined) {
      const travel = clamp((Math.abs(this.x - this.g.player.x) - 305) / 570, 0, 0.85);
      t = Math.min(t, CHALLENGE.time + travel + Math.min(3, this.relief) * 0.15);
    }
    super.stagger(t);
  }

  onButterfly(power) {
    this.whole = true;
    const r = super.onButterfly(power);
    this.whole = false;
    return r;
  }

  // a clean parry is worth what it always was
  onParry(p, fine) {
    this.whole = true;
    super.onParry(p, fine);
    this.whole = false;
  }

  // the one thing he is afraid of has been done to him, k times over. -> true: that was the last of it
  wear(k = 1) {
    if (this.over || this.open) return false;
    this.left = Math.max(0, this.left - k);
    this.vain = 0;
    this.shown = 1;
    if (this.left > 0.01) return false;
    this.expose();
    return true;
  }

  expose() {
    this.left = 0;
    this.vain = 0;
    this.shown = 1;
    this.opened = (this.opened || 0) + 1;
    this.breach();
    this.stagger(this.G.open);
    if (this.g.hintNow === this.G.tell) this.g.hintNow = null;
  }

  // which of his ages comes next, 0 for none yet: one at a time, and never so soon that the last one was not seen
  rise(turn, least = 6) {
    if (this.due(turn) <= this.phase || this.over || this.t - (this.since || 0) < least) return 0;
    this.since = this.t;
    return this.phase + 1;
  }

  // he has found it again
  recover() {
    this.left = this.G.n;
  }

  // she keeps at it the way that does not work: after a while the game says what does
  spent(k) {
    this.vain += k;
    this.shown = 1;
    const g = this.g;
    if (
      this.vain < (g.tries ? 2 : 4) ||
      (this.opened > 1 && !this.G.school) ||
      g.hintNow ||
      !this.G.tell ||
      this.hintAfter > 0
    )
      return;
    this.vain = 0;
    this.hintAfter = 12;
    const h = (g.hintNow = this.G.tell);
    g.after(5, () => g.hintNow === h && (g.hintNow = null));
  }

  base(dt) {
    super.base(dt);
    this.hintAfter = Math.max(0, this.hintAfter - dt);
    this.shown = damp(this.shown, 0.5, 1.2, dt);
    this.kept = damp(this.kept, this.left, 7, dt);
  }

  // A bronze setting remains when the corresponding seal gives way.
  pips(b, x = this.x, y = this.y + this.h + 56, s = 1.9) {
    if (this.over || this.st === 'intro' || this.hidden || this.vanish) return;
    // Paper turns every floating medallion into an opaque ink dot.
    // The life strip still shows the actual count throughout the cut.
    const visible = clamp(1 - (this.g.v.ink || 0) * 3);
    if (!visible) return;
    const d = 14 * s,
      a = clamp(this.shown * 1.8) * visible;
    for (let i = 0; i < this.G.n; i++) {
      const k = clamp(this.left - i),
        X = x + (i - (this.G.n - 1) / 2) * 17 * s;
      if (k < 1) omen(b, 'empty', X, y, d, d, a * 0.85);
      if (k > 0.01) omen(b, 'full', X, y, d, d, a * k, 0.06);
    }
  }
}
