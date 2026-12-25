// One table for the single-blade rules. All durations are world seconds unless noted.
// Gauge values use a full bar of 100. Bosses keep their own native poise units.
export const TUNE = {
  health: 100,
  qi: 100,
  vitalityStep: 10,
  breathStep: 10,
  trailSlots: 4,
  dash: 25,
  breathDelay: 0.45,
  regen: 22,
  travelRegen: 50,
  strike: 3,
  finisher: 5,
  parry: 6,
  precise: 15,
  reflect: 12,
  guardWindow: 0.2,
  preciseWindow: 0.12,
  guardRest: 0.42,
  follow: 0.1,
  chargeMin: 0.12,
  chargeFull: 0.48,
  heavy: 36,
  charged: 78,
  breakBonus: 192,
  poise: { a1: 4, a2: 4, a3: 6, a4: 10, up: 4, j1: 4, j2: 6, j3: 10, slam: 4, charged: 2 },
  blade: { light: 4, placed: 16, foil: 4, precise: 20, return: 10, exposed: 116 },
  guardedCut: 0.4,
  pillarStep: 0.05,
  focus: { max: 100, parry: 20, reflect: 15, red: 20, chain: 6, placed: 10, weak: 20 },
  // The performance is timed in real seconds, independent of slow motion.
  ultimate: {
    guarded: 0.04,
    broken: 0.1,
    pressure: 40,
    normal: 76,
    // Three slow crossings, 0.25s to sheathe, then the original half-second release.
    strokes: [
      { start: 0, end: 0.45, rate: 0.86, volume: 0.44 },
      { start: 0.6, end: 1.1, rate: 0.8, volume: 0.48 },
      { start: 1.25, end: 1.8, rate: 0.72, volume: 0.54 },
    ],
    click: 2.05,
    duration: 2.55,
  },
};

// Public predicate for the jade shell and temporary combat pillars.
export const isChargedStrike = (a) => !!(a?.committed && a.charged && !a.reflected);
export const isBroken = (b) => b?.st === 'stun' && !b.off && !b.over;
export const sealCount = (bits) => (bits & 63).toString(2).split('1').length - 1;
export const maxRank = 6;
export const rank = (n) => (Number.isSafeInteger(n) ? Math.max(0, Math.min(n, maxRank)) : 0);
export const progress = (raw) => ({
  vitality: rank(raw?.vitality),
  breath: rank(raw?.breath),
  pillars: Number.isSafeInteger(raw?.pillars) && raw.pillars >= 0 && raw.pillars <= 63 ? raw.pillars : 0,
  heavy: raw?.heavy === true,
  butterfly: raw?.butterfly === true,
});

// Old saves have no seven-chapter markers. Only the four existing maps need these fallbacks.
// A new chapter that supplies a number uses the actual lesson flags in the save.
export function skills(dream, record) {
  const old = dream.chapter == null;
  return {
    heavy: record.heavy || (old && ['ding', 'kun', 'paper'].includes(dream.id)),
    butterfly: record.butterfly || (old && ['kun', 'paper'].includes(dream.id)),
  };
}
