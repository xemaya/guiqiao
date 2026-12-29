import { TUNE as T, isBroken, isChargedStrike } from './tuning.js';

export function placed(lines, target, gold, inside) {
  if (gold || lines.some((line) => line.gap?.src === target)) return true;
  if (!inside || lines.length < 2) return false;
  // A line and its reverse do not make a crossing. Require at least 24 degrees.
  return lines.some((a, i) =>
    lines.slice(i + 1).some((b) => {
      const x = a.b[0] - a.a[0],
        y = a.b[1] - a.a[1];
      const u = b.b[0] - b.a[0],
        v = b.b[1] - b.a[1];
      return Math.abs(x * v - y * u) > 0.407 * Math.hypot(x, y) * Math.hypot(u, v);
    }),
  );
}

export function pressure(b, percent) {
  if (b.over || b.gone || b.poise < 0 || b.st === 'intro' || isBroken(b)) return;
  b.poise += ((b.need * percent) / 100) * (b.whole ? 1 : (b.through ?? 1) ** 2); // who has a guard of his own (bosses/guard.js) is to be read, not worn down: `through` once for the blow, once for the wear
  // A full generic poise bar must never remove a drum skin, string or cage.
  if (b.G?.school) b.poise = Math.min(0.98 * b.need, b.poise);
  else if (b.poise >= b.need - 1e-6) b.stagger();
}

// The reward belongs to one true stagger, never to the brief pause on a white parry.
export function bladeHit(b, a) {
  const g = b.g;
  const direct = a.from === g.player && !a.reflected;
  const payoff = direct && isChargedStrike(a) && b.payoff && isBroken(b);
  if (payoff) {
    b.payoff = false;
    g.stop(0.125);
    g.shake(16);
    g.fx.fracture(b.x, b.cy, a.dir, true);
    g.popAt(b.x, b.cy + 118, '断刃', { size: 7, color: '#fff0be', glow: '0 1px 10px #572607', life: 540 });
  }
  // Separate hit packets from the same swing share an owner on the kite.
  const edge = direct ? a.from?.atk || a : a;
  b.bladeDamage(a.dmg, true, edge);
  if (payoff) {
    b.whole = true; // the same for everybody, however much an open guard is worth
    b.hurtBy(T.breakBonus, edge);
    b.whole = false;
  }
  if (!b.over) pressure(b, direct ? T.poise[a.move] || 0 : a.reflected ? T.blade.return : 0);
}

export function bladeCut(b, n, inside, gold, cracks, seams) {
  const g = b.g;
  // Some bosses override onCut and forward only the original four arguments.
  const lines = seams || g.seq?.hits?.find((h) => h.e === b)?.L || [];
  const skilled = placed(lines, b, gold, inside) || g.seq?.counterTarget === b;
  const reward = skilled ? T.blade.exposed : 0;
  const base = 22 * n + (inside ? 26 : 0) + gold * 22 + cracks * 12;
  const standing = !isBroken(b) && !skilled && !b.G; // his own guard has taken its share already
  // Straight-line spam is weak against guard. Banking cracks is still worthwhile.
  const scale = standing ? T.guardedCut : 1;
  b.bladeDamage(Math.round((base * scale + reward) * g.combat.cutScale), skilled, g.seq);
  pressure(b, skilled ? T.blade.placed : T.blade.light);
  if (skilled && !g.seq?.focusPaid) {
    if (g.seq) g.seq.focusPaid = true;
    g.combat.charge('placed');
  }
}
