// What comes off a keeper at the moment he is undone: his own picture, cut along real lines. The halves slide apart, hang for a breath and run down as ink.
// Only to be looked at: nobody is hit by it, and nothing is counted.
import { rnd } from '../util.js';
import { M, STRIDE } from '../batch.js';
import { centre, shatter } from '../slice.js';

// verts: a copy of what was drawn. lines: [x, y, angle]. dark: how far it goes toward ink; rim: the fresh edge; fly: the butterflies it turns into
export function skin(
  g,
  verts,
  lines,
  { dark = 0.13, rim = [0.75, 0.93, 1], fly = [0.2, 0.24, 0.36, 1], slide = 150, life = 1.5 } = {},
) {
  const L = shatter(verts, lines, 4);
  for (const q of L) {
    const v = q.v,
      [ox, oy] = centre(v);
    let y0 = 1e9;
    for (let i = 0; i < v.length; i += STRIDE) {
      y0 = Math.min(y0, v[i + 1]);
      if (v[i + 10] === M.DISC) continue;
      const hot = v[i + 11] > 2; // the edge the cut has left
      for (let c = 0; c < 3; c++) v[i + 6 + c] = hot ? rim[c] : v[i + 6 + c] * dark;
      if (hot) v[i + 11] = 1.1;
    }
    g.fx.shed(v, {
      ox,
      oy,
      half: Math.min(24, Math.max(5, (oy - y0) * 0.4)),
      wait: 0.05,
      hold: 0.24,
      slide: [q.sx * slide, q.sy * slide],
      vx: q.sx * 70 + rnd(-20, 20),
      vy: q.sy * 30 + 40,
      vr: -q.sx * rnd(0.3, 0.8),
      g: 760,
      life: life * rnd(0.9, 1.15),
      fc: fly,
    });
  }
  return L.length;
}
