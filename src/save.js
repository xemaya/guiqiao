// What the browser remembers: where she is (the game) and what has been found (the book). Dreams are remembered by name, never by number.
const GAME = 'guiqiao.v1',
  BOOK = 'guiqiao.book';
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || '{}');
  } catch {
    return {};
  }
};

const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* private window: play on, just do not remember */
  }
};

// ---- saves written before dreams had names in them. First there were three, then 庖丁 was put in after the first
const THREE = ['four', 'kun', 'paper'],
  FOUR = ['four', 'ding', 'kun', 'paper'],
  SLIPS = { four: 0, kun: 3, paper: 6, ding: 9 };
function named(g) {
  const { four, ...o } = g;
  if (typeof o.reach === 'number') o.reach = (four ? FOUR : THREE)[o.reach];
  return o;
}

function sorted(b) {
  if (typeof b.slips === 'number') {
    const n = b.slips;
    b.slips = {};
    for (const id in SLIPS) b.slips[id] = (n >> SLIPS[id]) & 7;
  }
  return b;
}

export class Save {
  constructor() {
    this.game = named(read(GAME));
    this.book = { runs: 0, seen: {}, last: null, ...sorted({ slips: {}, ...read(BOOK) }) };
  }

  // game: id x y where she stands, wings, reach = the furthest dream, learnt, stat of this dream, sum of the ones before, done
  put(game) {
    this.game = game;
    write(GAME, game);
  }

  keep() {
    write(BOOK, this.book);
  }

  hasSlip(dream, i) {
    return !!(this.book.slips[dream] & (1 << i));
  }

  findSlip(dream, i) {
    this.book.slips[dream] |= 1 << i;
    this.keep();
  }

  get anySlip() {
    return Object.values(this.book.slips).some(Boolean);
  }
}
