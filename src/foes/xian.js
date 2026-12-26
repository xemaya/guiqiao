// 提线飞仙: she smiles at eight, dances at noon and smiles again at six; the smile is painted on. From the middle of her back a thread goes straight up into the sky.
// What she asks: do not go through her, go over her head (W and a side, K). Cut down she is only pulled up again; without the thread she sits on the ground and wonders at it.
// Turned out of a dive (J) she lies there for two seconds, and then the thread hangs low enough for anybody.
import { clamp, damp, lerp, PI, rnd, sign } from '../util.js';
import { M } from '../batch.js';
import { Sent } from '../hazards.js';
import { loose } from './freed.js';
import { Soldier } from './soldier.js';

const N = {
  hp: 110,
  w: 24,
  h: 180,
  dmg: 12,
  sp: 330,
  want: 290,
  far: 640,
  cast: 'sky',
  poses: { sleep: 'dance', walk0: 'dance', walk1: 'glide', wind: 'glide', whirl: 'throw' },
  notice: 'dance',
  fig: { lamp: 0, hip: 78, first: 'dance' },
  tint: [1.03, 1, 1, 1],
  up: 46, // her toes never touch the ground
  sky: 1500, // where the thread goes to
  lies: 2, // on the ground after her dive has been turned
  sags: 0.85, // cut down: so long till the thread is pulled tight again
  frays: 4, // and no thread stands that for ever
};
const BLOW = {
  dang: { wind: 0.9, lead: 0.14, time: 0.56, rest: 0.8, red: 1, add: 3, r: 330, high: 200 },
  fu: { wind: 0.8, lead: 0.24, time: 0.5, rest: 0.75, v: 1080 },
  zhen: { wind: 0.65, time: 0.3, rest: 0.9, d: 8, v: 820, fan: 0.17 },
};
const TELL = { k: [['W'], '加左右，再按', ['K'], '往上斜着穿', ['L'], '归鞘'], big: '线在她头上' },
  SILK = [0.86, 0.93, 1, 1],
  RED = [1, 0.14, 0.06, 1],
  SASH = [
    [0.96, 0.72, 0.78, 1],
    [0.66, 0.82, 0.95, 1],
  ];
// a feather with a point to it
const needle = (b, q) => {
  const a = Math.atan2(q.vy, q.vx),
    c = Math.cos(a),
    s = Math.sin(a),
    at = (u, v) => [q.x + c * u - s * v, q.y + s * u + c * v],
    P = [at(34, 0), at(-6, 7), at(-34, 3), at(-34, -3), at(-6, -7)];
  b.shape(P, [0.08, 0.16, 0.28, 0.8], M.GLOW, 0, 0); // over white cloud it needs a dark edge
  b.tube([at(-34, 0), at(0, 0), at(34, 0)], [2, 5, 0.6], q.back ? [0.4, 0.95, 1, 1] : SILK, M.GLOW, 0.7);
  b.glow(q.x, q.y, 30, q.back ? [0.4, 0.95, 1, 1] : SILK, 0.22);
};
const cross = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};

export class Xian extends Soldier {
  static is = {
    name: '提线飞仙',
    rank: '精英',
    moves: { dang: ['荡袭', '红'], fu: ['俯冲', '白'], zhen: ['羽针', '弹'] },
  };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.y += N.up;
    this.lie = 0; // she is down, and the thread hangs low
    this.lift = 0; // how much higher than usual she is being pulled
    this.tight = 0;
    this.nicked = new WeakSet(); // seams of hers that run through the thread
    this.held = 0;
    this.ax = this.x;
    this.ph = rnd(6);
  }

  get moves() {
    return ['dang', 'fu', 'zhen'];
  }

  may(d) {
    const L = super.may(d);
    return d > 460 ? L.filter((m) => m !== 'fu') : L;
  }

  get low() {
    return this.lie > 0 && !this.limp; // cut down she only dangles: the thread is as high as ever
  }

  // ---- the thread
  // from her back upwards. Where it is made fast nobody has seen
  get foot() {
    return [this.x - this.f * 4, this.low ? this.y + 34 : this.y + N.h * 0.7];
  }

  get high() {
    return this.low ? undefined : this.y + N.h + 52; // a dash that goes upwards goes for this, and not for her (player.js)
  }

  crossed(s) {
    if (!cross(s.a, s.b, this.foot, [this.ax, N.sky])) return;
    this.nicked.add(s);
    s.hits.add(this);
    this.held = 1;
    this.g.sfx('snag');
    this.g.fx.spark(this.x, (s.a[1] + s.b[1]) / 2, PI / 2, 9, SILK, 700, 0.8);
  }

  strung(L) {
    return L.some((s) => this.nicked.has(s));
  }

  free() {
    loose(this);
  }

  // asleep she hangs so slack that any seam will do
  onCut(n, lines, ins, gold, L = []) {
    if (this.gone) return true;
    if (this.strung(L) || (!this.awake && L.length)) {
      this.free();
      return true;
    }
    return super.onCut(n, lines, ins, gold);
  }

  onHit(a) {
    if (a.move === 'butterfly') {
      this.free();
      return true;
    }
    return super.onHit(a);
  }

  // whoever cuts her down has not cut the thread
  kill() {
    if (this.gone || this.limp) return;
    const g = this.g;
    this.pulled = (this.pulled || 0) + 1;
    if (this.pulled >= N.frays) return void this.free();
    this.hp = N.hp;
    this.limp = true;
    this.lie = N.sags;
    this.stun = N.sags;
    this.to('hurt');
    this.vx *= 0.4;
    g.sfx('silk');
    g.fx.petals(this.x, this.cy, 14, [SILK, SASH[0]], 420, 0.3);
    g.alarm(this);
  }

  onParry(p, fine) {
    super.onParry(p, fine);
    if (this.act && this.lastMove === 'fu') {
      this.lie = this.stun = N.lies;
      this.vx = sign(this.x - p.x || 1) * 150;
    }
  }

  crush() {
    this.kill();
    return false;
  }

  // ---- where she hangs
  fallTo(dt) {
    const g = this.g,
      ox = this.x,
      fl = g.level.floorAt(this.x, this.y + 40);
    if (fl !== null) this.base_ = fl;
    if (this.base_ === undefined) this.base_ = this.y - N.up;
    const to =
      this.base_ +
      (this.low ? 0 : N.up + this.lift + Math.sin(this.t * 2.1 + this.ph) * 7 * (this.st === 'wind' ? 0.3 : 1));
    if (this.path) {
      this.x = this.path[0];
      this.y = this.path[1];
    } else {
      if (!this.ground) this.vy = damp(this.vy, 0, 5, dt);
      else this.vy = 0;
      this.y = damp(this.y, to, this.low ? 9 : 5, dt) + this.vy * dt;
      this.x += this.vx * dt;
    }
    this.ground = true;
    const w = g.block(ox, this.x, this.y, this.w);
    if (w !== null) this.x = w;
    const [a, b] = g.bounds(this);
    this.x = clamp(this.x, a + 20, b - 20);
    this.ax = damp(this.ax, this.x, this.st === 'hit' ? 0.4 : 1.6, dt);
  }

  update(dt) {
    const was = this.lie;
    super.update(dt);
    if (this.gone) return;
    this.lie = this.st === 'hurt' ? Math.max(0, this.lie - dt) : 0;
    this.held = damp(this.held, 0, 0.7, dt);
    if (was > 0 && !this.lie) {
      // the thread is pulled, and there she is again
      if (this.limp)
        this.g.popAt(this.x, this.y + this.h + 70, '提', {
          size: 8,
          color: '#f4f8ff',
          glow: '0 0 18px #305080',
          life: 700,
        });
      this.g.sfx('beng');
      this.limp = false;
      if (this.pulled > 1 && !this.g.hintNow) {
        const h = (this.g.hintNow = TELL);
        this.g.after(4, () => this.g.hintNow === h && (this.g.hintNow = null));
      }
      this.rig.squash(5);
      this.cool = Math.max(this.cool, 0.5);
    }
    if (this.st !== 'wind' && this.st !== 'hit') {
      this.lift = damp(this.lift, 0, 4, dt);
      this.path = this.arc_ = null;
    }
    this.tight = damp(this.tight, this.arc_ ? 1 : 0, 8, dt);
  }

  stroll() {
    const s = clamp(Math.abs(this.vx) / this.sp, 0, 1);
    return s > 0.25
      ? ['glide', { r: -0.06 * s, y: 0 }]
      : ['dance', { r: Math.sin(this.t * 1.5 + this.ph) * 0.05, sx: 1 + Math.sin(this.t * 0.9) * 0.02 }];
  }

  // ---- her blows
  // 荡袭: the thread goes tight, the arc shows, and she comes down along it and up again on the far side
  dang() {
    const g = this.g,
      p = g.player,
      B = BLOW.dang;
    const A = (this.arc_ = { x: p.x, s: sign(this.x - p.x || 1), k: 0, y: 0 });
    const at = (u) => [A.x + A.s * B.r * u, A.y + 10 + B.high * u * u];
    this.do(B, {
      w: [
        [0.5, 'glide', { r: 0 }, { r: -0.2, y: 0 }],
        [0.5, 'glide', { r: -0.2 }, { r: -0.34 }],
      ],
      hit: [[0.7, 'whirl', { sx: 1.16 }, { sx: 1.04 }]],
      aim: (dt) => {
        A.k = clamp(this.t / B.wind);
        if (this.t < 0.45) A.x = damp(A.x, p.x + p.vx * 0.1, 12, dt);
        A.y = this.base_ === undefined ? 0 : this.base_;
        this.f = -A.s;
        const [x, y] = at(1);
        this.vx = 0;
        const e = clamp(this.t / 0.55);
        this.path = [damp(this.x, x, 3 + e * 9, dt), damp(this.y, y, 3 + e * 9, dt)];
      },
      go: () => {
        g.sfx('swing', 4);
        g.sfx('wind');
      },
      tick: () => {
        const u = Math.cos(clamp(this.t / 0.5) * PI);
        this.path = at(u);
        this.f = -A.s;
        if (this.t < 0.44) this.hitbox(6, 80, 60, 76, this.dmg + B.add);
        A.k = 1 - clamp(this.t / 0.4);
      },
    });
  }

  // 俯冲
  fu() {
    const g = this.g,
      p = g.player,
      B = BLOW.fu;
    let a = 0;
    this.melee(B, {
      w: [
        [0.4, 'wind', { r: 0 }, { r: 0.12 }],
        [0.5, 'wind', { r: 0.12 }, { r: 0.24, sy: 1.05 }],
      ],
      hit: [[0.6, 'throw', { r: -0.5, sx: 1.16 }, { r: -0.4 }]],
      aim: (dt) => {
        this.f = sign(p.x - this.x || 1);
        this.lift = damp(this.lift, 130, 6, dt);
        if (this.t < B.wind - 0.1) a = Math.atan2(p.cy - 50 - (this.y + 40), p.x + p.vx * 0.08 - this.x);
      },
      go: () => {
        g.sfx('swing', 3);
        this.path = [this.x, this.y];
      },
      tick: (dt) => {
        const on = this.t < 0.34 && this.path;
        if (!on) {
          this.path = null;
          this.lift = damp(this.lift, 0, 6, dt);
          return;
        }
        this.path = [this.x + Math.cos(a) * B.v * dt, Math.max((this.base_ || 0) + 6, this.y + Math.sin(a) * B.v * dt)];
        this.hitbox(26, 76, 58, 66);
      },
    });
  }

  // 羽针: three quills out of her sleeve
  zhen() {
    const g = this.g,
      B = BLOW.zhen;
    this.do(B, {
      w: [[0.65, 'wind', { x: 0 }, { x: -14, r: 0.1 }]],
      hit: [
        [0.1, 'throw', { sx: 1.12, x: 14 }, { x: 4 }],
        [0.4, 'throw', { x: 4 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        const p = g.player,
          x = this.x + this.f * 46,
          y = this.y + 112,
          a = Math.atan2(p.cy - y, p.x - x);
        g.sfx('bow');
        for (const i of [-1, 0, 1]) {
          const r = a + i * B.fan;
          g.haz.push(new Sent(this, x, y, Math.cos(r) * B.v, Math.sin(r) * B.v, B.d, { r: 40, paint: needle }));
        }
      },
    });
  }

  // her own needle: she drops, and is pulled up again
  gotBack(q) {
    const g = this.g;
    if (this.gone) return;
    g.sfx('hit');
    g.fx.spark(q.x, q.y, rnd(6), 9, SILK, 700, 1.4);
    this.onHit({ dmg: 26, dir: sign(q.vx) || 1, move: 'back' });
  }

  glow() {}

  draw(b) {
    this.sash(b);
    super.draw(b);
  }

  // two long sashes that never quite come to rest
  sash(b) {
    const { t, f } = this,
      go = clamp(this.vx / 300, -1, 1) + (this.path ? -f * 1.2 : 0);
    for (const s of [0, 1]) {
      const P = [],
        W = [];
      for (let i = 0; i <= 9; i++) {
        const u = i / 9;
        P.push([
          this.x -
            f * (6 + s * 12) -
            go * 150 * u * u -
            f * u * (34 + s * 26) +
            Math.sin(t * 2.4 - u * 5 + s * 2 + this.ph) * 24 * u,
          this.y + 116 - u * (this.low ? 100 : 92 + s * 22) + Math.cos(t * 1.9 - u * 4 + s) * 13 * u,
        ]);
        W.push(lerp(7, 2, u) * (0.6 + 0.4 * Math.sin(u * PI)));
      }
      b.tube(P, W, SASH[s], M.PAPER, 0.12);
    }
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone) return;
    const [x, y] = this.foot,
      p = this.g.player,
      near = clamp(1.3 - Math.abs(p.x - this.x) / 520),
      k = clamp(0.24 + near * 0.3 + this.tight * 0.4 + this.held),
      sag = this.low ? Math.sin(this.t * 9) * 5 : Math.sin(this.t * 1.6 + this.ph) * 5 * (1 - this.tight),
      P = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      P.push([lerp(x, this.ax, u) + sag * Math.sin(u * PI), lerp(y, N.sky, u)]);
    }
    b.tube(
      P,
      P.map(() => 1.1 + this.held * 1.6),
      [SILK[0], SILK[1], SILK[2], k],
      M.GLOW,
      0.7 + this.held,
      0,
    );
    b.seam(x, y, P[2][0], P[2][1], 5 + this.held * 9, [0.8, 0.95, 1, k * 0.6], M.SEAM, 0.6);
    b.glow(x, y, 16, SILK, 0.5 * k);
    const A = this.arc_;
    if (A && A.k > 0.02 && this.st !== 'rest') {
      const B = BLOW.dang,
        n = 18,
        at = (u) => [A.x + A.s * B.r * u, A.y + 90 + B.high * u * u];
      for (let i = 0; i < n; i++) {
        const u0 = 1 - (2 * i) / n,
          u1 = 1 - (2 * (i + 1)) / n;
        if ((1 - u0) / 2 > A.k * 1.4) break;
        b.seam(...at(u0), ...at(u1), 5 + 7 * A.k, [RED[0], RED[1], RED[2], 0.25 + 0.6 * A.k], M.SEAM, 0.4 + 0.5 * A.k);
      }
    }
  }
}
