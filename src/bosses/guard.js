// 守: what keeps her out. Every boss has something of his own that takes the edge off her blade, and one thing of his own that takes it away.
// It hangs on him where it can be seen; how it goes is in his file. Here is only what all four share: what gets through it, and what follows when it is gone.
//   G = N.guard   n: how many times it has to be taken; through: the share of a blow that still gets in;
//                 (HAND: a plain cut is the least of her blows and gets more of itself in, so that who can only cut is slow but not lost)
//                 hand: the same for a plain cut of this one, if HAND will not do
//                 open: how long he stands without it; worth: what a blow is worth then (the 1.35 of every stagger comes on top)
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
    if (this.vain < 4 || this.opened > 1 || g.hintNow || !this.G.tell) return;
    this.vain = 0;
    const h = (g.hintNow = this.G.tell);
    g.after(5, () => g.hintNow === h && (g.hintNow = null));
  }

  base(dt) {
    super.base(dt);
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
