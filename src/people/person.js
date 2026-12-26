// Somebody who is there to be talked to. Nobody cuts them, nobody is cut by them.
// If cast.json has a sheet called `people` with a frame `<name>.<pose>` in it, that painting is used (Codex's are all in, docs/画单交接.md);
// for a pose without one they draw a stand-in of plain shapes and light (sketch), good enough to tell who it is.
import { damp } from '../util.js';
import { Figure, frameOf } from '../figure.js';
import { M } from '../batch.js';

export class Person {
  // o: x y where the feet are, f which way they look, pose, and for talk.js: gap how far the words keep away, side on which side they always stand
  constructor(g, name, o = {}) {
    this.g = g;
    this.name = name;
    this.sheet = 'people';
    this.x = 0;
    this.y = 0;
    this.f = -1;
    this.w = 34;
    this.t = 0;
    this.pose = 'sit';
    this.alpha = 1; // how much of them is there
    this.here = 1; // where alpha is going
    this.scale = 1;
    this.lift = 0; // off the ground, for whoever floats
    this.seat = 0; // how wide a shadow they sit in
    Object.assign(this, o);
    this.rig = null;
  }

  get painted() {
    return !!frameOf(this.sheet, `${this.name}.${this.pose}`);
  }

  update(dt) {
    this.t += dt;
    this.alpha = damp(this.alpha, this.here, 3, dt);
    this.act(dt);
    if (!this.painted) return;
    if (!this.rig) this.rig = new Figure(this.sheet, this.name, { first: this.pose, scale: this.scale });
    this.rig.update(dt, this.x, this.y + this.lift, this.f, this.pose, null, 10);
  }

  draw(b, x, hw) {
    if (this.alpha < 0.02 || (x !== undefined && Math.abs(this.x - x) > hw + 240)) return;
    this.light(b);
    const at = (u, v, s) => (s === undefined ? this.at(u, v) : [...this.at(u, v), s]);
    if (this.painted && this.rig) {
      if (this.seat) b.quad(this.x, this.y, this.seat, 13, 0, [0.035, 0.041, 0.041, 0.36 * this.alpha], M.INK, 0, 2);
      this.paint(b);
      this.over(b, at);
    } else this.sketch(b, at);
  }

  // a place on them: u forwards, v up
  at(u, v) {
    return [this.x + this.f * u * this.scale, this.y + v * this.scale];
  }

  paint(b) {
    this.rig.draw(b, this.alpha);
  }

  act(dt) {}
  light(b) {}
  sketch(b, at) {}
  over(b, at) {} // what moves on top of the painting
}

// a colour as one mixes it, for these stand-ins
export const tone = (c, a) => [c[0], c[1], c[2], a];
