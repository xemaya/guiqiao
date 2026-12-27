import { PI, clamp, hyp, smooth } from '../util.js';
import { omen } from './omens.js';
import { M } from '../batch.js';
import { mark } from '../drawings/strikes.js';
import { isBroken, TUNE } from './tuning.js';

const RED = [1, 0.095, 0.04, 1],
  PEARL = [1, 0.99, 0.92, 1],
  GOLD = [1, 0.68, 0.24, 1];

// A closed silver loop follows each returnable projectile. A narrow loop
// aligned to the point of an arrow leaves room for its neighbours in a volley.
function projectile(b, p, s, arrow) {
  if (s.spent || s.back) return;
  const d = hyp(s.x - p.x, s.y - p.cy);
  if (d > 460) return;
  const k = clamp((d - 85) / 375);
  if (s.reflectCue) return s.reflectCue(b, 1 - k);
  const width = arrow ? 36 + 13 * k : 48 + 42 * k;
  mark(
    b,
    'loop',
    s.x,
    s.y,
    width,
    arrow ? width * 0.81 : width,
    arrow ? s.a : 0,
    0.89 + 0.1 * (1 - k),
    0.14 + 0.24 * (1 - k),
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

function whiteSignal(b, x, y, m, near, quick = false, flip = false, span = 1) {
  const f = whiteBeat(m),
    a = (0.44 + 0.56 * f.rise) * near;
  if (!Number.isFinite(x + y + f.span)) return;
  // Fold the two sides of one silver brushstroke towards the edge.
  // A long-range launch never borrows this paired catch cue.
  const angle = 0.38 * (1 - f.phase);
  const r = f.radius;
  for (const sign of [-1, 1]) {
    const x0 = x - sign * Math.sin(angle) * r * 0.52,
      y0 = y + sign * Math.cos(angle) * r * 0.52;
    mark(
      b,
      'brow',
      x0,
      y0,
      1.89 * r,
      Math.max(13, 0.63 * r),
      angle + (sign < 0 ? PI : 0),
      a * (0.74 + 0.2 * f.reach),
      0.29,
    );
  }
  if (m.preparing) return;
  // The blade's pearl stays broad while the paired crescents contract.
  // The fiercest glint is reserved for a deliberate counter.
  omen(
    b,
    quick ? 'quick' : 'pearl',
    x,
    y,
    (2 + 0.03 * f.reach) * f.span * span,
    (quick ? 39 : 52) + 12 * f.reach + 8 * f.now,
    a * (0.96 + 0.04 * f.reach),
    0.27 + 0.37 * f.glow,
    flip,
  );
  b.glow(x, y, 27 + f.now * 8, PEARL, a * (0.4 + 0.28 * f.reach + 0.34 * f.now));
}

export function drawSignals(combat, b) {
  const g = combat.g,
    p = g.player;
  if (combat.ultimate) return combat.ultimate.draw(b);
  if (g.seq || p.dead || p.hide || !p.ctl) return;
  // The tutorial holds the first contact. A fully extended spear tip already
  // covers her face, so keep the pearl between the two of them on the shaft.
  const teacher = g.lesson?.frozen && g.lesson.master;
  if (teacher && !teacher.gone) {
    const [tx, y] = teacher.rig.j.tip;
    if (g.lesson.frozen === 'parry') {
      const x = Math.abs(tx - p.x) < 80 ? p.x + (teacher.x - p.x) * 0.51 : tx;
      whiteSignal(b, x, y, { left: 0, total: 0.34 }, 0.94);
    } else omen(b, 'red', tx, y, 109, 87, 1, 0.17, teacher.f < 0);
  }
  for (const [e, m] of combat.tells) {
    if (e === teacher) continue;
    const at = m.point ? m.point() : e.rig?.j?.tip;
    if (!at || !Number.isFinite(at[0] + at[1])) continue;
    const [x, y] = at,
      k = clamp(m.left / m.total);
    if (m.red) {
      b.glow(x, y, 54, RED, 0.41);
      omen(b, 'red', x, y, 109 + 23 * k, 87 + 16 * k, 1, 0.17, e.f < 0);
    } else {
      if (m.melee || m.preparing) {
        // At arm's length keep the glint between the two figures. The
        // two crescents still have the same reach and timing on the blade.
        const dx = Math.abs(x - p.x);
        const light = e.quickSilver || e.of?.quickSilver || e.kind === 'chan' || e.kind === 'ci' || e.kind === 'wei';
        whiteSignal(b, x, y, m, 1 - 0.26 * smooth(420, 745, dx), light, e.f < 0, 0.69 + 0.31 * smooth(48, 150, dx));
      } else {
        const dir = e.f < 0 ? -1 : 1;
        mark(b, 'flare', x, y, dir * (72 + 34 * k), 40 + 9 * k, -dir * 0.08, 0.96, 0.23, null, 0.221, 0.5);
      }
    }
  }
  for (const s of g.shots) projectile(b, p, s, true);
  for (const h of g.haz) if (h.reflectable) projectile(b, p, h, false);

  if (p.atk?.charging) {
    // Gather along the steel from guard to tip. Leave the silver
    // four-point warning exclusively to the opponent.
    const {
      hF: [a, d],
      tip: [x, y],
    } = p.rig.j;
    const k = clamp(p.t / TUNE.chargeFull),
      u = smooth(0.18, 1, k);
    const f = 0.23 + u * 0.77,
      X = a + (x - a) * f,
      Y = d + (y - d) * f;
    if (k > 0.18) {
      b.seam(
        a + 0.18 * (x - a),
        d + 0.18 * (y - d),
        X,
        Y,
        4 + 4 * u,
        [1, 0.78, 0.46, 0.33 + 0.62 * u],
        M.TRACE,
        1.5,
        1,
        0.75,
      );
      b.glow(X, Y, 11 + 17 * u, GOLD, u * 0.88);
      b.glow(X, Y, 3 + 6 * u, PEARL, 1.1 * u);
    }
    b.glow(x, y, 31 + k * 29, GOLD, k * 0.54);
  }
  const foe = g.bossFoe;
  if (isBroken(foe) && foe.payoff && combat.hasHeavy) mark(b, 'clang', foe.x, foe.cy + 115, 56, 24, 0, 0.85, 0.38);
}
