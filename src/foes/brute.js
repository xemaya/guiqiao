// 锤: a big man with a hammer. Nothing throws him; what he hits, the ground remembers.
import { damp, PI, E, sign } from '../util.js';
import { Soldier } from './soldier.js';
import { HOT } from './foe.js';

const N = {
  hp: 180,
  w: 46,
  h: 226,
  dmg: 24,
  sp: 165,
  want: 190,
  heavy: true,
  notice: 'walk0',
  step: 3,
  bob: 7,
  fig: { lamp: 40, hip: 100 },
};

const BLOW = {
  slam: { wind: 0.82, time: 0.5, rest: 1.0, red: 1, lead: 0.28, push: 420, add: 4, wave: 15, fire: 13 }, // fire: what the three flames out of the ground cost
  sweep: { wind: 0.7, time: 0.75, rest: 0.85, push: [560, 700] }, // there and back
  antiair: { wind: 0.62, time: 0.5, rest: 0.95, red: 1 },
};

export class Brute extends Soldier {
  static is = {
    name: '大锤',
    rank: '精英',
    moves: { slam: ['砸地', '红'], sweep: ['横扫', '白'], antiair: ['朝天抡', '红'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
  }

  get moves() {
    return ['slam', 'sweep'];
  }

  may(d, up) {
    return up > 150 && d < 260 ? ['antiair'] : super.may();
  }

  slam() {
    const g = this.g,
      contact = 0.05; // show the weight landing before the first hit can freeze it
    this.do(BLOW.slam, {
      w: [
        [0.35, 'over', { y: 0 }, { x: -10, r: 0.05 }],
        [0.6, 'over', { x: -10, r: 0.05 }, { x: -18, r: 0.1, sy: 1.04 }],
      ],
      hit: [
        [contact, 'over', { r: 0 }, { r: -0.35, x: 30 }, E.in],
        [0.16 - contact, 'crush', { sy: 0.78, sx: 1.16, x: 26 }, { x: 14 }],
        [1, 'crush', { x: 14 }, { x: 10 }],
      ],
      go: () => {
        this.vx = this.f * BLOW.slam.push;
        g.sfx('swing', 4);
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        if (this.t > contact && !this.fired) {
          this.fired = 1;
          const x = this.x + this.f * 140;
          this.arc(20, 140, 130, 290);
          g.shake(20, 0, -16);
          g.sfx('slam');
          g.fx.impact(x, this.y, 280, this.f);
          g.fx.dust(x, this.y, 20, 0);
        }
        // Keep the secondary hazards at their old time and position.
        if (this.t > 0.07 && this.fired === 1) {
          this.fired = 2;
          const x = this.x + this.f * 140;
          g.wave(x, this.y, 1, BLOW.slam.wave);
          g.wave(x, this.y, -1, BLOW.slam.wave);
          const arena = g.arena;
          for (let i = 1; i < 4; i++)
            g.after(i * 0.09, () => {
              if (g.arena === arena) g.burstUp(x + this.f * i * 105, this.y, BLOW.slam.fire);
            });
        }
        if (this.t < 0.18 && this.t > contact) this.hitbox(130, 70, 110, 90, this.dmg + BLOW.slam.add);
      },
    });
  }

  sweep() {
    const g = this.g;
    this.melee(BLOW.sweep, {
      w: [
        [0.35, 'side', { x: 0 }, { x: -14, r: 0.04 }],
        [0.6, 'side', { x: -14, r: 0.04 }, { x: -24, r: 0.07 }],
      ],
      hit: [
        [0.1, 'sweep', { sx: 1.2, x: 26 }, { x: 10 }],
        [0.16, 'sweep', { x: 10 }, { x: 6 }],
        [0.1, 'side', { sx: -1, x: 0 }, { sx: -1 }],
        [0.1, 'sweep', { sx: 1.24, x: 34 }, { x: 14 }],
        [0.6, 'sweep', { x: 14 }, { x: 8 }],
      ],
      go: () => {
        this.n = 0;
        this.vx = this.f * BLOW.sweep.push[0];
        g.sfx('swing', 4);
        this.arc(0, 130, 140, 330, { a0: 2.9, a1: -0.8, sq: 0.32, life: 0.28 });
        g.shake(6);
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 7, dt);
        // The return has no separate sound. Show it after the first arc closes.
        if (this.t >= 0.13 && !this.n && !this.fired) {
          this.fired = 1;
          g.combat.signal(this, false, 0.36 - this.t);
        }
        if (this.t > 0.36 && !this.n) {
          this.n = 1;
          this.hits = 0;
          this.f = sign(g.player.x - this.x || 1);
          this.vx = this.f * BLOW.sweep.push[1];
          g.sfx('swing', 4);
          this.arc(0, 130, 140, 340, { a0: 2.9, a1: -0.8, sq: 0.32, life: 0.28 });
          g.shake(6);
        }
        const u = this.t - (this.n ? 0.36 : 0);
        if (u < 0.13) this.hitbox(140, 100, 190, 46);
      },
    });
  }

  antiair() {
    const g = this.g,
      contact = 0.04;
    this.do(BLOW.antiair, {
      w: [[0.7, 'side', { x: 0, sy: 1 }, { sy: 0.84, sx: 1.08 }]],
      hit: [
        [0.1, 'over', { sy: 1.28, sx: 0.86, y: 10 }, {}],
        [0.6, 'over', {}, {}],
      ],
      go: () => {
        g.sfx('swing', 4);
      },
      tick: () => {
        if (this.t > contact && !this.fired) {
          this.fired = 1;
          const y = this.y + 300;
          g.shake(15, 0, 12);
          g.sfx('slam');
          g.fx.ring(this.x, y, 230, HOT, 2, 0.35, 0.4);
          g.fx.spark(this.x, y, PI / 2, 22, [1, 0.6, 0.25, 1], 900, 0.7);
        }
        if (this.t > contact && this.t < 0.2) this.hitbox(0, 320, 150, 90);
      },
    });
  }
}
