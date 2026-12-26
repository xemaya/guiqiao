// 隐几先生: a man in white under the great tree, one arm on a low table, a clay pot on his knees. His eyes stay shut.
// Two light, one heavy: that is how he beats the pot.
// Poses: sit0 the stick is up, sit1 it is down.
import { clamp, damp, hex } from '../util.js';
import { M } from '../batch.js';
import { Person, tone } from './person.js';

const ROBE = hex(0xe9ece2),
  FOLD = hex(0xa9b2ac),
  SKIN = hex(0xe0c4a8),
  HAIR = hex(0x22242a),
  CLAY = hex(0x7a5138),
  DARK = hex(0x2b1c14),
  WOOD = hex(0x5a3a26),
  LEAF = hex(0xb8902c);
const BEAT = [
    [0, 0.6],
    [0.46, 0.6],
    [0.92, 1],
  ], // [second, how hard]
  ROUND = 4.6; // and then he lets it ring

export class Yin extends Person {
  constructor(g, o) {
    super(g, 'yin', { pose: 'sit0', gap: 0.09, seat: 206, ...o });
    this.k = 0; // the stick is down
    this.beat = 0; // next strike, counted across rounds
    this.loud = 1; // 0: he only holds it
  }

  act(dt) {
    const g = this.g,
      [s, v] = BEAT[this.beat % BEAT.length],
      due = Math.floor(this.beat / BEAT.length) * ROUND + s;
    // The first strike is at zero, including on the first frame of a new round.
    if (dt > 0 && this.t >= due) {
      this.beat++;
      if (this.loud) {
        this.k = v;
        if (g.mode === 'play' && !g.talk.on && Math.abs(g.player.x - this.x) < 900) g.sfx('pot', v);
      }
    }
    this.k = damp(this.k, 0, 7, dt);
    this.pose = this.k > 0.3 ? 'sit1' : 'sit0';
  }

  paint(b) {
    // On contact only one hand and one beater should be visible.
    this.rig.clean = true;
    super.paint(b);
  }

  sketch(b, at) {
    const a = this.alpha,
      br = Math.sin(this.t * 1.3) * 0.9, // he breathes
      robe = tone(ROBE, a),
      fold = tone(FOLD, a);
    // the robe, spread on the ground
    b.shape(
      [
        at(-92, 0),
        at(-84, 12),
        at(-58, 26),
        at(-40, 50 + br),
        at(-32, 78 + br),
        at(-16, 91 + br),
        at(12, 91 + br),
        at(28, 80 + br),
        at(38, 52 + br),
        at(62, 28),
        at(88, 10),
        at(94, 0),
      ],
      robe,
      M.BODY,
      0.1,
      9,
      ...at(0, 36),
    );
    for (const [x0, x1, h] of [
      [-22, -66, 40],
      [-8, -30, 34],
      [14, 34, 34],
      [24, 70, 38],
    ])
      b.tube([at(x0, h + 6), at((x0 + x1) / 2, h * 0.5), at(x1, 3)], [0.8, 1.6, 0.6], fold, M.BODY, 0, 0);
    b.tube([at(-14, 88 + br), at(0, 66 + br), at(4, 46)], [1.6, 2, 1.4], fold, M.BODY, 0, 0);
    // the pot, and the hand with the stick
    const px = 26,
      py = 34;
    b.shape(
      [
        at(px - 24, py + 15),
        at(px + 24, py + 15),
        at(px + 22, py),
        at(px + 13, py - 13),
        at(px - 13, py - 13),
        at(px - 22, py),
      ],
      tone(CLAY, a),
      M.BODY,
      0.03,
      7,
    );
    b.shape(ring(at, px, py + 15, 24, 5.5), tone(DARK, a), M.BODY, 0, 2);
    const up = (1 - clamp(this.k)) * 20,
      hx = px - 6,
      hy = py + 40 + up * 0.5;
    b.tube([at(26, 80 + br), at(40, 62 + br), at(hx + 6, hy)], [11, 12, 9], robe, M.BODY, 0.1);
    b.tube([at(hx + 3, hy + 1), at(px + 6, py + 17 + up)], [2.2, 1.6], tone(WOOD, a), M.BODY, 0);
    b.disc(...at(hx + 5, hy - 1), 5, tone(SKIN, a), M.BODY, 0.02, 9);
    // the other arm is on the table
    b.tube([at(-26, 80 + br), at(-52, 66), at(-80, 62)], [11, 11, 7], robe, M.BODY, 0.1);
    // the head, a little to one side
    const X = -5,
      Y = 113 + br;
    b.shape(
      [
        at(X - 17, Y - 22),
        at(X - 19, Y + 4),
        at(X - 12, Y + 18),
        at(X + 2, Y + 22),
        at(X + 14, Y + 15),
        at(X + 15, Y + 3),
        at(X - 2, Y - 18),
      ],
      tone(HAIR, a),
      M.BODY,
      0.02,
      5,
    );
    b.shape(
      [
        at(X - 8, Y + 9),
        at(X + 4, Y + 13),
        at(X + 14, Y + 7),
        at(X + 15, Y - 4),
        at(X + 9, Y - 15),
        at(X + 1, Y - 17),
        at(X - 7, Y - 8),
      ],
      tone(SKIN, a),
      M.BODY,
      0.08,
      4,
    );
    b.disc(...at(X - 5, Y + 26), 7.5, tone(HAIR, a), M.BODY, 0.02, 10);
    b.tube([at(X - 15, Y + 27), at(X + 6, Y + 25)], [1.1, 1.1], tone(WOOD, a), M.BODY, 0.1);
    b.tube([at(X + 6, Y - 1), at(X + 13, Y - 1.6)], [0.9, 0.7], tone(HAIR, a), M.BODY, 0, 0); // shut
    // a leaf that came down on him, and is still there
    b.quad(...at(X + 4, Y + 21), 17, 13, 0.5, tone(LEAF, a), M.PETAL, 0.15, 0.4);
  }
}

// a flat circle, seen from a little above
const ring = (at, x, y, rx, ry, n = 14) =>
  Array.from({ length: n }, (_, i) => at(x + Math.cos((i / n) * 6.283) * rx, y + Math.sin((i / n) * 6.283) * ry));
