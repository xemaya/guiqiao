import { PI, clamp, hyp, smooth } from '../util.js';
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

// White is read in two beats. Ink and two silver crescents gather around
// the actual weapon, then the horizontal flash opens. When a fresh J can
// already meet the blow the crescents fold in and the centre brightens.
export function whiteBeat(m) {
  const lead = m.total || 0.34;
  const before = m.preparing ? clamp(1 - (m.left - lead) / Math.max(0.001, m.pre || 0.14)) : 1;
  const phase = clamp(1 - m.left / lead);
  const rise = smooth(0, 0.8, before),
    catchable = smooth(TUNE.guardWindow + 0.04, TUNE.guardWindow - 0.015, m.left);
  const now = smooth(TUNE.preciseWindow + 0.024, TUNE.preciseWindow - 0.015, m.left);
  return {
    span: m.preparing ? 38 + 40 * rise : 86 + 19 * catchable + 8 * Math.sin(phase * PI),
    radius: 39 + 20 * rise - 25 * catchable - 7 * now,
    glow: m.preparing ? 0.18 + 0.18 * rise : 0.48 + catchable * 0.34 + now * 0.33,
    reach: catchable,
    now,
    rise,
    phase,
  };
}

function whiteSignal(b, x, y, m, near) {
  const f = whiteBeat(m),
    a = (0.44 + 0.56 * f.rise) * near;
  if (!Number.isFinite(x + y + f.span)) return;
  const ink = [0.012, 0.038, 0.052, 0.82 * a],
    silver = [0.86, 0.98, 1, 0.98 * a];
  b.glow(x, y, 110 + 25 * f.reach, [0.38, 0.81, 1, 1], f.glow * 0.58 * a);
  // Two open arcs are distinct from a closed, reflectable projectile.
  for (const s of [-1, 1]) {
    const path = [],
      width = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12,
        angle = (u - 0.5) * 2.31 + 0.36 * (1 - f.phase);
      path.push([x + s * Math.sin(angle) * f.radius, y + s * Math.cos(angle) * f.radius * 0.81]);
      width.push((0.2 + 0.8 * Math.sin(u * PI) ** 0.75) * (1.63 + 1.04 * f.reach));
    }
    b.tube(
      path,
      width.map((w) => w + 1.48),
      ink,
      M.GLOW,
      0,
      0,
    );
    b.tube(
      path,
      width.map((w) => w * 0.75),
      silver,
      M.GLOW,
      0.32,
      0,
    );
  }
  if (m.preparing) return;
  // Long tapered points with concave roots form one glint, rather than two
  // superimposed diamonds. Leave the border solid on snow and on pale paper.
  const points = (l, h, t) => {
    const ends = [
      [l, 0],
      [t * 2.9, t * 0.48],
      [t, t],
      [t * 0.43, t * 1.68],
      [0, h],
      [-t * 0.43, t * 1.68],
      [-t, t],
      [-t * 2.9, t * 0.48],
    ];
    return ends.concat(ends.map(([u, v]) => [-u, -v])).map(([u, v]) => [x + u, y + v + u * 0.048]);
  };
  const h = 34 + f.reach * 12;
  b.shape(points(f.span + 5, h + 4, 13), ink, M.GLOW, 0, 0.9, x, y);
  b.shape(points(f.span, h, 9), silver, M.GLOW, 0.27, 0.8, x, y);
  b.glow(x, y, 34 + f.now * 10, PEARL, f.glow * 1.6 * a);
}

export function drawSignals(combat, b) {
  const g = combat.g,
    p = g.player;
  if (combat.ultimate) return combat.ultimate.draw(b);
  if (g.seq || p.dead || p.hide || !p.ctl) return;
  for (const [e, m] of combat.tells) {
    const at = m.point ? m.point() : e.rig?.j?.tip;
    if (!at || !Number.isFinite(at[0] + at[1])) continue;
    const [x, y] = at,
      k = clamp(m.left / m.total);
    if (m.red) {
      const spread = 8 + 14 * k;
      b.glow(x, y, 96, RED, 0.65);
      for (const sign of [-1, 1]) stroke(b, x + sign * spread, y, 41 + 10 * k, 5.2, e.f * 0.99, RED);
    } else {
      if (m.melee || m.preparing) whiteSignal(b, x, y, m, 1 - 0.26 * smooth(420, 745, Math.abs(x - p.x)));
      else {
        b.glow(x, y, 64, PEARL, 0.32);
        stroke(b, x, y, 27 + 23 * k, 5, 0.05, PEARL);
      }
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
