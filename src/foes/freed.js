// Those who hung on strings and do not any more. They are not killed: they come down, sit there for a moment, and try the ground with one foot.
// A foe leaves himself here (leave), and from then on nobody can fight him.
import { clamp, damp, rnd } from '../util.js';
import { feathered } from '../drawings/wings.js';
import { Figure } from '../figure.js';
import { Rule } from '../rules/rule.js';

const SITS = 1.5, // so long before the first try
  FAR = 1700; // behind her: nobody will see them again

export class Freed extends Rule {
  constructor(g, level) {
    super(g, level);
    this.list = [];
  }

  // who: a foe with a rig; prop(b, q): what he has left beside him
  leave(who, prop) {
    const { x, y, f, vx } = who,
      rig = new Figure(who.cast, who.as || who.kind, { lamp: 0, hip: 78, first: 'hurt', scale: who.rig.S });
    rig.tint = who.rig.tint;
    this.list.push({
      dancer: who.kind === 'xian',
      x,
      y,
      f,
      vx: clamp(vx * 0.3, -160, 160),
      vy: Math.min(0, who.vy || 0),
      rig,
      t: 0,
      prop,
      n: 0,
    });
  }

  // somebody out of the sky: the wind has him before the ground does
  drop({ x, y, f, as }) {
    const rig = feathered(as, 0.9);
    rig.tint = [0.94, 0.98, 1.1, 1];
    this.list.push({ x, y, f, vx: 0, vy: -500, rig, t: rnd(0.6), n: 0, soft: 1 });
  }

  step(dt) {
    const g = this.g;
    for (const q of this.list) {
      const fl = g.level.floorAt(q.x, q.y + 12);
      q.vy -= 1700 * dt;
      if (q.soft && q.y < 420) q.vy = damp(q.vy, -90 - q.y * 0.3, 7, dt);
      q.y += q.vy * dt;
      q.x += q.vx * dt;
      q.vx = damp(q.vx, 0, 4, dt);
      if (fl !== null && q.y <= fl) {
        if (!q.down) {
          q.down = 1;
          q.t = 0;
          g.fx.dust(q.x, fl, 7, 0);
          q.rig.squash(-3);
        }
        q.y = fl;
        q.vy = 0;
      }
      q.t += dt;
      let fr = 'hurt',
        m = q.soft && !q.down ? { r: Math.sin(q.t * 2) * 0.2 } : { r: 0.12, sy: 0.84 };
      if (q.down && q.dancer) fr = 'rest';
      if (q.down && q.soft) fr = 'sit';
      if (q.down && q.t > SITS) {
        // one foot, and then the other: it does not give way
        const u = (q.t - SITS) % 1.5,
          s = u < 0.3 ? Math.sin((u / 0.3) * Math.PI) : 0;
        fr = q.soft || q.dancer ? 'sit' : 'hurt';
        m = { y: s * 2, r: 0.025 * s };
        if (u >= 0.3 && q.n < Math.floor((q.t - SITS) / 1.5) + 1) {
          q.n++;
          if (q.n < 4 && Math.abs(q.x - g.player.x) < 600) {
            g.sfx('step');
            g.fx.dust(q.x, q.y, 2, 0);
          }
        }
        if (q.n > 3) m = { r: Math.sin(q.t * 1.2) * 0.02 };
      }
      q.rig.update(dt, q.x, q.y, q.f, fr, m, 14);
    }
    this.list = this.list.filter((q) => q.x > g.player.x - FAR && q.y > g.level.deep);
  }

  draw(b, x, hw) {
    for (const q of this.list) {
      if (Math.abs(q.x - x) > hw + 160) continue;
      if (q.prop) q.prop(b, q);
      q.rig.draw(b);
    }
  }
}

// counted like everybody she has cut down
export function loose(e, prop, say = '断线') {
  if (e.gone) return;
  const g = e.g;
  e.gone = true;
  g.rule(Freed).leave(e, prop);
  g.stat.kills++;
  g.combo++;
  g.comboT = 2.6;
  g.sfx('snip');
  g.fx.petals(
    e.x,
    e.cy,
    12,
    [
      [1, 1, 1, 1],
      [0.86, 0.92, 1, 1],
    ],
    420,
    0.4,
  );
  g.popAt(e.x + rnd(-8, 8), e.y + e.h + 60, say, { size: 7, color: '#f4f8ff', glow: '0 0 18px #305080', life: 700 });
}
