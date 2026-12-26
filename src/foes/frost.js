// 凝雪仪仗: the guard of honour, standing in the second in which everything stopped. The snow lies on their shoulders, and an inch away from them it hangs in the air.
// They fight as spearmen and archers do everywhere. Most of them will never wake; whoever does drops his snow first.
// Cut, they fall apart into snow, and that stays in the air as well (dreams/qiao/still.js).
import { clamp, damp, rnd } from '../util.js';
import { M } from '../batch.js';
import { Spear } from './spear.js';
import { Bow } from './bow.js';

const COAT = [1.12, 0.74, 0.68, 1],
  SNOW = [0.93, 0.96, 1, 1],
  GILT = [1, 0.78, 0.36, 1];

const frosted = (Base, is, o0) =>
  class extends Base {
    static is = is;

    // deaf: for him the second does not end
    constructor(g, o) {
      super(g, { hp: 42, w: 24, h: 180, ...o0, ...o });
      this.rig.tint = COAT;
      this.cold = 1; // how much of the snow is still on him
    }

    see(dt) {
      if (!this.deaf) super.see(dt);
    }

    wake(delay) {
      if (!this.deaf) super.wake(delay);
    }

    kill(...a) {
      if (this.gone) return;
      super.kill(...a);
      const R = this.g.rules.find((q) => q.powder);
      if (R) R.powder(this.x, this.cy);
    }

    update(dt) {
      super.update(dt);
      if (this.gone) return;
      if (this.awake && this.cold > 0.02) {
        if (this.cold === 1)
          for (let i = 0; i < 16; i++)
            this.g.fx.add({
              x: this.x + rnd(-24, 24),
              y: this.y + rnd(60, 170),
              vx: rnd(-60, 60),
              vy: rnd(-40, 60),
              g: 620,
              drag: 0.6,
              life: rnd(0.4, 0.8),
              size: rnd(5, 11),
              c: SNOW,
              m: M.DISC,
              e: 0.2,
            });
        this.cold = damp(this.cold, 0, 4, dt);
      }
      // nothing about him moves, not even his breath
      this.rig.still = !this.awake;
    }

    overlay(b) {
      super.overlay(b);
      const k = clamp(this.cold),
        [x, y] = this.rig.j.head,
        f = this.f;
      if (k < 0.03 || this.gone) return;
      const c = [...SNOW.slice(0, 3), k];
      b.shape(
        [
          [x - 15, y + 8],
          [x - 9, y + 17],
          [x + 3, y + 19],
          [x + 13, y + 14],
          [x + 16, y + 7],
          [x, y + 10],
        ],
        c,
        M.BODY,
        0.16,
        4,
      );
      for (const [u, v, w] of [
        [-20, -26, 13],
        [19, -28, 11],
        [-9, -58, 8],
      ])
        b.quad(x + u * f, y + v, w * 2, w * 0.8, f * 0.2, c, M.DISC, 0.16);
      b.tube(
        [
          [x - 12, y - 40],
          [x + 12, y - 44],
        ],
        [2, 2],
        [...GILT.slice(0, 3), 0.9 * k],
        M.BODY,
        0.2,
      );
    }
  };

export const Ji = frosted(Spear, {
  name: '凝雪仪仗 · 戟',
  moves: { thrust: ['直刺', '白'], triple: ['连刺三下', '白'], charge: ['挺戟冲', '白'], leap: ['跳起来扎', '红'] },
});
export const She = frosted(Bow, {
  name: '凝雪仪仗 · 弓',
  moves: { volley: ['齐射三支', '弹'], rain: ['箭雨', '地'], hop: ['跳开放一箭', '弹'] },
});
