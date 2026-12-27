// 斫: a butcher. A seam hanging in the air bothers him more than she does: he walks up to it and chops it through
import { clamp, lerp, damp, PI, E, sign, pick, segBox } from '../util.js';
import { hanging } from '../gap.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 88,
  w: 32,
  h: 188,
  dmg: 17,
  sp: 250,
  want: 180,
  meleeRange: 238,
  cast: 'ding',
  notice: 'over',
  fig: { lamp: 40, hip: 92 },
};

const BLOW = {
  cleave: { wind: 0.66, time: 0.42, rest: 0.75, push: 520 },
  snip: { wind: 0.78, time: 0.42, rest: 0.75 }, // the same chop, at a seam: he goes as far as it hangs
  swipe: { wind: 0.72, time: 0.45, rest: 0.8, red: 1, push: 620 },
};

export class Chop extends Soldier {
  static is = { name: '斫', moves: { cleave: ['劈', '白'], swipe: ['横抹', '红'], snip: ['剪刀痕', '白'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
  }

  get seam() {
    if (this.lastMove !== 'snip')
      return hanging(this.g.player).find((q) => Math.abs((q.a[0] + q.b[0]) / 2 - this.x) < 420);
  }

  ready(d) {
    // The axe is short. The long lunge is only for a hanging seam.
    return super.ready(d) && (d < this.meleeRange || !!this.seam);
  }

  begin(d) {
    const s = this.seam;
    if (s) {
      this.lastMove = 'snip';
      this.snip(s);
      return;
    }
    const m = this.lastMove === 'cleave' ? 'swipe' : pick(['cleave', 'cleave', 'swipe']);
    this.lastMove = m;
    this[m](d);
  }

  sever(x, y, w, h) {
    const g = this.g,
      p = g.player;
    for (const s of hanging(p))
      if (segBox(s.a[0], s.a[1], s.b[0], s.b[1], x - w, y - h, x + w, y + h)) {
        p.seams.splice(p.seams.indexOf(s), 1);
        p.release(s);
        g.sfx('snip');
        const mx = clamp(x, Math.min(s.a[0], s.b[0]), Math.max(s.a[0], s.b[0])),
          my = lerp(s.a[1], s.b[1], 0.5),
          a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
        for (const e of [0, PI]) g.fx.spark(mx, my, a + e, 12, [0.4, 0.95, 1, 1], 900, 0.3);
        g.popAt(mx, my + 60, '剪', { size: 6, color: '#ffd9a8', glow: '0 0 14px #000', life: 500 });
      }
  }

  chop(n, dx) {
    const g = this.g,
      contact = 0.04; // the axe must already be down when hit stop begins
    this.melee(n, {
      w: [
        [0.35, 'over', { y: 0 }, { x: -8, r: 0.05 }],
        [0.8, 'over', { x: -8, r: 0.05 }, { x: -16, r: 0.1, sy: 1.04 }],
      ],
      hit: [
        [contact, 'over', { r: 0 }, { r: -0.3, x: 20 }, E.in],
        [0.14 - contact, 'crush', { sy: 0.8, sx: 1.14, x: 18 }, { x: 8 }],
        [1, 'crush', { x: 8 }, { x: 5 }],
      ],
      go: () => {
        this.vx = this.f * dx;
        g.sfx('swing', 4);
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        // Cutting a hanging seam is a separate event, on its original beat.
        if (this.t > 0.06 && this.fired === 1) {
          this.fired = 2;
          this.sever(this.x + this.f * 86, this.y + 110, 96, 150);
        }
        if (this.t > contact && this.t < 0.16) this.hitbox(92, 84, 78, 70);
        // A successful parry interrupts the chop before the axe reaches the ground.
        if (this.t > contact && !this.fired) {
          this.fired = 1;
          this.arc(16, 110, 90, 210, { a0: 2, a1: -1 });
          g.shake(9, 0, -8);
          g.sfx('slam');
          g.fx.dust(this.x + this.f * 96, this.y, 10, 0);
        }
      },
    });
  }

  cleave() {
    this.chop(BLOW.cleave, BLOW.cleave.push);
  }

  snip(s) {
    if (!s || !s.a) s = hanging(this.g.player)[0]; // told to do nothing else (tools/try) he waits for one
    if (!s) return;
    const x = (s.a[0] + s.b[0]) / 2;
    this.f = sign(x - this.x || 1);
    this.chop(BLOW.snip, clamp(Math.abs(x - this.x) - 90, 0, 330) * 9.4);
  }

  swipe() {
    const g = this.g;
    this.do(BLOW.swipe, {
      w: [
        [0.35, 'side', { x: 0 }, { x: -12, r: 0.04 }],
        [0.6, 'side', { x: -12, r: 0.04 }, { x: -20, r: 0.07 }],
      ],
      hit: [
        [0.1, 'sweep', { sx: 1.18, x: 22 }, { x: 8 }],
        [0.8, 'sweep', { x: 8 }, { x: 4 }],
      ],
      go: () => {
        this.vx = this.f * BLOW.swipe.push;
        g.sfx('swing', 4);
        this.arc(0, 110, 110, 280, { a0: 2.9, a1: -0.8, sq: 0.34, life: 0.28 });
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 7, dt);
        if (this.t < 0.14) this.hitbox(110, 90, 150, 44);
      },
    });
  }
}
