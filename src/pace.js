// A slow machine gets fewer pixels, never fewer frames. But only when fewer pixels help, and only for as long as it is slow:
// a browser saving power draws thirty frames whatever they cost, and a machine busy with something else will be free again.
const LOOK = 3, // seconds it watches before it makes up its mind
  SLOW = 1 / 46, // a frame longer than this is too long
  EASY = 1 / 55, // shorter than this there may be room for more
  STEP = 0.8, // what is left of each side of the picture after giving some up
  LEAST = 0.6, // below this nothing more is given up
  WAIT = 12; // seconds before it tries again; twice as long after every try that failed

export class Pace {
  constructor(r) {
    this.r = r; // whoever has .quality and .resize()
    this.t = this.n = 0;
    this.was = 0;
    this.trying = 0; // -1 it has just given pixels up, 1 it has just taken some back
    this.rest = 0;
    this.wait = WAIT;
  }

  step(real) {
    this.rest -= real;
    this.t += real;
    this.n++;
    if (this.t < LOOK) return;
    const frame = this.t / this.n,
      q = this.r.quality,
      tried = this.trying;
    this.t = this.n = this.trying = 0;
    if (tried < 0 && frame > this.was * 0.92)
      this.failed(q / STEP); // it was not the pixels
    else if (tried > 0 && frame > SLOW) this.failed(q * STEP);
    else if (this.rest > 0) return;
    else if (frame > SLOW && q > LEAST) this.change(q * STEP, -1, frame);
    else if (frame < EASY && q < 1) this.change(q / STEP, 1, frame);
  }

  change(q, trying, frame) {
    this.trying = trying;
    this.was = frame;
    this.r.quality = q > 0.99 ? 1 : q;
    this.r.resize();
    if (trying > 0) this.rest = WAIT;
  }

  failed(q) {
    this.change(q, 0, 0);
    this.rest = this.wait;
    this.wait = Math.min(this.wait * 2, 600);
  }
}
