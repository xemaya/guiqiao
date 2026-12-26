// 青衣蝉侍: a maid in green whose dress is a cicada's shell. A sheath only ever cuts the dress: she is behind her by then.
// What she asks: break the shell first, with the plain blade (J), by turning all three of her sleeves, or with her own petals sent back. Then go through, then home.
import { clamp, damp, PI, E, rnd, sign } from '../util.js';
import { M } from '../batch.js';
import { ribbon } from '../figure.js';
import { Moth } from '../hazards.js';
import { Cicada } from './cicada.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 105,
  w: 24,
  h: 172,
  dmg: 11,
  sp: 300,
  want: 215,
  sure: 1,
  cast: 'foes',
  as: 'fan',
  fig: { lamp: 30 },
  tint: [0.5, 1.02, 0.86, 1],
  poses: { walk0: 'dance', walk1: 'dance', guard: 'dance', glide: 'dance' },
};
// holds: a cut takes one of it, a hard one two, a sleeve turned and a petal sent home three: all three sleeves are all of it; stun: how long she stands there without it; back: when it has grown again;
// away: after so many cuts in a row she is off, at this speed
const SHELL = { holds: 9, stun: 1.3, back: 6, away: [3, 1150] };
const BLOW = {
  // three sleeves, one after another; each shows its own light
  sleeves: { wind: 0.6, time: 1.3, rest: 0.8, gap: 0.45, push: [430, 430, 620], add: [0, 0, 3] },
  petals: { wind: 0.7, time: 0.3, rest: 0.8, d: 9, v: 520, n: 3 },
  back: { wind: 0.62, time: 0.4, rest: 0.9, push: 560, behind: 1 },
};
const JADE = [0.62, 1, 0.86, 1];

export class Chan extends Cicada {
  static is = {
    name: '青衣蝉侍',
    rank: '精英',
    moves: { sleeves: ['三叠袖', '白'], petals: ['桃花刃', '弹'], back: ['蜕后一袖', '白'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.holds = this.whole = SHELL.holds;
    this.bareT = 0;
    this.struck = 0;
  }

  get moves() {
    return ['sleeves', 'petals'];
  }

  may(d, up) {
    if (up > 130) return ['petals'];
    return d > 330 ? ['petals'] : this.moves.filter((m) => m !== this.lastMove);
  }

  // ---- the shell
  chip(k) {
    if (!this.shell || this.gone) return;
    this.whole -= k;
    this.g.fx.petals(this.x, this.cy, 5, [JADE, [1, 0.86, 0.5, 1]], 300, 0.4);
    if (this.whole <= 0.01) this.shed();
  }

  shed() {
    const g = this.g;
    this.shell = false;
    this.bareT = SHELL.back;
    this.cracks.length = 0;
    g.sfx('break');
    g.stop(0.06);
    g.popAt(this.x, this.y + this.h + 60, '壳裂', { size: 7, color: '#d9ffe9', glow: '0 0 16px #000', life: 700 });
    g.fx.petals(this.x, this.cy, 22, [JADE, [1, 0.86, 0.5, 1]], 560, 0.4);
    this.stun = SHELL.stun;
    this.to('hurt');
    this.vx = -this.f * 620; // she slides out of reach: go after her, through
  }

  dress() {
    this.shell = true;
    this.whole = this.holds;
    this.bareT = 0;
  }

  onHit(a) {
    if (!this.awake || !this.shell) return super.onHit(a);
    const g = this.g;
    this.rig.flash = 0.06;
    this.rig.squash(2.4);
    g.sfx(a.heavy ? 'hitBig' : 'hit');
    g.fx.spark(this.x - a.dir * 8, this.cy + rnd(-20, 26), a.dir > 0 ? 0.3 : PI - 0.3, 8, JADE);
    g.alarm(this);
    this.crack(a.heavy ? 2 : 1);
    if (this.st !== 'wind' && this.st !== 'hit') this.vx = a.push * 0.4;
    this.chip((a.heavy ? 2 : 1) * (this.st === 'hit' && this.act.gap ? 0.4 : 1)); // while the sleeves fly it is they that have to be met
    if (this.shell && this.st !== 'hit' && ++this.struck >= SHELL.away[0]) {
      this.struck = 0;
      this.to('fight');
      this.vx = a.dir * SHELL.away[1];
      this.cool = 0.2;
      g.sfx('silk');
      g.fx.petals(this.x, this.cy, 9, [JADE, [1, 0.86, 0.5, 1]], 340, 0.5);
    }
    return true;
  }

  // one of her own petals has come back
  hurtBy() {
    if (this.gone) return;
    if (this.shell) this.chip(3);
    else {
      this.hp -= 14;
      if (this.hp <= 0) this.kill([[this.x, this.cy, 0.3]], this.f, 0.8);
      else {
        this.stun = Math.max(this.stun, 0.4);
        this.to('hurt');
      }
    }
  }

  onParry(p, fine) {
    const sleeve = this.st === 'hit' && this.act.gap;
    if (!sleeve || !this.shell) {
      if (this.shell)
        this.shed(); // the one from behind: caught in the middle of it
      else super.onParry(p, fine);
      return;
    }
    // a sleeve turned does not end the other two
    this.rig.flash = 0.05;
    this.rig.squash(3);
    this.chip(3);
  }

  // the blow from behind comes, whoever dashes past her meanwhile
  onPass(p, a) {
    const { st, t } = this,
      back = this.awake && st === 'wind' && this.act.behind;
    super.onPass(p, a);
    if (back) Object.assign(this, { st, t });
    return true;
  }

  // with the shell on she is gone before the blade is home, and it costs her nothing but the dress.
  // Inside a closed ring, or with a wall at her back, there is nowhere to go: the shell takes all of it and breaks
  onCut(n, lines, ins, gold) {
    if (this.shell && this.awake) {
      this.marks.length = 0;
      this.cracks.length = 0;
      if (this.ringed || this.holds <= 1 || !this.slip(lines, sign(this.x - this.g.player.x))) this.shed();
      return false;
    }
    if (this.awake) this.hp = Math.min(this.hp, 24); // nothing left to slip out of: one sheath
    return Soldier.prototype.onCut.call(this, n, lines, ins, gold); // not the cicada's: that one never runs out of shells
  }

  kill(...a) {
    Soldier.prototype.kill.apply(this, a);
  }

  slip(lines, dir) {
    const hp = this.hp,
      r = super.slip(lines, dir);
    if (r) {
      this.hp = hp;
      this.holds = Math.max(1, this.holds - 2); // another one, a little thinner
      this.dress();
      this.out = null;
    }
    return r;
  }

  update(dt) {
    super.update(dt);
    if (this.gone || this.shell || !this.awake) return;
    if ((this.bareT -= dt) <= 0) this.dress();
  }

  // ---- what she does
  sleeves() {
    const g = this.g,
      B = BLOW.sleeves,
      out = (i) => [
        [0.1, 'throw', { sx: 1.16, x: 22, r: 0.04 * (1 - i) }, { x: 10 }],
        [0.12, 'throw', { x: 10 }, { x: 4 }],
        [B.gap - 0.22, 'dance', { x: 0, sx: i & 1 ? 1 : -1 }, { x: -12, r: 0.06, sx: i & 1 ? 1 : 1 }],
      ];
    this.melee(B, {
      w: [
        [0.24, 'dance', { x: 0 }, { x: -10, r: 0.06 }],
        [0.5, 'dance', { x: -10, r: 0.06 }, { x: -20, r: 0.12 }],
      ],
      hit: [...out(0), ...out(1), [0.1, 'throw', { sx: 1.22, x: 32 }, { x: 14 }], [0.6, 'throw', { x: 14 }, {}]],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        this.n = -1;
        this.lit = 0;
      },
      tick: (dt) => {
        const i = Math.min(2, Math.floor(this.t / B.gap)),
          u = this.t - i * B.gap;
        if (i !== this.n) {
          this.n = i;
          this.hits = 0;
          this.f = sign(g.player.x - this.x || 1);
          this.vx = this.f * B.push[i];
          this.out = { t: 0, up: i === 1 ? -26 : i === 2 ? 0 : 30 };
          g.sfx('silk');
        }
        // the light of the next one
        if (i < 2 && this.lit === i) g.combat.prepare(this, B.gap - u);
        if (i < 2 && this.lit === i && u > B.gap - 0.34) {
          this.lit = i + 1;
          this.glint(false, B.gap - u);
        }
        this.vx = damp(this.vx, 0, 9, dt);
        if (u < 0.13) this.hitbox(130, 96, 130, 40, this.dmg + B.add[i]);
      },
    });
  }

  petals() {
    const g = this.g,
      B = BLOW.petals;
    this.do(B, {
      w: [
        [0.3, 'dance', { x: 0 }, { sx: -1 }],
        [0.3, 'dance', { sx: -1 }, { sx: 1, y: 6 }],
        [0.3, 'wind', { sx: 1 }, { x: -14, r: 0.08 }],
      ],
      hit: [
        [0.1, 'throw', { sx: 1.16, x: 18 }, { x: 6 }],
        [0.5, 'throw', { x: 6 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        const p = g.player,
          x = this.x + this.f * 60,
          y = this.y + 118,
          a = Math.atan2(p.cy - y, p.x - x);
        g.sfx('silk');
        for (let i = 0; i < B.n; i++)
          g.haz.push(new Moth(x, y, a + (i - 1) * 0.3, B.v, B.d, this, { petal: 1, wait: i * 0.09, turn: 2 }));
      },
    });
  }

  back() {
    const g = this.g,
      B = BLOW.back;
    this.melee(B, {
      w: [
        [0.2, 'dance', { sy: 1 }, { sy: 0.92, x: -6 }],
        [0.6, 'wind', { sy: 0.94 }, { x: -18, k: -0.06, r: 0.1 }],
      ],
      hit: [
        [0.1, 'throw', { sx: 1.2, x: 26 }, { x: 10 }],
        [0.6, 'throw', { x: 10 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        this.vx = this.f * B.push;
        this.out = { t: 0, up: 0 };
        g.sfx('silk');
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        if (this.t < 0.14) this.hitbox(130, 92, 130, 44);
      },
    });
  }

  // the shell: two pairs of clear wings folded down her back like a roof. They crack as it wears
  overlay(b) {
    Soldier.prototype.overlay.call(this, b);
    if (this.gone || !this.shell) return;
    const f = -this.f,
      worn = 1 - this.whole / SHELL.holds,
      [sx, sy] = [this.x + f * 8, this.y + 138 * this.rig.S],
      hum = Math.sin(this.t * 24) * 0.03;
    for (const [L, W, a, k] of [
      [128, 25, 0.62, 0.42],
      [150, 31, 0.36, 0.6],
    ]) {
      const c = Math.cos(-PI / 2 + f * (a + hum)),
        s = Math.sin(-PI / 2 + f * (a + hum)),
        at = (u, v) => [sx + c * L * u - s * W * v * f, sy + s * L * u + c * W * v * f],
        rim = (v) => Array.from({ length: 11 }, (_, i) => at(i / 10, v * Math.sin(PI * (i / 10) ** 0.72) ** 0.8)),
        A = rim(1),
        B = rim(-0.55),
        lit = [0.62 + 0.3 * k, 0.98, 0.86, 1];
      b.shape(
        [...A, ...B.slice(1, -1).reverse()],
        [0.5, 0.9, 0.78, 0.2 + 0.12 * k],
        M.GLOW,
        0.12,
        2,
        ...at(0.55, 0.15),
      );
      for (const P of [A, B])
        b.tube(
          P,
          P.map((_, i) => 1.9 - i * 0.12),
          [...lit.slice(0, 3), 0.85],
          M.GLOW,
          0.35,
        );
      for (const v of [0.62, 0.2, -0.22])
        b.tube(
          [at(0.03, 0), at(0.4, v * 0.8), at(0.86, v * 0.55)],
          [1.5, 1.1, 0.5],
          [...lit.slice(0, 3), 0.6],
          M.GLOW,
          0.2,
        );
      if (worn > 0.3)
        b.tube(
          [at(0.3, 0.7), at(0.42, 0.1), at(0.5, 0.3), at(0.62, -0.4)],
          [1, 2.2, 2, 0.8],
          [1, 1, 0.94, worn],
          M.GLOW,
          0.9,
        );
    }
  }

  // the sleeve in the air: painted silk, the singer's own
  draw(b) {
    super.draw(b);
    const S = this.out;
    if (!S || this.st !== 'hit') return;
    S.t = this.act.gap ? this.t - this.n * this.act.gap : this.t;
    const k = E.out(clamp(S.t / 0.09)) * (1 - E.io(clamp((S.t - 0.15) / 0.17)));
    if (k < 0.05) return;
    const [x, y] = this.rig.j.tip,
      P = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      P.push([
        x - this.f * 26 + this.f * 190 * k * u,
        y + S.up * u + Math.sin(u * 7 - S.t * 30) * 9 * u * (1.2 - k),
        0.62 + 0.4 * u,
      ]);
    }
    ribbon(b, 'boss', 'sleeve', P, { k: 0.3, kx: 0.4, up: this.f, tint: [0.62, 0.98, 0.84, 1], fade: 2 });
  }
}
