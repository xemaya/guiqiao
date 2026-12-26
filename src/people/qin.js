// 瞎眼琴师: an old man with a cloth over his eyes, the 琴 across his knees. For a hundred years one string has been gone, and one note with it.
// Poses: sit (he listens), play.
import { hex } from '../util.js';
import { M } from '../batch.js';
import { Person, tone } from './person.js';

const ROBE = hex(0xa8947c),
  FOLD = hex(0x5e4c40),
  SASH = hex(0x4f6a66),
  SKIN = hex(0xcfa582),
  GREY = hex(0xb9b4aa),
  CLOTH = hex(0xf0ebdc),
  LACQ = hex(0x4a1a12),
  TOP = hex(0x8a3a22),
  GOLD = hex(0xd8a850),
  SILK = [0.95, 0.9, 0.75, 1];
// the tune: which string, and when. The last but one is the note that is missing
const TUNE = [
    [0, 1],
    [0.42, 3],
    [0.84, 4],
    [1.5, 6],
    [2.1, 5],
    [2.52, 4],
    [3.15, 8, 1],
    [3.9, 6],
  ],
  ROUND = 7.4;

export class Qin extends Person {
  constructor(g, o) {
    super(g, 'qin', { gap: 0.1, seat: 192, ...o });
    this.whole = false; // the string is back
    this.plays = true;
    this.from = 0; // when this round began
    this.hum = [0, 0, 0, 0, 0, 0, 0];
    this.hand = 0;
    this.ear = 1000; // how far one hears him
    Object.assign(this, o);
  }

  // from the beginning, now
  again() {
    this.from = this.t;
  }

  act(dt) {
    const g = this.g,
      now = this.t - this.from,
      was = now - dt,
      off = Math.abs(g.player.x - this.x),
      near = g.mode === 'play' && !g.talk.on && off < this.ear;
    this.pose = this.plays ? 'play' : 'sit';
    for (let i = 0; i < 7; i++) this.hum[i] = Math.max(0, this.hum[i] - dt * 1.1);
    if (this.plays)
      for (const [s, k, lost] of TUNE)
        if (was < s && now >= s) {
          this.hand = (k % 7) / 7;
          if (lost && !this.whole) continue;
          this.hum[k % 7] = 1;
          if (near) g.sfx('qin', { k, v: Math.max(0.16, 1 - off / 1100) });
          if (lost && near) g.fx.fly(this.x + this.f * 20, this.y + 74, { vy: 150, size: 11, life: 1.6, c: GOLD });
        }
    if (now > ROUND) this.from = this.t;
  }

  // the strings, on the painting as well: one of them is missing until she brings it
  over(b, at) {
    const a = this.alpha;
    for (let i = 0; i < 7; i++) {
      if (i === 1 && !this.whole) continue; // that one
      const y = this.painted ? 49.2 + i * 0.61 : 48 + i * 2,
        w = Math.sin(this.t * 60) * this.hum[i] * 1.8,
        h = this.hum[i];
      b.tube(
        [at(-92, y), at(0, y + w), at(96, y)],
        [0.3, 0.3 + h * 0.4, 0.3],
        tone(SILK, a * (0.55 + h * 0.45)),
        M.GLOW,
        h * 1.6,
        0,
      );
    }
  }

  sketch(b, at) {
    const a = this.alpha,
      br = Math.sin(this.t * 1.1) * 0.8,
      robe = tone(ROBE, a);
    b.shape(
      [
        at(-84, 0),
        at(-78, 14),
        at(-50, 28),
        at(-36, 54 + br),
        at(-28, 80 + br),
        at(-12, 91 + br),
        at(14, 91 + br),
        at(28, 78 + br),
        at(36, 52 + br),
        at(54, 26),
        at(82, 12),
        at(86, 0),
      ],
      robe,
      M.BODY,
      0.16,
      9,
      ...at(0, 36),
    );
    for (const [x0, x1, h] of [
      [-20, -58, 36],
      [0, -8, 30],
      [20, 58, 36],
    ])
      b.tube([at(x0, h + 4), at((x0 + x1) / 2, h * 0.5), at(x1, 3)], [0.8, 1.6, 0.6], tone(FOLD, a), M.BODY, 0, 0);
    b.tube([at(-33, 50 + br), at(0, 46 + br), at(33, 50 + br)], [4, 4.6, 4], tone(SASH, a), M.BODY, 0.02, 0);
    // the 琴
    b.shape(
      [at(-104, 40), at(-98, 53), at(-30, 57), at(60, 58), at(100, 54), at(108, 41), at(100, 33), at(-96, 32)],
      tone(LACQ, a),
      M.BODY,
      0.05,
      5,
    );
    b.shape(
      [at(-101, 43), at(-90, 60), at(-24, 63), at(56, 63), at(94, 60), at(104, 44), at(60, 41), at(-60, 41)],
      tone(TOP, a),
      M.BODY,
      0.05,
      4,
    );
    for (let i = 0; i < 6; i++) b.disc(...at(-70 + i * 26, 45), 1.6, tone(GOLD, a), M.BODY, 0.3, 7);
    this.over(b, at);
    // arms and hands
    const h = this.plays ? this.hand * 34 : 10,
      dip = this.plays ? Math.max(...this.hum) * 5 : 0;
    b.tube([at(-26, 80 + br), at(-44, 66), at(-40, 59)], [10, 10, 7], robe, M.BODY, 0.2);
    b.tube([at(26, 80 + br), at(46, 70), at(30 + h * 0.5, 63 - dip)], [10, 10, 7], robe, M.BODY, 0.2);
    b.disc(...at(-38, 57), 4.6, tone(SKIN, a), M.BODY, 0.02, 9);
    b.disc(...at(30 + h * 0.5, 60 - dip), 4.6, tone(SKIN, a), M.BODY, 0.02, 9);
    // the head: turned a little away, the way one listens
    const X = 3,
      Y = 112 + br;
    b.shape(
      [
        at(X - 16, Y - 10),
        at(X - 16, Y + 10),
        at(X - 6, Y + 19),
        at(X + 8, Y + 17),
        at(X + 14, Y + 6),
        at(X + 2, Y - 12),
      ],
      tone(GREY, a),
      M.BODY,
      0.02,
      5,
    );
    b.shape(
      [
        at(X - 8, Y + 11),
        at(X + 6, Y + 13),
        at(X + 14, Y + 5),
        at(X + 14, Y - 6),
        at(X + 6, Y - 17),
        at(X - 3, Y - 14),
        at(X - 9, Y - 4),
      ],
      tone(SKIN, a),
      M.BODY,
      0.04,
      4,
    );
    b.shape(
      [at(X + 1, Y - 11), at(X + 13, Y - 8), at(X + 10, Y - 26), at(X + 5, Y - 32), at(X + 1, Y - 22)],
      tone(GREY, a),
      M.BODY,
      0.02,
      3,
    ); // beard
    b.disc(...at(X - 5, Y + 22), 6.5, tone(GREY, a), M.BODY, 0.02, 10);
    b.tube([at(X - 17, Y + 2), at(X, Y + 5), at(X + 15, Y + 3)], [4.2, 4.6, 4], tone(CLOTH, a), M.BODY, 0.4);
    const s = Math.sin(this.t * 1.6) * 5;
    b.tube(
      [at(X - 16, Y + 2), at(X - 26, Y - 8 + s * 0.4), at(X - 34 + s * 0.5, Y - 24)],
      [2.6, 2.4, 1],
      tone(CLOTH, a),
      M.BODY,
      0.4,
    );
  }
}
