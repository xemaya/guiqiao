// Broken blocks of dressed stone, thrown about.
import { rnd } from './util.js';
import { Batch } from './batch.js';
import { stamp, frameOf } from './figure.js';

const box = new Batch(600);
export function rubble(g, x, y, n = 4) {
  const f = frameOf('ding', 'block');
  if (!f) return;
  for (let i = 0; i < n; i++) {
    const w = rnd(34, 76),
      h = w * 0.62,
      X = x + rnd(-50, 50),
      Y = y + rnd(-60, 70);
    box.reset();
    stamp(box, 'ding', 'block', (u, v) => [X + (u / f.r[2] - 0.5) * w, Y - (v / f.r[3] - 0.5) * h]);
    g.fx.shed(box.copy(0, box.n), {
      ox: X,
      oy: Y,
      half: h * 0.4,
      wait: 0,
      hold: 0,
      vx: rnd(-260, 260),
      vy: rnd(140, 460),
      vr: rnd(-5, 5),
      life: rnd(1.1, 1.7),
      fc: [1, 0.86, 0.55, 1],
    });
  }
}
