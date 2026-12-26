// How hard the game is, and how it gives way when she keeps losing. Nothing outside this file decides any of it.
// How she moves and cuts is in player.js (T, HIT). What each foe and each boss can do is at the head of his own file (N).
export const EASE = {
  flask: 3, // bottles she carries
  heal: 45, // what one gives back
  low: 46, // with less life than this the bottle key is shown,
  told: 4, // until she has drunk this many times
  kill: 3, // life a foe gives back when her sheathed blade cuts it down
  ringed: 6, // the same, inside a closed ring
  fall: 12, // falling out of the world
  brew: true, // every time a boss changes, a bottle comes down
  // each time she loses to the same boss:
  thinner: 0.08, // he comes back with this much less life,
  thinnest: 0.4, // until this much is gone
  seep: 0.12, // this much more of every blow gets through what guards him (bosses/guard.js),
  steady: 3, // after three defeats, even a linked slash gets the full guard window
  spare: 2, // and she carries one bottle more, up to this many
  nap: { first: 1.9, then: 1.1, last: 0.6 }, // seconds she sleeps before she wakes again. Long the first two times, short after the fourth
};

export const bossLife = (lost) => 1 - Math.min(EASE.thinnest, lost * EASE.thinner);
export const flasks = (lost) => EASE.flask + Math.min(EASE.spare, lost);
export const nap = (boss, lost) => (boss && lost < 3 ? EASE.nap.first : lost > 4 ? EASE.nap.last : EASE.nap.then);
