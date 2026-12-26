// 断柱. That he is beaten does not end it: he only keeps the pillar. A gold line opens in it, she goes through (K) and sends the blade home (L),
// by her own hand and in her own time. Nothing hurries her and nothing does it for her.
//   class X extends Keeper      whoever keeps one
//   yield* this.part(...)       when he has gone down: opens the line, and stands still until she has cut it
//   *apart()                    his own: how it comes down. In it: this.broken() as it breaks, then this.script.out, then g.stage.cleared('walk')
import { damp, lerp, rnd, PI } from '../util.js';
import { Batch, M } from '../batch.js';
import { stamp, frameOf } from '../figure.js';
import { shatter, centre } from '../slice.js';
import { gapOf, joint } from '../gap.js';
import { Guarded } from './guard.js';

export class Keeper extends Guarded {
  get gap() {
    return this.parting ? this.road : null;
  }

  // -> true: it was the last line, there is nothing more to be said about it
  onThread(p) {
    if (!this.parting) return false;
    this.went = 1;
    this.g.sfx('perfect');
    return true;
  }

  // the line may be a long way from him: a seam in it is his all the same
  crossed(s) {
    super.crossed(s);
    if (this.parting && s.gap && s.gap.src === this) s.hits.add(this);
  }

  onCut(n, lines, ins, gold, L = []) {
    if (!this.parting) return super.onCut(n, lines, ins, gold, L);
    if (L.some((s) => s.gap && s.gap.src === this)) {
      this.parting = false;
      this.run(this.apart());
    }
    return false;
  }

  // len: how long the line is; look: where the picture rests meanwhile; put(road, player): where it lies, asked again at every step; say: the hint
  *part(len, look, put, say = { k: [['K']] }) {
    const g = this.g,
      p = g.player;
    this.road = gapOf(this, 0, 0, 0, len);
    this.parting = true;
    this.rdT = 0; // for whoever draws the line growing
    g.sfx('perfect');
    p.ctl = true;
    if (g.dream.pillar) g.combat.armPillar(g.dream.pillar, this.road); // which of the six it is: for good, once
    g.cam.look = look;
    g.hintNow = say;
    while (this.parting) {
      put(this.road, p);
      const held = p.seams.some((s) => s.gap && s.gap.src === this);
      g.hintNow = held ? { k: [['L'], '归鞘'] } : { ...say };
      for (const s of p.seams) if (s.gap) s.t = 0;
      yield 0.016;
    }
  }

  // it has come down: for whoever wants to know
  broken() {
    const g = this.g;
    g.hintNow = null;
    if (g.beat) g.beat('pillar', this);
  }
}

// The pillar itself, where one can be seen: it comes out of the painted wood behind it, whole, and breaks where she cut it.
// There is no painting of it yet: a pier out of the stone hall stands in for it
export class Pillar {
  // o: w, how wide, if it is not as wide as the painting would have it; tint
  constructor(x, y = 0, h = 800, o = {}) {
    Object.assign(this, { x, y, h, w: h * 0.1225, tint: [0.92, 0.86, 0.78, 1], k: 0, up: 0, ...o });
  }

  step(dt) {
    this.k = damp(this.k, this.up, 2.6, dt);
  }

  put(b, alpha) {
    const [sheet, name] = this.art || ['ding', 'pier'];
    const f = frameOf(sheet, name),
      { x, y, w, h } = this;
    stamp(b, sheet, name, (u, v) => [lerp(x - w / 2, x + w / 2, u / f.r[2]), lerp(y + h, y, v / f.r[3])], {
      alpha,
      tint: this.tint,
    });
  }

  draw(b) {
    if (this.down || this.k < 0.02) return;
    this.put(b, this.k);
  }

  // the line in it. q: the road; held: her seam already lies in it
  line(b, q, held, t, ink) {
    if (this.down || !q) return;
    joint(b, q, 1, 1, held, t, ink);
    for (const s of [-1, 1])
      b.seam(
        q.x,
        q.y,
        q.x + s * 14 * Math.sin(t * 2 + s),
        q.y + s * (90 + 20 * Math.sin(t * 3)),
        3,
        [1, 0.7, 0.3, 0.5],
        M.SEAM,
        0.5,
        1,
        s,
      );
  }

  fall(g, y) {
    this.down = true;
    const B = new Batch(4000),
      { x, w, h } = this;
    this.put(B, 1);
    const L = [[x, y, 0.03]];
    for (let i = 1; i < 6; i++) L.push([x + rnd(-w, w) * 0.3, this.y + (h * i) / 6, rnd(-0.8, 0.8)]);
    for (const q of shatter(B.copy(0, B.n), L, 22)) {
      const [ox, oy] = centre(q.v),
        far = Math.abs(oy - y);
      g.fx.shed(q.v, {
        ox,
        oy,
        half: 20,
        wait: 0.1 + far * 0.0008,
        hold: 0.34,
        slide: [rnd(-10, 10), oy > y ? 16 : -4],
        vx: rnd(-90, 90),
        vy: rnd(-20, 90),
        vr: rnd(-1, 1),
        life: 2.9,
        g: 1300,
        fc: [1, 0.86, 0.55, 1],
      });
    }
    g.fx.ring(x, y, 420, [1, 0.8, 0.4, 1], 2.4, 0.7);
    for (const s of [0, PI]) g.fx.spark(x, y, s, 26, [1, 0.8, 0.4, 1], 1300, 0.4);
  }
}
