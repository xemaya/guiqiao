// 替名贵人: a shadow in its master's clothes. It has no way of its own to move, it can only do after her what she does (shade.js).
// Above the water a fine robe and no face; in the water whoever the robe belongs to, knocking.
// The lamp of a 执灯罔两 (deng.js) can throw a second one beside the first: as sharp a blade, but nobody under it, and at a touch it is gone.
import { damp, hash, pick, rnd } from '../util.js';
import { M } from '../batch.js';
import { Shade } from './shade.js';
import { blot, drowned, ripple } from './under.js';

const runs = (a, b) => Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['run' + i, i & 1 ? b : a]));
// three wardrobes: whose shape it borrows until they are painted, its colour, and how the poses of her sheet are called there
const WEAR = [
  {
    as: 'fan',
    tint: [1.0, 0.62, 0.78, 1],
    robe: [0.78, 0.42, 0.56, 1],
    poses: { idle: 'guard', ...runs('glide', 'glide'), wind: 'wind', dash: 'glide', cut1: 'throw' },
  },
  {
    as: 'spear',
    tint: [0.5, 0.78, 0.82, 1],
    robe: [0.3, 0.56, 0.62, 1],
    poses: { idle: 'walk0', ...runs('walk0', 'walk1'), wind: 'wind', dash: 'leap', cut1: 'thrust' },
  },
  {
    as: 'fan',
    tint: [0.86, 0.78, 0.44, 1],
    robe: [0.66, 0.56, 0.3, 1],
    poses: { idle: 'dance', ...runs('glide', 'glide'), wind: 'wind', dash: 'glide', cut1: 'throw' },
  },
];

export class Ti extends Shade {
  static is = { name: '替名贵人', moves: { cut: ['还一刀', '白'], road: ['还一穿', '红'] } };

  // wear: 0 1 2; fake: thrown by a lamp
  constructor(g, o) {
    const w = o.wear === undefined ? Math.floor(hash(o.x * 0.37) * 3) : o.wear,
      W = WEAR[w];
    super(g, {
      cast: 'foes',
      as: W.as,
      tint: W.tint,
      poses: W.poses,
      fig: { lamp: 0, hip: 78, first: 'sleep' },
      ...(o.fake && { hp: 1 }),
      ...o,
    });
    this.wear = w;
    this.faceless = true; // no ember in it, as 景 has
    this.robe = W.robe;
  }

  // ---- a fake one: a touch, and there was nothing
  pop() {
    if (this.gone) return true;
    const g = this.g;
    this.gone = true;
    g.sfx('decoy');
    g.fx.ink(this.x, this.cy, 7, 220);
    g.fx.petals(this.x, this.cy, 14, [[0.95, 0.97, 1, 1], this.robe], 380, 0.2);
    return true;
  }

  onPass(p, a) {
    return this.fake ? this.pop() : super.onPass(p, a);
  }

  onHit(a) {
    return this.fake ? this.pop() : super.onHit(a);
  }

  onCut(...a) {
    return this.fake ? this.pop() : super.onCut(...a);
  }

  onParry(p, fine) {
    if (this.fake) this.pop();
    else super.onParry(p, fine);
  }

  // the clothes drift off over the water; the shadow goes back to whose it is
  kill(...a) {
    super.kill(...a);
    const g = this.g;
    for (let i = 0; i < 5; i++)
      g.fx.add({
        x: this.x + rnd(-20, 20),
        y: this.y + rnd(40, 120),
        vx: rnd(-60, 60),
        vy: rnd(-20, 60),
        g: 120,
        drag: 1.6,
        vr: rnd(-1.4, 1.4),
        life: rnd(1.6, 2.6),
        size: rnd(24, 44),
        c: pick([this.robe, [this.robe[0] * 0.7, this.robe[1] * 0.7, this.robe[2] * 0.7, 1]]),
        m: M.SILK,
        e: 0.1,
      });
  }

  update(dt) {
    super.update(dt);
    if (this.knocked && !this.gone && !this.fake) ripple(this.g, this.x + rnd(-14, 14), this.y);
    this.knocked = false;
  }

  draw(b) {
    const o = this.own,
      r = this.rig,
      on = this.solid ? 1 : 0;
    o.reset();
    this.vis = damp(this.vis === undefined ? on : this.vis, on, 14, 1 / 60);
    r.draw(o, 0.5 + 0.5 * this.vis);
    blot(o, ...r.j.head, this.f, this.wear === 1 ? 0.86 : 1);
    this.paintOn(b);
  }

  paintOn(b) {
    const o = this.own;
    if (b.n + o.n > b.max) return;
    b.d.set(o.d.subarray(0, o.n * 12), b.n * 12);
    b.n += o.n;
  }

  // the water does not know the fake ones
  mirror(m, t) {
    if (this.fake) return;
    this.knocked =
      drowned(m, this.x, this.y, t, { f: this.f, robe: this.robe, seed: this.home, knock: this.awake ? 1 : 0.35 }) &&
      !this.was;
    this.was = this.knocked || (this.was && Math.sin(t * 5.4) > 0.5);
  }
}
