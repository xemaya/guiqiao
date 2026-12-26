// 舫上弩手: the archer of the painted boat, in gold, up on the rail. His own bolt sent back takes him off it, down into the mud.
import { PI } from '../util.js';
import { Bow } from './bow.js';

export class Nu extends Bow {
  static is = {
    name: '舫上弩手',
    moves: { volley: ['齐射三支', '弹'], rain: ['箭雨', '地'], hop: ['跳开放一箭', '弹'] },
  };

  constructor(g, o) {
    super(g, {
      cast: 'barge',
      as: 'nu',
      fig: { lamp: 0 },
      poses: { sleep: 'wait', walk0: 'wait', walk1: 'wait', wind: 'draw' },
      ...o,
    });
  }

  // up there he does not hop: there is nowhere to
  may(d) {
    const L = super.may(d);
    return this.y > 60 ? ['volley', 'rain'].filter((m) => m !== this.lastMove) : L;
  }

  onHit(a) {
    if (!a.reflected || this.toppled || this.y < 60) return super.onHit(a);
    const g = this.g;
    this.toppled = true;
    this.awake = true;
    this.rig.stop();
    this.rig.flash = 0.08;
    this.to('hurt');
    this.stun = 9;
    this.vy = 540;
    this.ground = false;
    this.act = null;
    g.sfx('hitBig');
    g.fx.spark(this.x, this.cy, a.dir > 0 ? 0.5 : PI - 0.5, 16);
    g.popAt(this.x, this.y + this.h + 40, '栽', { size: 7, color: '#ffe3ae', glow: '0 0 20px #d03a10', life: 700 });
    return true;
  }

  // past the rail and all the way down
  fallTo(dt, grav) {
    if (!this.toppled) return super.fallTo(dt, grav);
    const g = this.g,
      low = Math.min(
        ...g.level.plats.filter((q) => !q.off && !q.thin && this.x > q.x0 && this.x < q.x1).map((q) => q.y),
        0,
      );
    this.vy -= 2600 * dt;
    this.y += this.vy * dt;
    if (this.y > low) return;
    this.y = low;
    g.sfx('beng');
    g.shake(7, 0, -5);
    g.fx.dust(this.x, low, 14, 0, [0.62, 0.46, 0.3, 0.7]);
    this.kill([[this.x, this.cy, 0.5]], this.f, 0.8);
  }
}
