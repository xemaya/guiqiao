// 玉骨剑侍: a swordsman who has had himself cut out of jade, and it has set. A light blade only leaves a crack in it, and a seam slides off.
// What he asks: three light cuts (J) until the cracks run together, or one clean parry; then one heavy blow held to the full (S and J). Under it he is a man like the others.
import { clamp, damp, PI, rnd, sign } from '../util.js';
import { Batch, M } from '../batch.js';
import { hard } from '../heavy.js';
import { stamp, frameOf } from '../figure.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 150,
  w: 28,
  h: 188,
  dmg: 13,
  sp: 250,
  want: 205,
  heavy: true, // as long as the jade is on him
  sure: 1,
  cast: 'valley',
  as: 'jian', // in his shell. The man in it is painted with the same moves: core
  fig: { lamp: 32, hip: 88, scale: 1.12 },
  step: 4.8,
  bob: 3,
};
// n: so many cracks are all of them; away: how he starts back when they are; close: so long after the last one they have run shut again; stun: how long he stands there when it is gone
const SHELL = { n: 3, close: 4, stun: 1.5, away: 2700 };
const BLOW = {
  ci: { wind: 0.6, time: 0.34, rest: 0.75, push: 820 },
  hui: { wind: 0.65, time: 0.86, rest: 0.8, gap: 0.45, push: [560, 700], add: [0, 2] },
  // he lifts it and does not move: this is the time for the cracks
  pi: { wind: 0.95, time: 0.4, rest: 0.95, red: 1, push: 640, add: 5 },
};
const JADE = [0.8, 1, 0.92, 1],
  MILK = [0.94, 1, 0.97, 1],
  VEIN = [1, 0.78, 0.34, 1],
  DARK = [0.05, 0.13, 0.12, 1],
  TINT = [0.84, 0.97, 0.92, 1], // a shade under the bones behind him
  CHEST = 94; // the height of the breastbone, in his own measure

// where it cracks, one bundle after the other, measured from the breastbone, where all of them meet.
// Codex painted cracks too (jian.crack1 to 3), as fine as cracks are; how many there are has to be read from across the arena, so these are drawn
const CRACKS = [
  [
    [
      [0, 0],
      [-12, 10],
      [-10, 24],
      [-26, 34],
      [-34, 48],
    ],
    [
      [-10, 24],
      [0, 36],
      [-2, 52],
    ],
  ],
  [
    [
      [0, 0],
      [12, 8],
      [14, 22],
      [28, 30],
    ],
    [
      [0, 0],
      [16, -8],
      [18, -22],
      [32, -32],
    ],
  ],
  [
    [
      [0, 0],
      [-8, -16],
      [-20, -24],
      [-18, -46],
      [-28, -62],
    ],
    [
      [-8, -16],
      [4, -32],
      [2, -52],
      [12, -68],
    ],
  ],
];

// pieces of the shell, thrown about
const box = new Batch(600);
function shards(g, x, y, dir, n) {
  for (let i = 0; i < n; i++) {
    const name = 'jian.shard' + (i % 6),
      fr = frameOf('valley', name),
      s = fr.s * rnd(1.1, 2.4),
      X = x + rnd(-26, 26),
      Y = y + rnd(-70, 76),
      a = rnd(PI * 2),
      c = Math.cos(a) * s,
      d = Math.sin(a) * s;
    box.reset();
    stamp(box, 'valley', name, (u, v) => [
      X + (u - fr.o[0]) * c + (v - fr.o[1]) * d,
      Y + (u - fr.o[0]) * d - (v - fr.o[1]) * c,
    ]);
    g.fx.shed(box.copy(0, box.n), {
      ox: X,
      oy: Y,
      half: 5,
      wait: 0,
      hold: 0,
      vx: dir * rnd(60, 420) + (X - x) * 9,
      vy: rnd(160, 620),
      vr: rnd(-9, 9),
      life: rnd(1, 1.7),
      fc: [0.75, 1, 0.9, 1],
    });
  }
}

export class Jian extends Soldier {
  static is = {
    name: '玉骨剑侍',
    rank: '精英',
    moves: { ci: ['平刺', '白'], hui: ['回身两剑', '白'], pi: ['定式直劈', '红'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.shell = true;
    this.husk = !!o.husk; // a shell and nobody in it: it stands at the road to be tried
    this.split = 0;
    this.splitT = 0;
    this.seen = 0; // the cracks, as the eye sees them
    this.shake = 0;
    this.rig.tint = TINT;
    if (this.husk) this.rig.frame = () => frameOf('valley', 'jian.husk');
  }

  // asleep the jade is still soft
  get set() {
    return this.awake || this.husk;
  }

  get moves() {
    return ['ci', 'hui', 'pi'];
  }

  may(d) {
    const L = super.may().filter((m) => (m === 'ci' ? d > 120 : d < 330));
    return L.length ? L : ['ci'];
  }

  // a husk sees nobody and wakes for nobody
  see(dt) {
    if (!this.husk) super.see(dt);
  }

  wake(delay) {
    if (!this.husk) super.wake(delay);
  }

  // ---- the jade
  chip(k) {
    if (!this.shell || this.gone) return;
    const g = this.g,
      was = this.split;
    this.split = Math.min(SHELL.n, this.split + k);
    this.splitT = SHELL.close;
    this.shake = 1;
    if (was < SHELL.n && this.split === SHELL.n) {
      g.sfx('qing', 4);
      g.popAt(this.x, this.y + this.h + 56, '裂', { size: 7, color: '#fff1cf', glow: '0 0 18px #a06a10', life: 700 });
    }
  }

  shatter(dir) {
    const g = this.g;
    this.shell = false;
    this.heavy = false;
    this.split = 0;
    this.cracks.length = this.marks.length = 0;
    this.rig.who = 'core.';
    this.rig.tint = [1, 1, 1, 1];
    this.rig.flash = 0.1;
    g.sfx('beng');
    g.sfx('break');
    g.stop(0.12);
    g.shake(12, dir * 8);
    g.popAt(this.x, this.y + this.h + 56, '玉碎', { size: 8, color: '#f2fff9', glow: '0 0 20px #2f8a70', life: 800 });
    g.fx.petals(this.x, this.cy, 14, [JADE, MILK, VEIN], 640, 0.4);
    shards(g, this.x, this.cy, dir, 18);
    if (this.husk) {
      this.gone = true;
      g.beat('husk:broken', this);
      return;
    }
    this.stun = SHELL.stun;
    this.to('hurt');
    this.vx = dir * 260;
  }

  onHit(a) {
    if (!this.shell || !this.set) {
      if (this.shell) this.shatter(a.dir); // asleep he has not set yet
      return super.onHit(a);
    }
    const g = this.g,
      full = this.split >= SHELL.n;
    if (!this.husk) g.alarm(this);
    this.rig.squash(0.7);
    this.rig.flash = 0.03;
    g.fx.spark(
      this.x - a.dir * 12,
      this.cy + rnd(-24, 30),
      a.dir > 0 ? PI - 0.3 : 0.3,
      a.heavy ? 14 : 8,
      JADE,
      620,
      0.8,
    );
    if (hard(a) && full) {
      this.shatter(a.dir);
      this.hp -= a.dmg * 0.5;
      return true;
    }
    g.sfx('qing', Math.min(5, this.split + 1));
    if (hard(a)) this.refuse('还没裂');
    else if (this.husk && full) g.beat('husk:light', this);
    this.chip(a.move === 'butterfly' ? SHELL.n : 1);
    // the third one: he draws back out of the reach of a fourth, and lifts the sword. Whoever goes on as before walks into it
    if (this.split >= SHELL.n && !full && !this.husk && this.st !== 'hit') {
      this.f = -a.dir;
      this.lastMove = 'pi';
      this.pi();
      this.vx = a.dir * SHELL.away;
      this.act.away = 1;
    }
    return true;
  }

  onPass(p, a) {
    if (!this.shell || !this.set) return super.onPass(p, a);
    // the seam finds nothing to lie in
    this.marks.length = 0;
    this.g.fx.spark(this.x, this.cy, a, 6, MILK, 520, 0.5);
    this.g.sfx('qing', 0);
    return true;
  }

  onCut(n, lines, ins, gold) {
    if (!this.shell || !this.set) return super.onCut(n, lines, ins, gold);
    this.marks.length = 0;
    this.refuse('滑');
    this.g.sfx('qing', 1);
    for (const [x, y, a] of lines) this.g.fx.spark(x, y, a, 7, MILK, 760, 0.3);
    return false;
  }

  crush(src, a, dir) {
    if (this.shell) {
      this.shatter(dir);
      return false;
    }
    return super.crush(src, a, dir);
  }

  onParry(p, fine) {
    if (!this.shell) return super.onParry(p, fine);
    this.rig.flash = 0.05;
    this.rig.squash(1.6);
    this.chip(fine ? SHELL.n : 1);
    // the first of two swords turned does not end the second, unless it was turned cleanly
    if (!fine && this.st === 'hit' && this.act.gap && this.n === 0) return;
    this.stun = fine ? 1.25 : 0.5;
    this.to('hurt');
    this.vx = sign(this.x - p.x) * 150;
  }

  update(dt) {
    super.update(dt);
    if (this.gone) return;
    if (this.husk) this.x = this.home; // no arena's edge moves it
    this.shake = damp(this.shake, 0, 7, dt);
    this.seen = damp(this.seen, this.split, 12, dt);
    if (this.shell && this.split && (this.splitT -= dt) <= 0) {
      this.split = 0;
      this.g.sfx('qing', 0);
      this.refuse('合上了');
    }
    this.rig.still = this.husk || (this.st === 'wind' && this.act.red && this.t > 0.3); // his own statue
  }

  // ---- what he does
  look() {
    this.f = sign(this.g.player.x - this.x || 1);
  }

  ci() {
    const g = this.g;
    this.melee(BLOW.ci, {
      w: [
        [0.25, 'wind', { x: 0 }, { x: -12, r: 0.02 }],
        [0.5, 'wind', { x: -12, r: 0.02 }, { x: -24, r: 0.04, k: -0.04 }],
      ],
      hit: [
        [0.1, 'thrust', { sx: 1.2, x: 30 }, { x: 14 }],
        [0.6, 'thrust', { x: 14 }, {}],
      ],
      aim: () => this.t < 0.34 && this.look(),
      go: () => {
        this.vx = this.f * BLOW.ci.push;
        g.sfx('swing', 2);
        this.line = { x: this.x, y: this.y + 104, t: 0 };
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 8, dt);
        if (this.t < 0.13) this.hitbox(120, 96, 135, 26);
      },
    });
  }

  hui() {
    const g = this.g,
      B = BLOW.hui;
    this.melee(B, {
      w: [
        [0.3, 'leap', { sy: 1, x: 0 }, { sy: 0.96, x: -8, r: 0.03 }],
        [0.5, 'leap', { sy: 0.96, x: -8, r: 0.03 }, { x: -18, r: 0.08 }],
      ],
      hit: [
        [0.1, 'thrust', { sx: 1.16, x: 22 }, { x: 10 }],
        [0.12, 'thrust', { x: 10 }, { x: 4 }],
        // Turn the shoulder into the second cut without folding the body through zero width.
        [0.22, 'wind', { x: 4, r: -0.12, k: 0.08 }, { x: -16, r: 0.05 }],
        [0.1, 'slam', { sx: 1.2, x: 30 }, { x: 12 }],
        [0.6, 'slam', { x: 12 }, {}],
      ],
      aim: () => this.look(),
      go: () => {
        this.n = -1;
        this.lit = 0;
      },
      tick: (dt) => {
        const i = this.t < B.gap ? 0 : 1,
          u = this.t - i * B.gap;
        if (i !== this.n) {
          this.n = i;
          this.hits = 0;
          this.look();
          this.vx = this.f * B.push[i];
          g.sfx('swing', 2 + i);
          this.arc(10, 104, 100, 250, i ? { a0: -1.4, a1: 1.6, sq: 0.7 } : { a0: 2.6, a1: -0.8, sq: 0.4 });
        }
        if (!i && !this.lit) g.combat.prepare(this, B.gap - u);
        if (!i && !this.lit && u > B.gap - 0.34) {
          this.lit = 1;
          this.glint(false, B.gap - u);
        }
        this.vx = damp(this.vx, 0, 8, dt);
        if (u < 0.13) this.hitbox(104, 92, 126, 56, this.dmg + B.add[i]);
      },
    });
  }

  // 定式: the blade goes up and he stands like his own statue
  pi() {
    const g = this.g,
      B = BLOW.pi;
    this.do(B, {
      w: [
        [0.3, 'leap', { y: 0 }, { y: 4, r: 0.06, sy: 1.05 }],
        [0.8, 'leap', { y: 4, r: 0.06, sy: 1.05 }, { y: 6, x: -10, r: 0.12, sy: 1.08 }],
      ],
      hit: [
        // This blow is live immediately. Do not hold the raised sword through hit stop.
        [0.17, 'slam', { sy: 0.84, sx: 1.16, x: 26 }, { x: 14 }],
        [0.9, 'slam', { x: 14 }, { x: 8 }],
      ],
      aim: () => this.t < 0.6 && this.look(),
      go: () => {
        this.vx = this.f * B.push;
        g.sfx('swing', 4);
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        if (!this.fired) {
          this.fired = 1;
          this.arc(10, 110, 110, 290, { a0: 2.2, a1: -1.1, life: 0.28 });
          g.shake(8, 0, -8);
          g.sfx('slam');
          g.fx.dust(this.x + this.f * 150, this.y, 9, this.f);
        }
        if (this.t < 0.14) this.hitbox(120, 100, 130, 96, this.dmg + B.add);
      },
    });
  }

  draw(b) {
    const r = this.rig,
      x = r.x;
    r.x = x + this.shake * Math.sin(this.t * 70) * 2.5;
    super.draw(b);
    r.x = x;
  }

  // the cracks: they run together when there are enough of them, and flicker before they shut
  overlay(b) {
    super.overlay(b);
    if (this.gone || !this.shell || this.seen < 0.05) return;
    const r = this.rig,
      f = this.f,
      late = this.split && this.splitT < 1 ? 0.55 + 0.45 * Math.sin(this.t * 22) : 1,
      all = this.split >= SHELL.n,
      dark = [...DARK.slice(0, 3), 0.85 * late],
      gold = [...VEIN.slice(0, 3), late],
      [X, Y] = this.husk ? [r.j.tip[0], r.j.tip[1] - 14] : r.to(r.frame(), r.m, ...this.chest);
    CRACKS.forEach((ways, i) => {
      const u = clamp(this.seen - i);
      if (u < 0.05) return;
      for (const P of ways) {
        const n = Math.max(2, Math.ceil(P.length * u)),
          L = P.slice(0, n).map(([x, y]) => [X + f * x * 0.62, Y + y * 0.9]),
          w = all ? 1.9 + 0.4 * Math.sin(this.t * 16) : 1.1,
          wide = (k) => L.map((_, j) => k * (j === n - 1 ? 0.2 : 1));
        b.tube(L, wide(w + 1.7), dark, M.BODY, 0);
        b.tube(L, wide(w), gold, M.GLOW, all ? 1.2 : 0.35);
      }
    });
    if (all) b.glow(X, Y, 84, VEIN, (0.42 + 0.12 * Math.sin(this.t * 16)) * late);
  }

  // the same place in every painting: part of the way from the feet to the head
  get chest() {
    const { o, h, s } = this.rig.frame(),
      k = CHEST / ((o[1] - h[1]) * s);
    return [o[0] + (h[0] - o[0]) * k, o[1] + (h[1] - o[1]) * k];
  }
}
