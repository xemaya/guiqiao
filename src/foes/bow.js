// 弓: stands far off, often high up, and lets go of three at once. Come close and he hops away.
import { mark } from '../drawings/strikes.js';
import { clamp, rnd, sign } from '../util.js';
import { M } from '../batch.js';
import { Soldier } from './soldier.js';
import { RED } from './foe.js';

const N = { hp: 30, w: 22, h: 182, dmg: 13, sp: 250, want: 540, far: 1000, arrows: 3, notice: 'walk0' }; // arrows: how many he lets go at once
const BLOW = {
  // d: what one arrow costs; v: how fast it flies; fan: the angle between two
  volley: { wind: 0.95, time: 0.3, rest: 0.85, d: 12, v: 1350, fan: 0.15 },
  rain: { wind: 0.85, time: 0.45, rest: 0.9, red: 1, d: 11 },
  hop: { wind: 0.2, time: 0.55, rest: 0.35, d: 11, v: 1300 },
};

export class Bow extends Soldier {
  static is = { name: '弓手', moves: { volley: ['齐射三支', '弹'], rain: ['箭雨', '地'], hop: ['跳开放一箭', '弹'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
  }

  // At range even the quicker shot takes 0.85 s. Draw behind an ally's
  // last stroke, but keep a point-blank hop on the normal beat.
  drawAhead(d) {
    return d >= 190 ? 0.38 : 0;
  }

  get moves() {
    return ['volley', 'rain'];
  }

  may(d) {
    return d < 190 && this.lastMove !== 'hop' ? ['hop'] : super.may();
  }

  volley() {
    const g = this.g;
    this.do(BLOW.volley, {
      w: [
        [0.3, 'draw', { x: 0 }, { x: -6, k: -0.03 }],
        [1, 'draw', { x: -6, k: -0.03 }, { x: -9, k: -0.05 }],
      ],
      hit: [
        [0.08, 'loose', { x: -16, sx: 0.94 }, { x: -6 }],
        [0.6, 'loose', { x: -6 }, {}],
      ],
      aim: () => {
        const p = g.player;
        this.f = sign(p.x - this.x || 1);
        const h = this.y + 128;
        if (this.t < 0.78) this.aim = Math.atan2(p.cy - h, p.x - this.x);
      },
      go: () => {
        if (!g.lesson && !this.inView()) return;
        const n = this.arrows;
        for (let i = 0; i < n; i++)
          g.shoot(
            this.x + this.f * 60,
            this.y + 128,
            this.aim + (i - (n - 1) / 2) * BLOW.volley.fan,
            BLOW.volley.v,
            BLOW.volley.d,
            this,
          );
        g.sfx('bow');
        this.vx = -this.f * 150;
      },
    });
  }

  rain() {
    const g = this.g;
    this.do(BLOW.rain, {
      w: [
        [0.3, 'up', {}, { x: -4 }],
        [1, 'up', { x: -4 }, { x: -8, sy: 1.03 }],
      ],
      hit: [[0.6, 'up', { y: -6, sy: 0.95 }, {}]],
      go: () => {
        if (!g.lesson && !this.inView()) return;
        g.sfx('bow');
        for (let i = 0; i < 6; i++)
          g.fx.add({
            x: this.x + this.f * 60,
            y: this.y + 190,
            vx: this.f * rnd(120, 340),
            vy: rnd(1900, 2300),
            g: 0,
            drag: 0,
            life: 0.4,
            size: 3,
            c: RED,
            e: 3,
            streak: 1,
            m: M.GLOW,
          });
        const p = g.player,
          x0 = p.x + p.vx * 0.3;
        for (let i = 0; i < 5; i++)
          g.fall(x0 + (i - 2) * 105 + rnd(-20, 20), 0.75 + Math.abs(i - 2) * 0.12, BLOW.rain.d, this);
      },
    });
  }

  hop() {
    const g = this.g;
    this.do(BLOW.hop, {
      w: [[0.24, 'walk0', {}, { sy: 0.86 }]],
      hit: [
        [0.34, 'hop', { sy: 1.1 }, { r: 0.06 }],
        [0.12, 'draw', {}, {}],
        [0.4, 'loose', { x: -12 }, {}],
      ],
      go: () => {
        this.vy = 760;
        this.vx = -this.f * 560;
        this.ground = false;
        g.sfx('jump');
      },
      tick: () => {
        if (this.t > 0.42 && !this.fired) {
          this.fired = 1;
          if (!g.lesson && !this.inView()) return;
          const p = g.player;
          g.shoot(
            this.x + this.f * 60,
            this.y + 110,
            Math.atan2(p.cy - this.y - 110, p.x - this.x),
            BLOW.hop.v,
            BLOW.hop.d,
            this,
          );
          g.sfx('bow');
        }
      },
    });
  }

  overlay(b) {
    super.overlay(b);
    if (this.st === 'wind' && this.lastMove === 'volley' && Number.isFinite(this.aim)) {
      const x = this.x + this.f * 60,
        y = this.y + 128,
        k = clamp(this.t / this.act.wind);
      // Show the actual fan at the bow. The three white tips gather
      // as he draws; there is no solid beam through the player's body.
      const n = this.arrows;
      for (let i = 0; i < n; i++) {
        const a = this.aim + (i - (n - 1) / 2) * BLOW.volley.fan;
        const center = Math.abs(i - (n - 1) / 2) < 0.5;
        const size = (center ? 212 : 142) * (0.52 + 0.48 * k);
        const f = clamp(k * 1.7 - 0.32);
        mark(b, 'dart', x, y, size, center ? 23 : 16, a, f * (center ? 0.82 : 0.64), 0.16, null, 0.02, 0.5);
      }
    }
  }
}
