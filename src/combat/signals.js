import { PI, clamp, hyp, smooth } from '../util.js';
import { omen } from './omens.js';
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

// A closed silver loop follows each returnable projectile. A narrow loop
// aligned to the point of an arrow leaves room for its neighbours in a volley.
function projectile(b, p, s, arrow) {
  if (s.spent || s.back) return;
  const d = hyp(s.x - p.x, s.y - p.cy);
  if (d > 460) return;
  const k = clamp((d - 85) / 375);
  if (s.reflectCue) return s.reflectCue(b, 1 - k);
  const width = arrow ? 36 + 13 * k : 48 + 42 * k;
  b.quad(s.x, s.y, width, arrow ? width * 0.81 : width, arrow ? s.a : 0, PEARL, M.RETURN, 1 - k);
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
  // The blade's pearl stays broad while the paired crescents contract.
  // The fiercest glint is reserved for a deliberate counter.
  omen(b, 'pearl', x, y, 2.2 * f.span, 73 + 24 * f.reach + 10 * f.now, a * (0.8 + 0.2 * f.reach), 0.07 + 0.41 * f.now);
  b.glow(x, y, 34 + f.now * 10, PEARL, f.glow * 1.6 * a);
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
      b.glow(x, y, 96, RED, 0.65);
      omen(b, 'red', x, y, 109 + 23 * k, 87 + 16 * k, 1, 0.17, e.f < 0);
    } else {
      if (m.melee || m.preparing) whiteSignal(b, x, y, m, 1 - 0.26 * smooth(420, 745, Math.abs(x - p.x)));
      else {
        b.glow(x, y, 64, PEARL, 0.32);
        stroke(b, x, y, 27 + 23 * k, 5, 0.05, PEARL);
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
  if (isBroken(foe) && foe.payoff && combat.hasHeavy) stroke(b, foe.x, foe.cy + 115, 12, 3.5, 1.08, GOLD);
}
