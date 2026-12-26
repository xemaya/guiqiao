// 旧简: a few bamboo strips on a red cord. Somebody far below says them, and the dream writes them down up here. Touch one and it turns, and can be read.
import { damp, PI, clamp } from './util.js';
import { M } from './batch.js';
import { Lamp } from './foes/lamp.js';
import { stamp, frameOf } from './figure.js';
import { CYAN } from './player.js';

export class Slip extends Lamp {
  constructor(g, i, x, y) {
    super(g, { x, y });
    this.i = i;
    this.d = g.dream.id;
    this.w = 34;
    this.h = 124;
    this.an = 0;
    this.va = 0;
    this.turn = 0;
    this.got = g.save.hasSlip(this.d, i);
    this.read = false;
  }

  get aim() {
    return !this.read;
  }

  onPass(p) {
    if (this.read) return;
    this.read = true;
    this.got = true;
    this.va += (p.vx > 0 ? 1 : -1) * 7;
    this.turn = 1;
    p.gain(1);
    const g = this.g;
    g.sfx('slip');
    g.fx.petals(this.x, this.cy, 8, [0.95, 0.62, 0.25, 1], 260, 0.3);
    g.flow.readSlip(this.d, this.i);
  }

  onHit() {
    if (this.read) return false;
    this.onPass(this.g.player);
    return true;
  }

  update(dt) {
    this.t += dt;
    const p = this.g.player;
    if (!this.read && !p.dead && Math.abs(p.x - this.x) < 46 && Math.abs(p.cy - this.cy) < 104) this.onPass(p);
    this.va += (-this.an * 16 - this.va * 1.1 + Math.sin(this.t * 1.1 + this.ph) * 0.25) * dt;
    this.an = clamp(this.an + this.va * dt, -0.7, 0.7);
    this.turn = damp(this.turn, 0, 1.6, dt);
    this.k = damp(this.k, this.read ? 0 : 1, 3, dt);
  }

  draw(b) {
    const q = frameOf('foes', 'slip'),
      S = 124 / q.r[3],
      L = 560,
      c = Math.cos(this.an * 0.3),
      s = Math.sin(this.an * 0.3),
      tx = this.x,
      ty = this.y + this.h + L,
      sq = Math.cos(this.turn * PI * 5),
      at = (u, v) => [tx + u * c + v * s, ty + u * s - v * c];
    const paper = this.g.dream.look.paper;
    b.glow(this.x, this.cy, 120, paper ? [1, 0.5, 0.2, 1] : [1, 0.72, 0.35, 1], 0.34 * this.k + 0.05);
    b.tube([at(0, 0), at(3, L * 0.5), at(0, L + 6)], [1.3, 1.3, 1.6], [0.5, 0.03, 0.03, 1], M.BODY, 0.1);
    stamp(
      b,
      'foes',
      'slip',
      (x, y, w) => {
        const u = (x - q.r[2] / 2) * S * sq,
          v = L + y * S;
        const [X, Y] = at(u, v);
        return [X - Math.sin(this.t * 2 + y * 0.02) * 4 * w, Y];
      },
      { tint: paper ? [0.8, 0.78, 0.75, 1] : [1, 1, 1, 1], e: 0 },
    );
    if (this.k > 0.05)
      this.g.fx.butterfly(b, at(26, L + 30)[0], at(26, L + 30)[1], 9 * this.k, this.t * 3 + this.ph, 0.2, CYAN, 0.8);
  }
}

export const hang = (g, places) => places.map(([x, y], i) => new Slip(g, i, x, y));
