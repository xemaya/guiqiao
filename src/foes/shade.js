// 景: a shadow. It has nothing of its own: whatever she does it does after her, half a breath late. A cut comes back as a cut (white), a dash as a dash (red).
// What it asks: throw one cut for it to answer, and turn the answer; or stand still, and it has to stand still too.
// Only while it strikes, or stands, is there anything there to cut.
import { clamp, damp, sign } from '../util.js';
import { M } from '../batch.js';
import { Soldier } from './soldier.js';

// hush: how long she has to stand still before it settles; held: how long it stays so once she moves again
const N = {
  hp: 11,
  w: 24,
  h: 160,
  dmg: 13,
  sp: 420,
  want: 250,
  hush: 0.6,
  held: 0.5,
  hears: 640,
  cast: 'hero',
  as: '',
  fig: { lamp: 0, hip: 76, first: 'idle' },
  tint: [0.05, 0.05, 0.07, 1],
  poses: { sleep: 'idle', walk0: 'run0', walk1: 'run4', wind: 'wind' },
};
const BLOW = {
  cut: { wind: 0.52, time: 0.3, rest: 0.95, push: 900 }, // wind: how far behind her it is
  road: { wind: 0.52, time: 0.22, rest: 0.95, red: 1, push: 2900 },
};

export class Shade extends Soldier {
  static is = { name: '景', moves: { cut: ['还一刀', '白'], road: ['还一穿', '红'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.quiet = 0;
    this.fixed = 0;
    this.heard = g.player.dashN;
  }

  // is there anything there?
  get solid() {
    return !this.awake || this.fixed > 0 || this.st === 'hit' || this.st === 'rest' || this.st === 'hurt';
  }

  through() {
    const g = this.g;
    g.fx.ink(this.x, this.cy, 5, 160);
    this.refuse('无');
    return false;
  }

  onPass(p, a) {
    return this.solid ? super.onPass(p, a) : this.through();
  }

  onHit(a) {
    return this.solid ? super.onHit(a) : this.through();
  }

  onCut(n, lines, ins, gold) {
    if (this.solid || this.ringed) return super.onCut(n, lines, ins, gold);
    this.marks.length = 0;
    return this.through();
  }

  // what it has seen her do
  listen(dt) {
    const p = this.g.player,
      far = Math.abs(p.x - this.x) > N.hears,
      still = p.ground && p.st === 'idle' && Math.abs(p.vx) < 30;
    this.quiet = still ? this.quiet + dt : 0;
    this.fixed = this.quiet > N.hush ? N.held : Math.max(0, this.fixed - dt);
    const cut = p.st === 'atk' && p.atk !== this.last && p.atk,
      dash = p.dashN !== this.heard;
    if (p.st === 'atk') this.last = p.atk;
    this.heard = p.dashN;
    if (this.st !== 'fight' || this.fixed > 0 || far || p.dead) return;
    if (!(dash || cut) || !this.g.token(this)) return;
    if (dash) this.road();
    else if (cut) this.cut();
  }

  // it never begins anything by itself
  begin() {}

  cut() {
    const g = this.g;
    this.melee(BLOW.cut, {
      w: [
        [0.2, 'wind', {}, { x: -8, k: -0.05 }],
        [0.5, 'wind', { x: -8, k: -0.05 }, { x: -16, k: -0.08 }],
      ],
      hit: [
        [0.09, 'cut1', { sx: 1.16, x: 18 }, { x: 6 }],
        [0.5, 'cut1', { x: 6 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        this.vx = this.f * BLOW.cut.push;
        g.sfx('swing', 1);
        this.arc(14, 80, 80, 168, { a0: 2.3, a1: -1.35, sq: 0.78 });
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 8, dt);
        if (this.t < 0.16) this.hitbox(84, 80, 96, 72);
      },
    });
  }

  road() {
    const g = this.g;
    this.do(BLOW.road, {
      w: [[0.5, 'dash', { sx: 0.8 }, { x: -20, sx: 0.86 }]],
      hit: [[0.4, 'dash', { sx: 1.3, sy: 0.84 }, { sx: 1.1 }]],
      aim: () => {
        if (this.t < 0.3) this.f = sign(g.player.x - this.x || 1);
      },
      go: () => {
        g.sfx('dash', 1);
      },
      tick: () => {
        this.vx = this.t < 0.16 ? this.f * BLOW.road.push : 0;
        if (this.t < 0.18) this.hitbox(0, 82, 60, 50);
      },
    });
  }

  stroll(dt) {
    if (this.fixed > 0) {
      this.vx = 0;
      return ['idle', {}];
    }
    const s = clamp(Math.abs(this.vx) / this.sp, 0, 1.4);
    if (s < 0.15) return ['idle', {}];
    this.walk += dt * 14 * s;
    return ['run' + (Math.floor(this.walk) & 7), {}];
  }

  update(dt) {
    if (this.awake && !this.gone) this.listen(dt);
    super.update(dt);
  }

  draw(b) {
    // its edge says whether it is there: thin and red-rimmed while it is only a shadow, black and whole when it can be cut
    this.own.reset();
    const r = this.rig,
      on = this.solid ? 1 : 0;
    this.vis = damp(this.vis === undefined ? on : this.vis, on, 14, 1 / 60);
    r.draw(this.own, 0.42 + 0.58 * this.vis);
    b.d.set(this.own.d.subarray(0, this.own.n * 12), b.n * 12);
    b.n += this.own.n;
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone || !this.awake) return;
    const h = this.rig.j.head;
    if (!this.faceless) b.glow(h[0], h[1], 26, [1, 0.12, 0.05, 1], 0.5 + 0.5 * this.vis);
    if (this.st === 'wind' && this.act.red) {
      const k = clamp(this.t / this.act.wind),
        x = this.x + this.f * 470;
      b.seam(this.x, this.y + 82, x, this.y + 82, 3 + k * 5, [1, 0.12, 0.05, 0.25 + 0.6 * k], M.SEAM, 0.5, 1, 3);
    }
  }
}
