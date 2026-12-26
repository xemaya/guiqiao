import { PI, clamp, hyp } from '../util.js';
import { M } from '../batch.js';
import { isBroken, TUNE } from './tuning.js';

const INK = [0.022, 0.024, 0.03, 1],
  RED = [0.99, 0.055, 0.022, 1],
  PEARL = [1, 0.99, 0.9, 1],
  GOLD = [1, 0.68, 0.24, 1];

// The blade telegraph is rimmed in ink. Its shape survives desaturation, glare and lower render resolutions.
function stroke(b, x, y, len, w, r, c) {
  const dx = Math.cos(r),
    dy = Math.sin(r);
  for (const back of [true, false]) {
    const h = w + (back ? 3 : 0),
      l = len + (back ? 5 : 0);
    b.shape(
      [
        [x + dx * l, y + dy * l],
        [x - dy * h, y + dx * h],
        [x - dx * l, y - dy * l],
        [x + dy * h, y - dx * h],
      ],
      back ? INK : c,
      M.BODY,
      back ? 0 : 0.85,
      1,
      x,
      y,
    );
  }
}

const circle = Array.from({ length: 25 }, (_, i) => [Math.cos((i * PI) / 12), Math.sin((i * PI) / 12)]);
// A dark outline is essential on the bright reeds. An additive halo alone washes out.
function projectile(b, x, y, radius) {
  const pts = circle.map(([dx, dy]) => [x + dx * radius, y + dy * radius]);
  b.tube(
    pts,
    circle.map(() => 3.4),
    INK,
    M.BODY,
    0,
    0,
  );
  b.tube(
    pts,
    circle.map(() => 1.65),
    PEARL,
    M.BODY,
    0.35,
    0,
  );
}

export function drawSignals(combat, b) {
  const g = combat.g,
    p = g.player;
  if (combat.ultimate) return combat.ultimate.draw(b);
  if (g.seq || p.dead || p.hide || !p.ctl) return;
  for (const [e, m] of combat.tells) {
    const [x, y] = m.point ? m.point() : e.rig.j.tip,
      k = clamp(m.left / m.total);
    if (m.red) {
      const spread = 8 + 14 * k;
      b.glow(x, y, 96, RED, 0.65);
      for (const sign of [-1, 1]) stroke(b, x + sign * spread, y, 41 + 10 * k, 5.2, e.f * 0.99, RED);
    } else {
      b.glow(x, y, 80, PEARL, 0.45);
      stroke(b, x, y, 25 + 34 * k, 6, 0.04, PEARL);
      stroke(b, x, y, 16 + 12 * k, 3, 1.61, PEARL);
    }
  }
  for (const s of [...g.shots, ...g.haz.filter((h) => h.reflectable)]) {
    if (s.spent || s.back) continue;
    const d = hyp(s.x - p.x, s.y - p.cy);
    if (d > 460) continue;
    const k = clamp((d - 85) / 375),
      w = 35 + 40 * k;
    if (s.reflectCue) s.reflectCue(b, 1 - k);
    else projectile(b, s.x, s.y, w / 2);
  }

  if (p.atk?.charging) {
    const [x, y] = p.rig.j.tip,
      k = clamp(p.t / TUNE.chargeFull);
    b.glow(x, y, 42 + k * 44, GOLD, k * 0.85);
    stroke(b, x, y, 5 + k * 15, 1.8, PI / 5, GOLD);
  }
  const foe = g.bossFoe;
  if (isBroken(foe) && foe.payoff && combat.hasHeavy) stroke(b, foe.x, foe.cy + 115, 12, 3.5, 1.08, GOLD);
}
