// 连袖: one white sleeve after the other, straight out as far as it goes. 伶人's own; whoever borrows his shape, or stands in his picture, has it too.
import { clamp, E, sign } from '../util.js';
import { silk } from './actor.js';

// e: a boss with a rig that has wind and strike. B: { wind: { first, then }, d, reach }
export function* sleeves(e, B) {
  const g = e.g,
    p = g.player;
  for (let i = 0; i < 2; i++) {
    e.f = sign(p.x - e.x || 1);
    e.vx = 0;
    e.rig.play('w', [
      [0.26, 'wind', { x: 0 }, { x: -12, r: 0.05 }],
      [0.6, 'wind', { x: -12, r: 0.05 }, { x: -22, r: 0.1 }],
    ]);
    yield* e.lead(i ? B.wind.then : B.wind.first, false);
    e.rig.play('h', [
      [0.1, 'strike', { sx: 1.16, x: 26 }, { x: 10 }],
      [0.5, 'strike', { x: 10 }, {}],
    ]);
    g.sfx('silk');
    g.sfx('swing', 2 + i);
    const S = (e.sleeve = { t: 0, f: e.f, y: e.y + 112, reach: B.reach });
    let done = 0;
    e.tick = (dt) => {
      S.t += dt;
      const L = B.reach * E.out(clamp(S.t / 0.09));
      if (S.t < 0.15 && !done && e.strike([e.x + (S.f * L) / 2, S.y, L / 2, 34], B.d, false)) done = 1;
      if (S.t > 0.42) e.sleeve = null;
    };
    yield i ? 0.42 : 0.12;
  }
  e.tick = null;
  e.sleeve = null;
  yield 0.25;
}

export function drawSleeve(o, e, tint) {
  const S = e.sleeve;
  if (!S) return;
  const L = S.reach * (S.t < 0.09 ? E.out(S.t / 0.09) : 1 - E.in(clamp((S.t - 0.2) / 0.22)));
  if (L > 60)
    silk(
      o,
      Array.from({ length: 12 }, (_, i) => [
        e.x + S.f * (30 + (L * i) / 11),
        S.y + Math.sin(i * 0.9 - S.t * 26) * 9 * (i / 11),
        1,
      ]),
      { tint },
    );
}
