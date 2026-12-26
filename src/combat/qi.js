import { clamp } from '../util.js';
import { TUNE as T } from './tuning.js';

// Qi is the only lock on a normal K. Returning a butterfly never restores qi.
// A required crossing has an explicit free route. Combat gaps still cost qi.
export function freeRoute(gap) {
  return !!gap && !!(gap.freeQi || gap.bearing || gap.src?.parting);
}

export function grant(p, amount) {
  const before = p.mp;
  p.mp = clamp(p.mp + amount, 0, p.maxMp);
  return p.mp - before;
}

export function spendDash(p, gap) {
  const cost = freeRoute(gap) ? 0 : T.dash;
  if (p.mp + 1e-6 < cost) {
    if (p.qiWarning <= 0) {
      p.g.ui.shortBreath();
      p.g.sfx('empty');
      p.qiWarning = 0.28;
    }
    return false;
  }
  p.dashCost = cost;
  if (cost) {
    p.mp = Math.max(0, p.mp - cost);
    p.breathDelay = T.breathDelay;
  }
  p.redPaid = false;
  p.goldDash = false;
  p.recentLine = null;
  return true;
}

export function inCombat(g, p) {
  return !!(
    (g.arena && !g.lesson) ||
    g.shots.some((s) => !s.back && !s.spent) ||
    g.foes.some((e) => e.awake && !e.over && !e.gone && !e.lamp && Math.abs(e.x - p.x) < 840)
  );
}

export function breathe(p, dt) {
  if (!p.ctl || p.dead || p.hide || p.g.seq || p.g.mode !== 'play' || p.g.talk.on || p.g.pro) return;
  p.qiWarning = Math.max(0, p.qiWarning - dt);
  if (p.st === 'dash' || p.st === 'sheath') return;
  const hold = Math.min(p.breathDelay, dt);
  p.breathDelay -= hold;
  if (hold >= dt || p.mp >= p.maxMp) return;
  grant(p, (dt - hold) * (inCombat(p.g, p) ? T.regen : T.travelRegen));
}

// A line holding two anchor points survives the ordinary timer. The room may release
// the support by setting gap.bearing to false. An explicit L still cuts it normally.
export const supporting = (s) => !!(s.gap?.bearing || s.gap?.src?.parting);
export const ordinary = (s) => !s.free && !s.gold && !s.gap;

export function keepSeam(p, seam) {
  const old = p.seams;
  if (ordinary(seam) && old.filter(ordinary).length >= T.trailSlots) {
    p.release(old.splice(old.findIndex(ordinary), 1)[0]);
  }
  if (old.length >= 9) {
    const i = old.findIndex((v) => !supporting(v));
    if (i < 0) return false;
    p.release(old.splice(i, 1)[0]);
  }
  old.push(seam);
  return true;
}
