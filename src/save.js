// What the browser remembers: where she is (the game) and what has been found (the book). Dreams are remembered by name, never by number.
const GAME = 'guiqiao.v1',
  BOOK = 'guiqiao.book';
export const ALL = -1; // told to the end. Any other number: so many lines of it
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
  const numbered = typeof o.reach === 'number';
  if (numbered) o.reach = (four ? FOUR : THREE)[o.reach];
  // Four-dream builds already used chapter ids before combat records
  // existed. A present record, even {}, takes precedence over inference.
  if ((numbered || o.id || o.done) && !('combat' in o) && (o.reach === 'kun' || o.reach === 'paper')) {
    o.combat = { heavy: true, ...(o.reach === 'paper' && { butterfly: true }) };
  }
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
  constructor(temporary = false) {
    this.temporary = temporary;
    this.game = temporary ? {} : named(read(GAME));
    this.book = { runs: 0, seen: {}, last: null, ...sorted({ slips: {}, ...(temporary ? {} : read(BOOK)) }) };
  }

  // game: id x y where she stands, wings, reach = the furthest dream, learnt, stat of this dream, sum of the ones before, done,
  //   from = the dream she has come out of, while she rests in the courtyard, told = what she has been told tonight (beats.js)
  put(game) {
    this.game = game;
    if (!this.temporary) write(GAME, game);
  }

  keep() {
    if (!this.temporary) write(BOOK, this.book);
  }

  told(id) {
    return this.game.told && this.game.told[id];
  }

  // Before the first white page of a night there is no save of it yet, and the one of the night before stays as it is
  tell(id, n) {
    if (this.told(id) === n) return;
    this.game.told = { ...this.game.told, [id]: n };
    if (!this.temporary && this.game.id) write(GAME, this.game);
  }

  // the two washed-out characters at the head of every old letter can be read from now on: 第四章, after 罔两
  get named() {
    return !!this.book.named;
  }

  name() {
    this.book.named = 1;
    this.keep();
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
