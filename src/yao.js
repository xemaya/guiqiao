// 药: small celadon bottles. H drinks one. They stand beside the road, and in a long fight a butterfly carries one down to her.
import { rnd } from './util.js';
import { Lamp } from './foes/lamp.js';
import { bottle, CELADON } from './vial.js';
import { CYAN } from './player.js';

export class Bottle extends Lamp {
  constructor(g, x, y, sky) {
    super(g, { x, y });
    this.w = 22;
    this.h = 46;
    this.sky = sky ? 1 : 0;
    this.fy = y;
    if (sky) this.y = sky;
    this.full = 0;
  }

  get aim() {
    return false;
  }

  update(dt) {
    this.t += dt;
    const g = this.g,
      p = g.player;
    this.full -= dt;
    if (this.gone) return;
    if (this.sky) {
      this.y -= (this.y - this.fy > 90 ? 420 : 170) * dt;
      this.x = this.x0 + Math.sin(this.t * 2.1) * 26;
      if (this.y <= this.fy) {
        this.y = this.fy;
        this.sky = 0;
        this.x0 = this.x;
        g.sfx('wood');
        g.fx.dust(this.x, this.y, 3, 0);
        for (let i = 0; i < 2; i++) g.fx.fly(this.x, this.y + 60, { vy: rnd(160, 320), size: 13, life: 1.6 });
      }
    }
    if (!p.dead && Math.abs(p.x - this.x) < 62 && p.y < this.y + 90 && p.y + 160 > this.y) {
      if (p.flask < p.flaskMax) {
        p.flask++;
        this.gone = true;
        g.sfx('yao');
        g.fx.petals(this.x, this.y + 24, 10, CELADON, 300, 0.7);
        g.fx.ring(this.x, this.y + 24, 64, CELADON, 1.6, 0.35);
        g.ui.gotFlask();
      } else if (p.hp < p.maxHp * 0.8) {
        this.gone = true;
        p.heal += 45;
        g.sfx('drink');
        g.fx.petals(this.x, this.y + 24, 10, CELADON, 300, 0.7);
      } else if (this.full <= 0) this.full = 1.2;
    }
  }

  draw(b) {
    if (this.gone) return;
    const paper = this.g.dream.look.paper,
      k = 1 + Math.max(0, this.full) * 0.06 * Math.sin(this.t * 26),
      sw = this.sky ? Math.sin(this.t * 2.1 + 1) * 0.22 : 0;
    b.glow(
      this.x,
      this.y + 44,
      100 + Math.sin(this.t * 2.4) * 10,
      paper ? [0.4, 0.75, 0.7, 1] : CELADON,
      this.sky ? 0.7 : 0.46,
    );
    if (this.sky)
      for (let i = 0; i < 3; i++)
        this.g.fx.butterfly(
          b,
          this.x + (i - 1) * 24,
          this.y + 74 + (i === 1 ? 14 : 0),
          15,
          this.t * 15 + i * 2,
          (i - 1) * 0.3,
          CYAN,
          1.1,
        );
    const up = this.sky ? 0 : 16 + Math.sin(this.t * 1.9 + this.ph) * 5;
    bottle(b, this.x, this.y + up, sw, k * 1.32, { tint: paper ? [0.86, 0.9, 0.88, 1] : [1.1, 1.12, 1.1, 1] });
    if (!this.sky) {
      const a = this.t * 1.3 + this.ph;
      this.g.fx.butterfly(
        b,
        this.x + Math.cos(a) * 26,
        this.y + 84 + Math.sin(a * 1.7) * 9,
        9,
        this.t * 12 + this.ph,
        Math.cos(a) * 0.4,
        CYAN,
        0.9,
      );
    }
  }
}

export const shelf = (g, places) => places.map(([x, y]) => new Bottle(g, x, y));
