// An exploration lantern may pay back one actual crossing. Never a combat resource.
import { grant, inCombat } from '../combat/qi.js';
import { damp, rnd } from '../util.js';
import { cutout } from '../drawings/cutout.js';
import { Foe } from './foe.js';

export class Lamp extends Foe {
  constructor(g, o) {
    super(g, o);
    this.lamp = true;
    this.w = 26;
    this.h = 58;
    this.y0 = this.y;
    this.x0 = this.x;
    this.off = 0;
    this.ph = rnd(6);
    this.k = 1;
  }

  get aim() {
    return this.off <= 0 && !inCombat(this.g, this.g.player);
  }

  onPass(p) {
    if (!this.aim) return;
    this.off = this.stay ? 2.6 : 3;
    if (p.dashing && p.dashCost) {
      grant(p, p.dashCost);
      p.dashCost = 0;
    }
    this.g.sfx('lamp');
    this.g.fx.petals(this.x, this.cy, 10, [1, 0.55, 0.15, 1], 300, 0.8);
    this.g.fx.ring(this.x, this.cy, 70, [1, 0.6, 0.2, 1], 1.8, 0.35);
    this.pop = 1;
  }

  onHit(a) {
    if (this.off > 0) return false;
    this.onPass(this.g.player);
    return true;
  }

  onCut() {
    return false;
  }

  update(dt) {
    this.t += dt;
    this.off -= dt;
    this.x = this.x0 + Math.sin(this.t * 0.5 + this.ph) * 14;
    this.y = this.y0 + Math.sin(this.t * 0.8 + this.ph) * 12;
    this.k = damp(this.k, this.off > 0 ? 0 : 1, this.off > 0 ? 16 : 5, dt);
  }

  draw(b) {
    const k = this.k,
      x = this.x,
      y = this.cy;
    if (k < 0.03) return;
    const lit = this.aim,
      angle = Math.sin(this.t * 1.1 + this.ph) * 0.08;
    // The same silk lantern as the bridge, with the paper intact when
    // combat suspends its crossing. The tiny wick, not the whole shade, glows.
    cutout(b, 'people', lit ? 'lamp.on' : 'lamp.off', x, y - 1.4 * k, 43 * k, 78 * k, {
      angle,
      alpha: lit ? 1 : 0.63,
      tint: lit ? [1.28, 1.16, 0.91, 1] : [0.68, 0.75, 0.79, 1],
    });
    if (lit) {
      b.glow(x, y + 3 * k, 62 * k, [1, 0.49, 0.17, 1], 0.42);
      b.glow(x, y + 3 * k, (17 + 1.5 * Math.sin(this.t * 7 + this.ph)) * k, [1, 0.76, 0.35, 1], 0.71);
    }
  }

  overlay() {}
}
