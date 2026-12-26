// A named guard (G.school) is broken by its owner's rule. Striking the
// guard prepares part of the payoff without removing a layer. The lesson,
// jade ribs, seven nails and final duel keep their dedicated rules.
import { damp, clamp, PI } from '../util.js';
import { M } from '../batch.js';
import { Boss } from '../boss.js';
import { EASE } from '../ease.js';

const GOLD = [1, 0.76, 0.34, 1],
  HAND = 0.62;

export class Guarded extends Boss {
  constructor(g, o, G) {
    super(g, o);
    this.G = G;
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

  // she has lost to him before: more gets through
  get through() {
    return Math.min(1, this.G.through + (this.g.tries || 0) * EASE.seep);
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

  // A cut is retained on the guard. Only the first blow through a real
  // opening can cash it in. An ordinary parry recoil (off) is still guarded.
  get bankLimit() {
    return this.G.school ? this.maxHp * this.G.bank : 0;
  }

  bladeDamage(d) {
    if (!this.G.school || this.over) return super.bladeDamage(d);
    if (!this.open) {
      const k = this.g.tries || 0;
      this.banked = Math.min(this.bankLimit, this.banked + d * (0.76 + 0.07 * Math.min(k, 4)));
      return;
    }
    const due = this.banked + (this.firstOpeningHit ? this.maxHp * this.G.opening : 0);
    this.banked = 0;
    this.firstOpeningHit = false;
    // Boss.hurtBy multiplies a stagger by 1.35. Apply the stored value once
    // through the individual phase ceiling rather than multiplying it too.
    this.hurtBy(d + due / (1.35 * (this.whole ? 1 : this.share)));
  }

  breach() {
    if (!this.G.school) return;
    this.breachCount++;
    this.firstOpeningHit = true;
    this.hintAfter = 0;
  }

  hurtBy(d) {
    super.hurtBy(this.whole ? d : d * this.share);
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
    if (t === undefined) this.expose();
    else super.stagger(t);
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

  // how much of it is left, over his head: the same little squares the stone guard wears, large enough to be seen in the middle of a fight
  pips(b, x = this.x, y = this.y + this.h + 56, s = 1.9) {
    if (this.over || this.st === 'intro' || this.hidden || this.vanish) return;
    for (let i = 0; i < this.G.n; i++) {
      const k = clamp(this.left - i),
        X = x + (i - (this.G.n - 1) / 2) * 28 * s,
        a = Math.min(1, this.shown * 2);
      b.quad(X, y, 19 * s, 19 * s, PI / 4, [0.04, 0.03, 0.03, 0.8 * a], M.GLOW, 0);
      if (k > 0.01)
        b.quad(X, y, 12 * s, 12 * s, PI / 4, [GOLD[0], GOLD[1], GOLD[2], (k > 0.99 ? 1 : 0.5) * a], M.GLOW, 1.2);
    }
  }
}
