// 相府玉卫: the chancellor's own guard. They know who it is that sits below, and each of them has sealed his mouth with a leaf of jade, himself.
// What he asks: do not slip through what can be turned. He turns with her and goes on. Every white blade of a set turned (J), and he lowers his sword and bows, and stands open; one clean parry, and he does so at once.
// The first time they meet he salutes before he draws. If there are two, one fights and the other holds his sword in his arms and waits.
import { clamp, damp, sign } from '../util.js';
import { M } from '../batch.js';
import { PALE } from './foe.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 220,
  w: 28,
  h: 190,
  dmg: 13,
  sp: 270,
  want: 200,
  heavy: true,
  sure: 1,
  cast: 'valley',
  as: 'core',
  notice: 'stand',
  fig: { lamp: 0, hip: 88, scale: 1.12, first: 'stand' },
  poses: { sleep: 'stand' },
  tint: [0.34, 0.36, 0.44, 1],
  step: 4.8,
  bob: 3,
  keen: 0.5, // what gets through his guard, while he has one
  bows: 2,
};
const BLOW = {
  san: { wind: 0.6, time: 1.24, rest: 0.8, gap: 0.45, push: [520, 560, 760], add: [0, 0, 2] },
  jin: { wind: 0.65, time: 0.3, rest: 0.28, push: 1150 },
  hou: { wind: 0.85, time: 0.36, rest: 0.95, red: 1, push: 1250, add: 5 },
  li: { wind: 1.15, time: 0.05, rest: 0.1, lead: -9 }, // the salute
};
const JADE = [0.86, 1, 0.94, 1],
  BRONZE = [0.62, 0.48, 0.28, 1],
  STEEL = [0.8, 0.88, 1, 1];

export class Wei extends Soldier {
  static is = {
    name: '相府玉卫',
    rank: '精英',
    moves: { san: ['正剑三段', '白'], jin: ['进步直刺', '白'], hou: ['封喉', '红'], li: ['竖剑一礼', '无'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.owed = this.turned = 0; // white blades of this set; and how many of them she has turned
    this.then = null; // what the set goes on with
    this.bow = 0;
  }

  get moves() {
    return ['san', 'jin'];
  }

  // ---- one at a time
  get mates() {
    return this.g.foes.filter((e) => e.kind === 'wei' && !e.gone && e.awake);
  }

  get waits() {
    const L = this.mates,
      g = this.g;
    if (L.length < 2) return false;
    if (!g.weiTurn || g.weiTurn.gone || !L.includes(g.weiTurn))
      g.weiTurn = L.sort((a, b) => Math.abs(a.x - g.player.x) - Math.abs(b.x - g.player.x))[0];
    return g.weiTurn !== this;
  }

  pass() {
    const other = this.mates.find((e) => e !== this);
    if (other) this.g.weiTurn = other;
  }

  // ---- a set: two or three things, one out of the other. The red one can only be the last
  begin(d) {
    if (!this.met) {
      this.met = 1;
      return this.li();
    }
    this.owed = this.turned = 0;
    this.clean = true;
    if (d > 250) {
      this.then = this.lastSet === 'san' ? 'hou' : 'san';
      this.jin();
    } else {
      this.then = this.lastSet === 'hou' ? null : 'hou';
      this.san();
    }
    this.lastSet = this.then || 'none';
  }

  // the end of one blow: the next follows without a pause, or the set is over
  next() {
    const m = this.then;
    this.then = null;
    if (m && !this.g.player.dead) {
      this[m]();
      return true;
    }
    if (this.owed && this.turned >= this.owed) {
      this.yields('礼');
      return true;
    }
    this.pass();
    return false;
  }

  // he lowers his sword and bows. Until he has straightened up again he is open
  yields(say) {
    const g = this.g;
    this.then = null;
    this.owed = this.turned = 0;
    this.rig.stop();
    this.stun = N.bows;
    this.bow = 1;
    this.to('hurt');
    this.vx = 0;
    g.sfx('qing', 4);
    g.fx.ring(this.x, this.cy, 130, JADE, 1.4, 0.4);
    g.popAt(this.x, this.y + this.h + 56, say, { size: 8, color: '#eafff6', glow: '0 0 18px #1c6a54', life: 800 });
  }

  onParry(p, fine) {
    this.rig.flash = 0.05;
    this.rig.squash(1.6);
    this.turned++;
    this.hp -= 6;
    if (this.hp <= 0) return this.kill([[this.x, this.cy, 0.4]], sign(this.x - p.x), 0.8);
    if (fine) return this.yields('礼');
    this.vx = sign(this.x - p.x) * 130;
  }

  // while he has his guard a blow does not stop him, and does less
  get guards() {
    return this.awake && this.st !== 'hurt';
  }

  onHit(a) {
    return super.onHit(this.guards ? { ...a, dmg: a.dmg * N.keen } : a);
  }

  onCut(n, lines, ins, gold, L) {
    const was = this.hp,
      kept = this.guards,
      mid = kept && (this.st === 'wind' || this.st === 'hit') ? [this.st, this.t] : null,
      over = super.onCut(n, lines, ins, gold, L);
    if (over || !kept) return over;
    this.hp = was - (was - this.hp) * N.keen;
    if (mid) [this.st, this.t] = mid;
    else this.stun = Math.min(this.stun, 0.35);
    return false;
  }

  kill(...a) {
    if (this.gone) return;
    const g = this.g;
    this.pass();
    super.kill(...a);
    // the leaf of jade comes down last, and does not break
    g.fx.add({
      x: this.x + this.f * 10,
      y: this.y + 150,
      vx: this.f * 30,
      vy: 260,
      g: 700,
      drag: 0.2,
      vr: 3,
      life: 1.5,
      size: 15,
      c: JADE,
      m: M.PETAL,
      e: 0.6,
    });
    g.after(1.1, () => g.sfx('qing', 5));
  }

  update(dt) {
    const waits = this.st === 'fight' && this.met && this.waits;
    if (waits) {
      this.cool = Math.max(this.cool, 0.5);
      this.want = 330;
    } else this.want = N.want;
    const was = this.st;
    super.update(dt);
    if (this.gone) return;
    if (was === 'hurt' && this.st !== 'hurt') {
      if (this.bow) this.pass();
      this.bow = 0;
    }
    if (was === 'hit' && this.st === 'rest') this.next();
    this.arms = damp(this.arms || 0, waits ? 1 : 0, 6, dt);
  }

  // ---- what he does
  look() {
    this.f = sign(this.g.player.x - this.x || 1);
  }

  // the sword upright before his face
  li() {
    this.do(BLOW.li, {
      w: [
        [0.35, 'stand', { y: 0 }, { y: 2, sy: 1.03 }],
        [0.45, 'stand', { y: 2, sy: 1.03 }, { x: 8, r: -0.2, sy: 0.96 }],
        [0.4, 'stand', { x: 8, r: -0.2, sy: 0.96 }, {}],
      ],
      aim: () => this.look(),
    });
    this.salute = 1;
  }

  // three, each at the place where she is by then
  san() {
    const g = this.g,
      B = BLOW.san,
      one = (i) => [
        [0.1, 'thrust', { sx: 1.18, x: 28 }, { x: 12 }],
        [0.13, 'thrust', { x: 12 }, { x: 4 }],
        [B.gap - 0.23, 'wind', { x: 0 }, { x: -16, r: 0.05 }],
      ];
    this.owed += 3;
    this.do(B, {
      w: [
        [0.3, 'wind', { x: 0 }, { x: -12, r: 0.03 }],
        [0.5, 'wind', { x: -12, r: 0.03 }, { x: -22, r: 0.06 }],
      ],
      hit: [...one(0), ...one(1), [0.1, 'thrust', { sx: 1.24, x: 34 }, { x: 14 }], [0.6, 'thrust', { x: 14 }, {}]],
      aim: () => this.look(),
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
          this.look();
          this.vx = this.f * B.push[i];
          g.sfx('swing', 2 + i);
          this.arc(10, 104, 90, 250, i & 1 ? { a0: -1.2, a1: 1.5, sq: 0.6 } : { a0: 2.4, a1: -0.8, sq: 0.5 });
        }
        if (u > B.gap - 0.34 && this.lit <= i && i < 2) {
          this.lit = i + 1;
          this.look();
          this.glint(false);
        }
        this.vx = damp(this.vx, 0, 9, dt);
        if (u < 0.12) this.hitbox(108, 94, 128, 50, this.dmg + B.add[i]);
      },
    });
  }

  jin() {
    const g = this.g,
      B = BLOW.jin;
    this.owed++;
    this.do(B, {
      w: [
        [0.3, 'leap', { x: 0 }, { x: -10, r: 0.03 }],
        [0.5, 'leap', { x: -10, r: 0.03 }, { x: -24, r: 0.08 }],
      ],
      hit: [
        [0.1, 'thrust', { sx: 1.26, x: 34 }, { x: 14 }],
        [0.4, 'thrust', { x: 14 }, {}],
      ],
      aim: () => this.look(),
      go: () => {
        this.vx = this.f * B.push;
        g.sfx('swing', 3);
        g.fx.dust(this.x, this.y, 4, -this.f);
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 8, dt);
        if (this.t < 0.16) this.hitbox(116, 96, 130, 40);
      },
    });
  }

  // 封喉: drawn back to the hip, and then one line
  hou() {
    const g = this.g,
      B = BLOW.hou;
    this.do(B, {
      w: [
        [0.4, 'slam', { x: 0 }, { x: -14 }],
        [0.6, 'slam', { x: -14 }, { x: -28, sy: 0.96 }],
      ],
      hit: [
        [0.09, 'thrust', { sx: 1.34, x: 44 }, { x: 18 }],
        [0.6, 'thrust', { x: 18 }, {}],
      ],
      aim: () => this.t < 0.6 && this.look(),
      go: () => {
        this.vx = this.f * B.push;
        g.sfx('swing', 4);
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 8, dt);
        if (this.t < 0.16) this.hitbox(130, 104, 150, 40, this.dmg + B.add);
      },
    });
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone) return;
    const [x, y] = this.rig.j.head,
      { f, t } = this;
    // on his mouth, and the bronze plate on his shoulder that nobody can read any more
    b.quad(x + f * 9, y - 11, 13, 7, 0, JADE, M.PAPER, 0.35);
    b.quad(x - f * 17, y - 34, 17, 12, f * 0.2, BRONZE, M.BODY, 0.1);
    const up =
      this.st === 'wind' && this.act && this.act.wind === BLOW.li.wind
        ? clamp(this.t * 5) * clamp((1.1 - this.t) * 5)
        : this.arms || 0;
    if (up > 0.03)
      b.tube(
        [
          [x + f * 16, y - 74],
          [x + f * 15, y + 46],
          [x + f * 15, y + 62],
        ],
        [3.2, 2.6, 0.6],
        [...STEEL.slice(0, 3), up],
        M.BODY,
        0.35,
      );
    if (this.bow && this.st === 'hurt') b.glow(this.x, this.cy, 130, PALE, 0.3 + 0.1 * Math.sin(t * 10));
  }
}
