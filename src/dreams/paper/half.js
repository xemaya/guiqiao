// 最后的半寸. He kneels with his hand on the blade; half an inch of it is still out. Behind him the line is being pulled apart.
// There is no word, no hint and no clock here. L beside his hand sends the blade home. K in front of the break, towards it, puts her own seam across.
// Anywhere else L is not heard, and K only carries her along: nobody shall choose by accident.
import { Rule } from '../../rules/rule.js';
import { BESIDE, BREAK, MOUTH } from './place.js';
import { Stride } from './stride.js';
import { smooth } from '../../util.js';

export const HERE = MOUTH - 62, // where she stands for the one
  THERE = BREAK - 112; // and for the other
const BY = 84, // so near to his hand
  BEFORE = [24, 210]; // so far from the break, on either side of it

export class Half extends Rule {
  constructor(g, level) {
    super(g, level);
    this.halfway = true;
    this.on = false;
  }

  begin(him) {
    this.him = him;
    this.on = true;
    this.g.scn.choice = this;
    this.rest = new Stride(this.g.player, this.g.player.x);
    this.walk = null;
    this.elapsed = 0;
    // The last dialogue accepts the same keys as the ending. Protect
    // the hand-off, but allow walking away on the very first frame.
    this.readyAt = 0.75;
    // Reopening from the menu calls begin before Player.reset. Resolve
    // the actual position on the first step of the restored chapter.
    this.atHandle = true;
    this.lapel = [MOUTH - 100, 75];
    this.free = false; // all the keys of the fight have to be let go of once
  }

  step(dt) {
    if (!this.on) return;
    this.updateStance(dt);
    const { g } = this,
      p = g.player,
      I = g.input;
    if (
      !this.free &&
      this.elapsed >= this.readyAt &&
      !Object.values(I.h || {}).some(Boolean) &&
      !Object.values(I.pad || {}).some(Boolean)
    ) {
      this.free = true;
      this.readyAt = this.elapsed;
    }
    // nothing of the fight is left on her: no seam, no wound, no breath to count
    if (p.seams.length) p.seams.length = 0;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    g.hintNow = null;
  }

  // While she considers the choice she is still holding the SAME hilt
  // as in the preceding close-up. She can leave immediately. Turning or
  // walking never takes control away and cannot select an ending.
  updateStance(dt) {
    this.elapsed += dt;
    const p = this.g.player,
      page = this.g.scn.page;
    const resting = p.ground && p.st === 'idle';
    if (!resting || Math.abs(p.vx) > 14 || Math.abs(p.x - BESIDE) > 32) this.atHandle = false;
    this.lapel = null;
    if (!resting) return;
    if (this.atHandle) {
      this.lapel = [MOUTH - page.mouth.out - 83, 75];
      return;
    }
    const moving = Math.abs(p.vx) > 14;
    if (moving && this.walk?.f !== p.f) this.walk = { f: p.f, steps: new Stride(p, p.x + p.f * 1660) };
    if (!moving) this.walk = null;
    const reach = smooth(0, 20, (MOUTH - page.mouth.out - p.x) * p.f) * smooth(136, 61, Math.abs(MOUTH - p.x));
    const drop = Math.sin(this.elapsed * 2.6) * 1.1;
    this.load = {
      shift: 0,
      drop,
      lean: moving ? -0.084 : -0.02 * reach,
      reach: 0,
      carry: false,
      elbow: -0.39 - reach * 0.18 + drop * 0.017,
    };
    this.lapel = [p.x + p.f * 19, p.y + 104 - drop];
  }

  actor(b) {
    const p = this.g.player;
    if (!p.ground || p.st !== 'idle') return p.draw(b);
    if (this.atHandle) return this.g.scn.page.posture(b, null);
    (this.walk?.steps || this.rest).draw(b, true, this.load);
  }

  // what a key would mean where she stands: 'k', 'l' or null
  means(k) {
    const p = this.g.player,
      d = BREAK - p.x;
    if (!p.ground) return null;
    if (k === 'sheath') return Math.abs(p.x - HERE) < BY ? 'l' : null;
    if (k !== 'dash' || Math.abs(d) > BEFORE[1]) return null;
    return Math.abs(d) < BEFORE[0] || Math.sign(d) === p.f ? 'k' : null;
  }

  // -> true: she does not get it
  key(k) {
    if (!this.on) return false;
    if (k === 'heavy' || k === 'guard') return true;
    if (!this.free) {
      // Repeated taps across the last cut shouldn't choose on release.
      if (k === 'dash' || k === 'sheath') this.readyAt = Math.min(0.95, Math.max(this.readyAt, this.elapsed + 0.14));
      return ['atk', 'dash', 'sheath', 'ult', 'drink'].includes(k);
    }
    const p = this.g.player,
      w = this.means(k);
    if (w) {
      // L can immediately finish the gesture. Don't stand up just to
      // kneel again if she has never let go.
      this.g.scn.page.holdingThrough = w === 'l' && this.atHandle;
      this.on = false;
      this.g.beat('end:' + w, this.him);
      return true;
    }
    if (k === 'atk' && this.him && Math.abs(p.x - this.him.x) < 170) this.g.after(0.08, () => this.him.ink());
    return k === 'sheath' || k === 'ult' || k === 'drink';
  }
}
