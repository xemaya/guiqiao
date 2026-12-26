// 流金司炉: he keeps the furnace, and pours what is in it over the floor she wants to stand on.
// What he asks: keep a pool of his own gold between him and her. He rushes (红), he cannot stop, and he stands fast in it for two seconds.
import { clamp, damp, PI, E, rnd, sign, chance } from '../util.js';
import { M } from '../batch.js';
import { Pool, pools } from '../pool.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 150,
  w: 34,
  h: 196,
  dmg: 13,
  sp: 230,
  want: 300,
  heavy: true,
  sure: 1,
  cast: 'valley',
  notice: 'over',
  fig: { lamp: 42, hip: 96, scale: 1.06 },
  stuck: 2, // so long he stands fast in his own gold
  thick: 0.4,
};
const BLOW = {
  po: { wind: 0.8, time: 0.4, rest: 0.75, red: 1, d: 11, far: 460, w: 118 },
  tu: { wind: 0.6, time: 0.62, rest: 0.8, red: 1, push: 1420, add: 4 },
  gou: { wind: 0.65, time: 0.4, rest: 0.7, push: 420 },
};
const GOLD = [1, 0.62, 0.16, 1],
  WHITE = [1, 0.92, 0.62, 1];

export class Lu extends Soldier {
  static is = {
    name: '流金司炉',
    rank: '精英',
    moves: { po: ['泼金', '地'], tu: ['直突', '红'], gou: ['炉钩', '白'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.lastMove = 'tu'; // he begins by pouring
  }

  get moves() {
    return ['po', 'tu', 'gou'];
  }

  // a pool where she stands, if there is still floor to stand on beside it
  may(d) {
    const p = this.g.player,
      L = [];
    if (d < 210) L.push('gou');
    if (d > 150 && pools(this.g).length < Pool.most && this.where()) L.push('po');
    if (d > 190) L.push('tu');
    const between = pools(this.g).some((q) => q.hot && (q.x - this.x) * (p.x - q.x) > 0);
    if (between && this.lastMove !== 'tu') return ['tu']; // he forgets what he has poured
    const R = L.filter((m) => m !== this.lastMove);
    return R.length ? R : L.length ? L : ['gou'];
  }

  where() {
    const p = this.g.player,
      d = clamp(p.x + p.vx * 0.18 - this.x, -BLOW.po.far, BLOW.po.far);
    return Pool.room(this.g, this.x + d, p.y, BLOW.po.w);
  }

  // on his own he does not walk into it
  fallTo(dt, g) {
    if ((this.st === 'fight' || this.st === 'rest') && this.ground) {
      const to = this.x + this.vx * dt + sign(this.vx) * 26;
      if (pools(this.g).some((q) => q.hot && q.over(to, this.y) && !q.over(this.x, this.y))) this.vx = 0;
    }
    super.fallTo(dt, g);
  }

  update(dt) {
    super.update(dt);
    if (this.st !== 'hurt') this.agape = this.held = null;
  }

  // his apron is stiff with old gold. As long as he is on his feet half of it goes through, and nothing stops him
  onHit(a) {
    if (this.agape || !this.awake) return super.onHit(a);
    this.refuse('厚');
    return super.onHit({ ...a, dmg: a.dmg * N.thick });
  }

  onCut(n, lines, ins, gold, L) {
    if (this.agape || !this.awake) return super.onCut(n, lines, ins, gold, L);
    const g = this.g;
    this.hp -= (24 * n + (ins ? 30 : 0) + gold * 16 + 15 * this.spend()) * N.thick;
    this.marks.length = 0;
    this.rig.flash = 0.08;
    if (this.hp <= 0) {
      this.kill(lines, sign(this.x - g.player.x), 0.55, true);
      return true;
    }
    this.refuse('厚');
    g.fx.spark(this.x, this.cy, PI / 2, 14, GOLD, 700, 2);
    return false;
  }

  gou() {
    const g = this.g;
    this.melee(BLOW.gou, {
      w: [
        [0.3, 'over', { x: 0 }, { x: -12, r: 0.04 }],
        [0.5, 'over', { x: -12, r: 0.04 }, { x: -22, r: 0.1, sy: 1.04 }],
      ],
      hit: [
        [0.1, 'crush', { sy: 0.9, sx: 1.16, x: 22 }, { x: 8 }],
        [0.7, 'crush', { x: 8 }, { x: 4 }],
      ],
      aim: () => this.t < 0.36 && (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        this.vx = this.f * BLOW.gou.push;
        g.sfx('swing', 3);
        this.arc(0, 104, 100, 260, { a0: 2.1, a1: -0.9, sq: 0.8 });
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 8, dt);
        if (this.t < 0.13) this.hitbox(110, 92, 126, 50);
      },
    });
  }

  // 泼金: the floor says where, first as a rim
  po() {
    const g = this.g,
      B = BLOW.po;
    this.f = sign(g.player.x - this.x || 1);
    const at = this.where();
    if (at) {
      this.pool = new Pool(this, at.x, at.y, B.w, B.wind + 0.12, B.d);
      g.haz.push(this.pool);
      g.sfx('glint');
    }
    this.do(B, {
      w: [
        [0.4, 'side', { y: 0 }, { x: -8, r: 0.03 }],
        [0.6, 'side', { x: -8, r: 0.03 }, { x: -20, r: 0.08, sy: 0.96 }],
      ],
      hit: [
        [0.1, 'sweep', { sx: 1.14, x: 22 }, { x: 10 }],
        [0.8, 'sweep', { x: 10 }, { x: 5 }],
      ],
      go: () => {
        g.sfx('swing', 3);
        const q = this.pool,
          [x, y] = this.rig.j.tip;
        if (!q) return;
        for (let i = 0; i < 9; i++) {
          const T = 0.3 + rnd(0.08),
            X = q.x + rnd(-0.7, 0.7) * q.w;
          g.fx.add({
            x,
            y,
            vx: (X - x) / T,
            vy: (q.y - y) / T + 900 * T,
            g: 1800,
            life: T,
            size: rnd(9, 17),
            c: i & 1 ? GOLD : WHITE,
            m: M.DISC,
            e: 1.4,
          });
        }
      },
    });
  }

  // 直突: head down and off. What lies before him he does not see
  tu() {
    const g = this.g,
      B = BLOW.tu;
    this.do(B, {
      run: 1,
      w: [
        [0.25, 'walk0', { x: 0, sy: 1 }, { x: -16, sy: 0.92 }],
        [0.5, 'walk0', { x: -16, sy: 0.92 }, { x: -34, sy: 0.88, r: -0.06 }],
      ],
      hit: [
        [0.11, 'walk1', { sx: 1.16, r: -0.2 }, { r: -0.16 }],
        [0.11, 'walk0', { r: -0.16 }, { r: -0.2 }],
        [0.11, 'walk1', { r: -0.2 }, { r: -0.16 }],
        [0.11, 'walk0', { r: -0.16 }, { r: -0.2 }],
        [0.6, 'side', { r: -0.1 }, { r: 0.06, x: -6 }],
      ],
      aim: () => this.t < 0.3 && (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        g.sfx('dash', 1);
        this.met = pools(g).find((q) => q.over(this.x, this.y)); // the one he stands in already does not count
      },
      tick: (dt) => {
        const run = this.t < 0.44;
        this.vx = run ? this.f * B.push : damp(this.vx, 0, 7, dt);
        if (chance(dt * 40)) g.fx.dust(this.x - this.f * 30, this.y, 1, -this.f);
        if (run) this.hitbox(60, 92, 62, 54, this.dmg + B.add);
        const q = pools(g).find((v) => v.hot && v !== this.met && v.over(this.x + this.vx * dt, this.y, 0.55));
        if (q) this.sink(q);
      },
    });
  }

  sink(q) {
    const g = this.g;
    q.hold(this, N.stuck);
    this.x = clamp(this.x, q.x - q.w * 0.6, q.x + q.w * 0.6);
    this.vx = 0;
    this.stun = N.stuck;
    this.to('hurt');
    this.agape = 1;
    this.held = q;
    this.rig.squash(-3);
    g.sfx('snag');
    g.sfx('hitBig');
    g.shake(8, 0, -8);
    g.fx.petals(this.x, this.y + 16, 18, [GOLD, WHITE], 460, 1);
    g.popAt(this.x, this.y + this.h + 50, '粘住', { size: 7, color: '#ffe3ae', glow: '0 0 20px #b05010', life: 800 });
  }

  // standing still he only holds what he holds: he bends down to run
  stroll(dt) {
    const [q, m] = super.stroll(dt);
    return [Math.abs(this.vx) > this.sp * 0.12 ? q : 'stand', m];
  }

  // the ladle is never empty
  draw(b) {
    super.draw(b);
    if (this.st === 'calm' || /over|crush/.test(this.rig.fr)) return;
    b.glow(...this.rig.j.tip, 58, GOLD, 0.42 + 0.06 * Math.sin(this.t * 7));
  }
}
