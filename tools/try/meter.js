// What came of it: how long, how often she was hit, how many seams went home. Kept on her and on the game, once, for as long as the page is open.
import { EASE } from '../../src/ease.js';

const zero = () => ({
  hits: 0,
  lost: 0,
  foils: 0,
  fines: 0,
  passes: 0,
  sheaths: 0,
  seams: 0,
  gold: 0,
  dead: false,
  by: {},
});

export class Meter {
  constructor(g) {
    const p = g.player,
      P = Object.getPrototypeOf(p),
      G = Object.getPrototypeOf(g),
      me = this;
    this.g = g;
    this.n = zero();
    this.god = false; // she is hurt like always, but her life is full again before it can run out
    p.hurt = function (d, ...args) {
      if (me.god && this.hp <= d + 1) this.hp = this.maxHp;
      const was = this.perfectT > 0,
        r = P.hurt.call(this, d, ...args),
        n = me.n;
      if (r === 'hit') {
        n.hits++;
        n.lost += d;
      } else if (r === 'pass' && !was) n.passes++;
      me.hit = r && { r, t: 0 };
      return r;
    };
    p.parried = function (dir, src, fine) {
      me.n.foils++;
      if (fine) me.n.fines++;
      g.fx.mute = 1; // the light of her own blade is no sign of theirs
      P.parried.call(this, dir, src, fine);
      g.fx.mute = 0;
    };
    g.sheath = function (...args) {
      me.n.sheaths++;
      me.n.seams += p.seams.length;
      me.n.gold += p.seams.filter((s) => s.gap).length;
      return G.sheath.call(this, ...args);
    };
    g.fell = function () {
      if (me.god && p.hp <= EASE.fall + 1) p.hp = p.maxHp;
      G.fell.call(this);
    };
    g.onDeath = function () {
      me.n.dead = true;
      this.slow = 1.1;
      this.sfx('die');
    };
  }

  start(bout) {
    this.bout = bout;
    this.n = zero();
    this.god = bout.s.god;
  }

  // -> [[what, how much]], as the last page of the game writes it
  get lines() {
    const n = this.n,
      b = this.bout,
      extra = (a, s) => (a ? `，${s} ${a}` : '');
    return [
      ['用时', `${b.t.toFixed(1)} 秒`],
      ['挨了', n.hits ? `${n.hits} 下，掉血 ${Math.round(n.lost)}` : '一下没挨'],
      ['断痕', `${n.seams} 道${extra(n.gold, '金缝')}，归鞘 ${n.sheaths} 次`],
      ['格开', `${n.foils} 次${extra(n.fines, '精准')}`],
      ['迎穿', `${n.passes} 次`],
      ...(b.s.keep ? [['放倒', `${b.fallen} 个`]] : []),
    ];
  }
}
