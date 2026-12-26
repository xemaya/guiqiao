// 枪: a reed-thin man with a spear. The first one she meets, and the one she meets most.
import { clamp, damp, sign, chance, E } from '../util.js';
import { M } from '../batch.js';
import { Soldier } from './soldier.js';
import { PALE } from './foe.js';

const N = { hp: 42, w: 24, h: 168, dmg: 13, sp: 280, want: 230 };
const BLOW = {
  thrust: { wind: 0.52, time: 0.3, rest: 0.5, push: 1250 },
  triple: { wind: 0.6, time: 0.8, rest: 0.75, push: [760, 760, 1300], add: [-5, -5, 0] },
  charge: { wind: 0.72, time: 0.85, rest: 0.7, lead: 0.24, push: 980 },
  leap: { wind: 0.6, time: 0.5, rest: 0.75, red: 1, lead: -1, add: 5, wave: 10 }, // his flash comes in the air
};

export class Spear extends Soldier {
  static is = {
    name: '枪兵',
    moves: { thrust: ['直刺', '白'], triple: ['连刺三下', '白'], charge: ['挺枪冲', '白'], leap: ['跳起来扎', '红'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
  }

  get moves() {
    return ['thrust', 'triple', 'leap', 'charge'];
  }

  may(d, up) {
    // A second rank spearman can run through to the other side.
    if (!this.g.lesson && this.slot > 0 && d > 260 && this.lastMove !== 'charge') return ['charge'];
    const L = super
      .may()
      .filter((m) => (m === 'charge' ? d > 260 : m === 'leap' ? d > 150 || up > 120 : up < 120 && d < 330));
    return L.length ? L : ['leap'];
  }

  thrust() {
    const g = this.g;
    this.melee(BLOW.thrust, {
      w: [
        [0.3, 'wind', { x: 0 }, { x: -22, k: -0.08 }],
        [0.6, 'wind', { x: -22, k: -0.08 }, { x: -30, k: -0.1 }],
      ],
      hit: [
        [0.1, 'thrust', { sx: 1.35, sy: 0.88, x: 34 }, { x: 14, sx: 1.05 }],
        [0.6, 'thrust', { x: 14 }, {}],
      ],
      go: () => {
        this.vx = this.f * BLOW.thrust.push;
        g.sfx('swing', 3);
        g.fx.dust(this.x, this.y, 5, -this.f);
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        if (this.t < 0.16) this.hitbox(118, 92, 112, 24);
      },
    });
  }

  triple() {
    const g = this.g,
      one = (i) => [
        [0.12, 'thrust', { sx: 1.3, sy: 0.9, x: 30, y: 6 * (i - 1) }, { x: 12 }],
        [0.12, 'wind', { x: 4 }, { x: -16 }],
      ];
    this.melee(BLOW.triple, {
      w: [[0.6, 'wind', { x: 0 }, { x: -24, k: -0.1, r: 0.05 }]],
      hit: [
        ...one(0),
        ...one(1),
        [0.16, 'thrust', { sx: 1.4, sy: 0.86, x: 44 }, { x: 18 }],
        [0.5, 'thrust', { x: 18 }, {}],
      ],
      go: () => {
        this.n = -1;
      },
      tick: (dt) => {
        const i = Math.min(2, Math.floor(this.t / 0.24)),
          u = this.t - i * 0.24;
        if (i !== this.n) {
          this.n = i;
          this.hits = 0;
          this.f = sign(g.player.x - this.x || 1);
          this.vx = this.f * BLOW.triple.push[i];
          g.sfx('swing', 3);
          g.fx.dust(this.x, this.y, 3, -this.f);
          if (i) {
            const t = this.rig.j.tip;
            g.fx.glint(t[0], t[1], PALE, 0.7);
          }
        }
        this.vx = damp(this.vx, 0, 10, dt);
        // The little secondary glints occur on contact. Use only the gap
        // after the last active box, without playing an extra sound.
        if (i < 2 && u >= 0.12 && this.fired === i) {
          this.fired++;
          g.combat.signal(this, false, 0.24 - u);
        }
        if (u < 0.12) this.hitbox(118, 92, 110, 24, this.dmg + BLOW.triple.add[i]);
      },
    });
  }

  charge() {
    const g = this.g;
    this.melee(BLOW.charge, {
      w: [[0.8, 'wind', { x: 0 }, { x: -34, k: -0.12, sy: 0.95 }]],
      hit: [
        [0.08, 'thrust', { sx: 1.3, sy: 0.9 }, {}],
        [0.9, 'thrust', { r: -0.02, sx: 1.06 }, { r: 0.02, sx: 1.06 }, E.lin],
      ],
      go: () => {
        g.sfx('dash', 1);
      },
      tick: (dt) => {
        this.vx = this.t < 0.7 ? this.f * BLOW.charge.push : damp(this.vx, 0, 7, dt);
        if (chance(dt * 40)) g.fx.dust(this.x - this.f * 30, this.y, 1, -this.f);
        if (this.t < 0.74) this.hitbox(110, 92, 90, 30);
      },
    });
  }

  leap() {
    const g = this.g;
    let lit = 0;
    this.do(BLOW.leap, {
      w: [[0.6, 'wind', { x: 0, sy: 1 }, { sy: 0.8, sx: 1.08, x: -10 }]],
      hit: [
        [0.12, 'leap', { sy: 1.22, sx: 0.9 }, {}],
        [2, 'leap', { r: 0 }, { r: -0.1 }],
      ],
      go: () => {
        const p = g.player;
        this.vy = 960;
        this.ground = false;
        this.vx = clamp((p.x - this.f * 60 - this.x) / 0.62, -820, 820);
        this.mark = clamp(this.x + this.vx * 0.64, g.bounds()[0], g.bounds()[1]);
        g.sfx('jump');
      },
      tick: () => {
        if (!lit && !this.ground && this.t > 0.2) {
          lit = 1;
          this.glint(true);
        }
        if (!this.ground && this.vy < -200) {
          this.vy = Math.max(this.vy - 90, -2200);
        }
      },
      land: () => {
        if (this.fired) return;
        this.fired = 1;
        this.mark = null;
        this.vx = 0;
        this.t = 0;
        this.rig.play('s', [
          [0.08, 'slam', { sy: 0.7, sx: 1.2 }, {}],
          [0.7, 'slam', {}, {}],
        ]);
        this.arc(10, 100, 90, 205);
        g.sfx('slam');
        g.shake(9, 0, -8);
        g.fx.dust(this.x + this.f * 90, this.y, 12, 0);
        this.hitbox(70, 60, 100, 70, this.dmg + BLOW.leap.add);
        g.wave(this.x + 60, this.y, 1, BLOW.leap.wave, 0.26);
        g.wave(this.x - 60, this.y, -1, BLOW.leap.wave, 0.26);
      },
    });
  }

  overlay(b) {
    super.overlay(b);
    if (this.mark && this.st === 'hit')
      b.quad(
        this.mark,
        this.y - 0 > 9999 ? 0 : (this.g.level.floorAt(this.mark, this.y + 10) || 0) + 4,
        210,
        26,
        0,
        [1, 0.16, 0.06, 1],
        M.RING,
        1.5,
        0.4,
      );
  }
}
