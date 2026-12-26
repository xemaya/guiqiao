// 落碑, 取刀. The white page clears; a few blue butterflies come down on the broken stele, go over to the sword in the bank, and are a woman with a mask.
// She pushes the blade home: half an inch is missing. The player pushes: it is still missing. Not a word is said.
// The game never stands still for it: the first push is her own, the second comes by itself soon if nobody presses, and whoever wants to walk walks.
// It stands where pages.js has Dawn, and leaves the game as that one does.
import { clamp, lerp, smooth, damp } from '../../util.js';
import { CYAN } from '../../player.js';
import { STELE, SWORD } from './place.js';

const N = 6,
  CLEAR = [0.5, 3.2], // the page goes
  COME = [0.9, 3.3], // they arrive
  OVER = [4.5, 5.7], // from the stele to the sword
  FIRST = 0.8, // she tries by herself
  ASK = 0.6, // after that the key is shown
  AGAIN = 3, // and she does not wait longer than this
  TELL = { k: [['L'], '归鞘'] },
  TRY = [
    [0.07, 'sh1', {}, { r: 0.015 }],
    [0.17, 'sh2', { sx: 1.02, sy: 0.97 }, {}],
    [0.05, 'sh2', { x: 2 }, { x: -3 }], // it does not go in
    [0.16, 'sh1', { x: -3, r: -0.02 }, {}],
    [60, 'sh1', {}, {}],
  ];
const perch = (i) => [STELE - 34 + ((i * 29) % 74), 58 + ((i * 41) % 62)],
  hash = (i) => (((Math.sin(i * 91.7) * 43758.5) % 1) + 1) % 1;

export class Landing {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.st = 'white';
    this.n = 0; // how often she has tried
    this.k = 0; // light on the mouth of the sheath
    this.scn = g.scn.state || {};
    this.scn.swordTaken = false;
    g.cam.look = [SWORD + 60, 1];
    g.cam.tz = 1.6;
    g.cam.zoom = 1.6;
    g.cam.bx = undefined;
  }

  step(dt) {
    const g = this.g,
      t = (this.t += dt);
    this.k = damp(this.k, 0, 5, dt);
    if (this.st === 'white') {
      g.v.paper = 1 - smooth(...CLEAR, t);
      if (t > OVER[1]) this.born();
    } else if (this.st === 'sword') {
      if (!this.n) {
        if (t > FIRST) this.push();
      } else {
        g.hintNow = t > ASK ? TELL : null;
        if (t > AGAIN) this.push();
      }
    } else if (this.st === 'last' && t > 0.95) this.out();
  }

  born() {
    const g = this.g,
      p = g.player;
    this.st = 'sword';
    this.t = 0;
    this.scn.swordTaken = true;
    p.hide = false;
    p.f = 1;
    p.rig.fresh = true;
    this.pose([[60, 'sh1', {}, {}]]);
    p.mp = p.maxMp;
    g.v.paper = 0;
    g.v.flash = 0.35;
    g.sfx('wing', 3);
    g.sfx('shing');
    for (let i = 0; i < 10; i++)
      g.fx.fly(p.x + (hash(i) - 0.5) * 50, p.y + 40 + hash(i + 5) * 80, { c: CYAN, life: 0.8 + hash(i + 9) });
    g.fx.burst(p.x, p.y + 80, 150, CYAN, 0.3, 0.3);
  }

  pose(q) {
    const p = this.g.player;
    p.to('flourish');
    p.rig.play('fl', q);
    p.atk = { t0: 99, t1: 0, next: 99, end: 99 };
  }

  push() {
    const g = this.g;
    this.n++;
    this.t = 0;
    this.k = 1;
    this.pose(TRY);
    g.sfx('sheathSoft');
    g.after(0.24, () => g.sfx('wood'));
    g.after(0.24, () => g.shake(1.5));
    g.hintNow = null;
    if (this.n > 1) this.st = 'last';
  }

  // -> true: the key was meant for this
  key(k) {
    const up = this.st !== 'white';
    if (k === 'ok' || (up && ['l', 'r', 'jump', 'dash'].includes(k))) {
      this.scn.swordTaken = true;
      this.out();
    } else if (this.st === 'sword' && ['sheath', 'atk'].includes(k) && (!this.n || this.t > 0.3)) this.push();
    return true;
  }

  out() {
    const g = this.g,
      p = g.player;
    g.pro = null;
    g.v.paper = 0;
    g.cam.look = null;
    g.cam.tz = 1;
    g.hintNow = null;
    p.hide = false;
    p.ctl = true;
    p.atk = null;
    p.to('idle');
    g.ui.show(true);
    g.flow.announce();
    g.snd.music(g.dream.music);
    if (g.lesson) g.lesson.next();
  }

  draw(b) {
    const g = this.g,
      t = this.t;
    if (this.st !== 'white') {
      // the gold round the mouth of the sheath will not let the blade in
      const p = g.player;
      if (this.k > 0.02) b.glow(p.x + p.f * 26, p.y + 62, 60, [1, 0.74, 0.3, 1], 0.8 * this.k);
      return;
    }
    for (let i = 0; i < N; i++) {
      const late = i * 0.13,
        a = smooth(COME[0] + late, COME[1] + late * 0.6, t),
        z = smooth(OVER[0] + late * 0.7, OVER[1], t),
        [px, py] = perch(i),
        from = [STELE - 560 + i * 60, 330 + ((i * 67) % 120)];
      let x = lerp(from[0], px, a) + Math.sin(a * 9 + i * 2) * 46 * (1 - a),
        y = lerp(from[1], py, a) + Math.sin(a * 13 + i) * 30 * (1 - a);
      x = lerp(x, SWORD + (hash(i) - 0.5) * 20, z);
      y = lerp(y, 70 + (hash(i + 3) - 0.5) * 70, z) + Math.sin(z * Math.PI) * (50 + i * 9);
      const still = a > 0.98 && z < 0.02,
        beat = still ? 0.6 + Math.sin(t * 1.6 + i) * 0.5 : t * 11 + i * 1.7;
      if (a > 0.01)
        g.fx.butterfly(
          b,
          x,
          y,
          9.5 + (i % 3) * 1.6,
          beat,
          Math.sin(i * 3 + t * (still ? 0 : 2)) * 0.4,
          CYAN,
          clamp(a * 3),
        );
    }
  }
}
