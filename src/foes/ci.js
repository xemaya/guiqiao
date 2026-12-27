// 镜水影刺: the shadow that used to take the blade for its master. He lies at the bottom now, and it still stands guard above him, on the wrong side of the water.
// Over the water there is nothing but a ring, a petal pushed aside, and at the very end a flash. Under it one sees all of him, walking upside down, and he lifts his blade a third of a second sooner.
// What he asks: look down. White is turned as always, three times and he is out. Red is a line under the surface: go across it (S and to one side, K) and it is cut, and so is what he stands on.
import { mark } from '../drawings/strikes.js';
import { chance, clamp, damp, lerp, rnd, sign, PI } from '../util.js';
import { M } from '../batch.js';
import { turn } from '../gap.js';
import { Soldier } from './soldier.js';
import { ripple } from './under.js';

const N = {
  hp: 120,
  w: 22,
  h: 170,
  dmg: 13,
  sp: 420,
  want: 210,
  far: 640,
  heavy: true,
  sure: 1,
  cast: 'mirror',
  fig: { lamp: 0, hip: 82, first: 'stand' },
  tint: [0.88, 1, 1.12, 1],
  notice: 'stand',
  poses: {
    sleep: 'stand',
    walk0: 'stand',
    walk1: 'stand',
    hurt: 'wind',
    dash: 'cut',
    hover: 'cut',
    run: 'stand',
    down: 'wind',
  },
  lies: 2.5, // so long he lies on the wrong side of it
  turns: 3, // white blades turned before he is thrown out
  slant: 0.3, // how far across a line has to lie, radians
};
const BLOW = {
  po: { wind: 0.65, time: 0.3, rest: 0.8, reach: 230 },
  lu: { wind: 0.9, time: 0.3, rest: 1.1, red: 1, add: 3, len: 640 },
  hua: { wind: [0.6, 0.45, 0.45], time: 0.16, rest: 0.9 },
};
const RED = [1, 0.12, 0.05, 1],
  STEEL = [0.86, 0.96, 1, 1],
  WET = [0.6, 0.84, 0.94, 1];

export class Ci extends Soldier {
  static is = {
    name: '镜水影刺',
    rank: '精英',
    moves: { po: ['破水一刀', '白'], lu: ['水下红路', '红'], hua: ['花下三刺', '白'] },
  };

  // first: the one who teaches it. He knows only the red line until it has been cut once
  constructor(g, o) {
    super(g, { ...N, ...o });
    this.met = 0;
    this.sink();
    this.heard = g.player.dashN;
  }

  get moves() {
    return this.first ? ['lu'] : ['po', 'lu', 'hua'];
  }

  may(d) {
    const L = super.may(d);
    return d > 380 ? L.filter((m) => m !== 'po').concat(this.first ? [] : 'lu') : L;
  }

  // ---- which side of it he is on
  sink() {
    this.below = this.hidden = this.vanish = true;
    this.met = 0;
  }

  // he is thrown out of the water, and lies there dripping
  out(say, x = this.x) {
    if (this.gone || !this.below) return;
    const g = this.g;
    this.below = this.hidden = this.vanish = false;
    this.first = 0;
    this.road = this.spot = null;
    this.x = clamp(x, ...g.bounds().map((v, i) => v + (i ? -60 : 60)));
    this.rig.fresh = true;
    this.rig.stop();
    this.rig.flash = 0.08;
    this.stun = N.lies;
    this.to('hurt');
    this.vx = 0;
    this.vy = 520;
    this.ground = false;
    g.sfx('splash');
    g.sfx('break');
    g.stop(0.08);
    g.shake(9);
    ripple(g, this.x, this.y, 170);
    for (let i = 0; i < 16; i++) this.drop(rnd(-220, 220), rnd(260, 760));
    g.popAt(this.x, this.y + this.h + 70, say, { size: 9, color: '#e8fbff', glow: '0 0 20px #1a6a90', life: 800 });
    if (g.beat) g.beat('ci:out', this);
  }

  drop(vx, vy) {
    this.g.fx.add({
      x: this.x + rnd(-16, 16),
      y: this.y + rnd(0, 130),
      vx,
      vy,
      g: 1500,
      drag: 0.4,
      life: rnd(0.4, 0.8),
      size: rnd(4, 9),
      c: WET,
      m: M.DISC,
      e: 0.5,
    });
  }

  // a seam of hers. Any that lies aslant over his line has cut it; on the water itself that is what S and a side are for
  crossed(s) {
    const R = this.road;
    if (!R || (this.st !== 'wind' && this.st !== 'hit')) return;
    const a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]),
      [x0, x1] = [Math.min(s.a[0], s.b[0]), Math.max(s.a[0], s.b[0])],
      [r0, r1] = [Math.min(R.x, R.x + R.f * R.len) - 60, Math.max(R.x, R.x + R.f * R.len) + 60];
    if (x1 < r0 || x0 > r1 || (turn(a, 0) < N.slant && !this.dip)) return;
    const g = this.g,
      x = clamp((x0 + x1) / 2, r0, r1);
    g.sfx('clang');
    g.fx.spark(x, 4, PI / 2, 18, RED, 900, 1.4);
    g.fx.petals(x, 10, 12, RED, 420, 0.5);
    g.player.gain(1);
    this.out('截', x);
  }

  onParry(p, fine) {
    this.rig.flash = 0.05;
    this.met += fine ? 2 : 1;
    this.hp -= 8;
    if (this.hp <= 0) return this.kill([[this.x, this.cy, 0.4]], sign(this.x - p.x), 0.8);
    ripple(this.g, this.x, this.y, 90);
    if (this.met >= N.turns) this.out('破');
  }

  kill(...a) {
    super.kill(...a);
    ripple(this.g, this.x, this.y, 210);
    this.g.sfx('splash');
  }

  update(dt) {
    const g = this.g,
      p = g.player;
    // did she mean to go down into it?
    if (p.dashN !== this.heard) {
      this.heard = p.dashN;
      this.dip = g.input.y < -0.35;
    }
    const was = this.st;
    super.update(dt);
    if (this.gone) return;
    if (was === 'hurt' && this.st !== 'hurt') {
      this.sink();
      g.sfx('splash');
      ripple(g, this.x, this.y, 120);
    }
    if (this.st !== 'wind' && this.st !== 'hit') this.road = this.spot = null;
    if (!this.below) {
      if (chance(dt * 22)) this.drop(rnd(-20, 20), rnd(-20, 40));
      return;
    }
    // what can be seen of him from above: hardly anything
    if (Math.abs(this.vx) > 60 && chance(dt * 6)) ripple(g, this.x, this.y, 26);
    if (chance(dt * 1.1)) ripple(g, this.x + rnd(-10, 10), this.y, 20);
    // and she strikes at the empty air above him
    if (p.st === 'atk' && p.atk !== this.swung) {
      this.swung = p.atk;
      if (Math.abs(p.x + p.f * 70 - this.x) < 110) this.refuse('空', 130);
    }
  }

  // the light on the water where it is going to break
  glint(red) {
    const g = this.g,
      [x, y] = red
        ? [this.x + this.f * 60, this.y + 12]
        : [this.spot ? this.spot.x : this.x + this.f * 60, this.y + 22];
    g.combat.signal(this, red, 0.34, () => [x, y]);
    g.sfx('glint');
    g.fx.glint(x, y, red ? RED : [1, 0.93, 0.78, 1], 1.4, true);
    ripple(g, x, this.y, 70);
    this.rig.hot = 2;
  }

  // up through the water, slantwise, as far as his arm and the blade
  po() {
    const g = this.g,
      p = g.player,
      B = BLOW.po;
    this.melee(B, {
      point: () => [this.x + this.f * 60, this.y + 22],
      w: [
        [0.3, 'wind', { x: 0 }, { x: -10, r: 0.05 }],
        [0.5, 'wind', { x: -10, r: 0.05 }, { x: -22, r: 0.1 }],
      ],
      hit: [
        [0.1, 'cut', { sx: 1.2, x: 30 }, { x: 14 }],
        [0.5, 'cut', { x: 14 }, {}],
      ],
      aim: (dt) => {
        if (this.t > 0.34) return;
        this.f = sign(p.x - this.x || 1);
        const d = Math.abs(p.x - this.x) - 150;
        this.vx = damp(this.vx, this.f * clamp(d * 5, -500, 500), 20, dt);
      },
      go: () => {
        g.sfx('splash');
        g.sfx('swing', 2);
        for (let i = 0; i < 7; i++) this.drop(this.f * rnd(60, 420), rnd(160, 460));
        this.arc(20, 40, 70, B.reach, { a0: -0.4, a1: 0.9, sq: 0.7, life: 0.2 });
      },
      tick: () => this.t < 0.12 && this.hitbox(120, 70, 116, 66),
    });
  }

  // the whole line first, then he is through it
  lu() {
    const g = this.g,
      p = g.player,
      B = BLOW.lu;
    const R = (this.road = { x: this.x, f: this.f, len: B.len, k: 0 });
    this.do(B, {
      w: [
        [0.4, 'wind', { x: 0, sy: 1 }, { x: -12, sy: 0.92 }],
        [0.6, 'wind', { x: -12, sy: 0.92 }, { x: -24, sy: 0.84, sx: 1.06 }],
      ],
      hit: [[0.4, 'dash', { sx: 1.3, sy: 0.84 }, { sx: 1.1 }]],
      aim: () => {
        R.k = clamp(this.t / B.wind);
        if (this.t > 0.42) return;
        this.f = R.f = sign(p.x - this.x || 1);
        R.x = this.x;
        R.len = Math.max(420, Math.min(B.len, Math.abs(p.x - this.x) + 260));
      },
      go: () => {
        g.sfx('dash', 1);
        g.sfx('splash');
      },
      tick: () => {
        const go = this.t < 0.2;
        this.vx = go ? (this.f * R.len) / 0.2 : 0;
        if (go) {
          this.hitbox(0, 60, 70, 60, this.dmg + B.add);
          for (let i = 0; i < 2; i++) this.drop(rnd(-80, 80), rnd(120, 420));
          ripple(g, this.x, this.y, 60);
        } else R.k = Math.max(0, R.k - 0.08);
      },
    });
  }

  // three petals on the water, one after the other they are pushed up
  hua() {
    this.sting(0);
  }

  sting(n) {
    const g = this.g,
      p = g.player,
      B = BLOW.hua,
      [a, b] = g.bounds(),
      q = (this.spot = { x: clamp(p.x + p.vx * 0.16, a + 40, b - 40), y: this.y, n });
    this.melee(
      { wind: B.wind[n], time: B.time, rest: n < 2 ? 0.01 : B.rest },
      {
        // The white tell is directly underneath her. A forward step
        // with the guard must not turn that vertical stab into a backstab.
        fromBelow: true,
        point: () => [q.x, this.y + 22],
        w: [[0.6, 'wind', { sy: 0.94 }, { sy: 0.86, x: -6 }]],
        hit: [[0.3, 'hover', { sy: 1.2, sx: 0.9 }, {}]],
        aim: () => {
          this.f = sign(q.x - this.x || 1);
          this.vx = clamp((q.x - this.x) * 9, -900, 900);
          if (this.t < B.wind[n] - 0.36) q.x = damp(q.x, clamp(p.x, a + 40, b - 40), 14, 1 / 60);
        },
        go: () => {
          this.vx = 0;
          this.x = q.x;
          g.sfx('swing', n);
          g.sfx('drip');
          g.fx.petals(q.x, 20, 5, [1, 0.72, 0.8, 1], 300, 0.2);
          for (let i = 0; i < 5; i++) this.drop(rnd(-70, 70), rnd(240, 520));
        },
        tick: () => {
          if (this.t < 0.1) this.hitbox(0, 76, 40, 84);
          if (this.t > 0.13 && n < 2 && this.below) this.sting(n + 1);
        },
      },
    );
  }

  draw(b) {
    if (this.below) return void this.own.reset();
    super.draw(b);
  }

  // out of the water he is grey and has no lamp to him
  glow() {}

  mirror(m) {
    const { x, y, f, t } = this,
      R = this.road;
    if (R) this.line(m, R);
    m.glow(x, y + 96, 150, [0.5, 0.74, 0.95, 1], 0.32);
    if (this.below) this.rig.draw(m);
    else if (m.n + this.own.n < m.max) this.copy(m);
    // his blade: the first thing of him that shines
    if (this.st === 'wind') {
      const k = clamp(this.t / this.act.wind),
        [u, v] = this.rig.j.tip;
      m.glow(u, v, 40 + 50 * k, this.act.red ? RED : STEEL, 0.5 + 0.8 * k);
      if (this.spot) m.seam(this.spot.x, 150, this.spot.x, 8 + 90 * (1 - k), 4 + 5 * k, STEEL, M.SEAM, 0.8);
      else if (!R) m.seam(u, v, lerp(u, x + f * 200, k), lerp(v, 10, k), 5, STEEL, M.SEAM, 0.8, 1, t);
    }
  }

  copy(m) {
    m.d.set(this.own.d.subarray(0, this.own.n * 12), m.n * 12);
    m.n += this.own.n;
  }

  line(b, R, y = 26, w = 1) {
    const X = R.x + R.f * R.len;
    b.seam(R.x, y, X, y, (8 + 16 * R.k) * w, [1, 0.14, 0.05, (0.45 + 0.55 * R.k) * w], M.BEAM, 0.9 + R.k, 1, 3);
    for (let i = 0; i < 5; i++) b.glow(lerp(R.x, X, (i + 0.5) / 5), y, 60, RED, 0.35 * R.k * w);
  }

  overlay(b) {
    if (!this.below) return super.overlay(b);
    const { x, f } = this;
    // a red shimmer on the water is all that gets through
    if (this.road) this.line(b, this.road, this.y + 1, 0.4);
    if (this.spot && this.st === 'wind') {
      const k = clamp(this.t / this.act.wind);
      mark(b, 'silk', this.spot.x, this.y + 8, 68 + 25 * k, 22 + 10 * k, 0.1 * Math.sin(6 * k), 0.9, 0.08);
    }
    if (this.st !== 'hit' || this.act.red) return;
    const u = (0.76 + 0.24 * clamp(this.t * 19)) * clamp((0.26 - this.t) * 9);
    if (u < 0.02) return;
    const [A, B] = this.spot
      ? [
          [this.spot.x, this.y - 4],
          [this.spot.x + f * 6, this.y + 156 * u],
        ]
      : [
          [x + f * 30, this.y - 6],
          [x + f * 30 + f * 200 * u, this.y + 104 * u],
        ];
    const dx = B[0] - A[0],
      dy = B[1] - A[1];
    mark(b, 'silver', A[0], A[1], Math.hypot(dx, dy), 44, Math.atan2(dy, dx), clamp(u * 3), 0.34, null, 0.02, 0.5);
    mark(b, 'spray', A[0], this.y, f * 72, 51 * u, 0, 0.73 * u, 0, null, 0.1, 0.1);
  }
}
