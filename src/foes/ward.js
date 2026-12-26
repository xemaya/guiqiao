// 守: a statue on guard. Nothing marks it. But after every blow the stones of its body settle at another angle, and the line between them is open
import { damp, PI, sign } from '../util.js';
import { M } from '../batch.js';
import { chord, gapOf, joint } from '../gap.js';
import { rubble } from '../rubble.js';
import { Brute } from './brute.js'; // he strikes the way the big man does

// need: how many times his line has to be cut
const N = {
  hp: 999,
  need: 3,
  w: 50,
  h: 234,
  dmg: 22,
  sp: 150,
  want: 190,
  cast: 'ding',
  step: 6.4,
  bob: 5,
  fig: { lamp: 34, hip: 108 },
};
const PALE = [1, 0.93, 0.78, 1],
  GOLD = [1, 0.76, 0.34, 1];
const TURNS = [0, 0.48, -0.48, 0.2, 0.48, -0.3];
export class Ward extends Brute {
  static is = { name: '石像', rank: '精英' };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.k = 0;
    this.vis = 0;
    this.gap = gapOf(this, 0, 0, 0, 100);
    this.line();
  }

  line() {
    const a = TURNS[this.k % TURNS.length],
      [x, y, l] = chord(this.x, this.y + 118, a, this.x - 60, this.y + 6, this.x + 60, this.y + 232);
    Object.assign(this.gap, { x, y, a, len: l });
  }

  onHit(a) {
    const g = this.g;
    g.sfx('qing', 0);
    g.fx.spark(this.x - a.dir * 40, this.cy, a.dir > 0 ? PI : 0, 9, PALE, 700, 0.9);
    this.rig.squash(0.6);
    this.vis = 1.4;
    g.alarm(this);
    if (!this.told) {
      this.told = 1;
      g.popAt(this.x, this.y + 290, '砍不动', { size: 5, color: '#f6f1e4', glow: '0 0 14px #000', life: 800 });
    }
    g.stop(0.03);
    return false;
  }

  onThread(p) {
    this.vis = 1.6;
    this.g.sfx('qing', 2 + p.seams.filter((s) => s.gap && s.gap.src === this).length);
    this.rig.flash = 0.04;
    this.k++;
    if (this.awake && this.st !== 'hit') {
      this.stun = 0.5;
      this.to('hurt');
    }
  }

  onPass(p, a) {
    this.marks.length = 0;
    return true;
  }

  onCut(n, lines, ins, gold, L = []) {
    const k = L.filter((s) => s.gap && s.gap.src === this).length;
    this.marks.length = 0;
    if (!k) {
      this.g.sfx('qing', 0);
      this.vis = 1.6;
      return false;
    }
    return this.lose(k + (gold ? 1 : 0));
  }

  crush() {
    this.lose(1);
    return false;
  }

  lose(k) {
    const g = this.g;
    this.need -= k;
    this.rig.flash = 0.1;
    if (this.need <= 0) {
      const y = this.y;
      this.kill(
        [
          [this.x, y + 70, 0.1],
          [this.x, y + 150, -0.12],
          [this.x, y + 110, PI / 2],
          [this.x - 30, y + 190, 0.8],
          [this.x + 24, y + 40, -0.7],
        ],
        sign(this.x - g.player.x),
        0.5,
        true,
      );
      g.sfx('beng');
      g.shake(16, 0, -12);
      rubble(g, this.x, y + 110, 7);
      return true;
    }
    g.sfx('jie', 3 - this.need);
    rubble(g, this.x, this.y + 130, 2);
    this.stun = 1.5;
    this.to('hurt');
    this.vx = 0;
    return false;
  }

  onParry(p, fine) {
    this.rig.squash(1.5);
    this.stun = fine ? 1.5 : 0.8;
    this.to('hurt');
    this.vis = 1.6;
  }

  open() {}
  dead() {
    super.dead();
  }

  begin(d) {
    const up = this.g.player.y - this.y;
    const m = up > 150 && d < 260 ? 'antiair' : this.lastMove === 'slam' ? 'sweep' : 'slam';
    this.lastMove = m;
    this[m](d);
    this.turned = 0;
  }

  update(dt) {
    super.update(dt);
    if (this.gone) return;
    if (this.st === 'rest' && !this.turned) {
      this.turned = 1;
      this.k++;
      this.vis = 2;
    }
    this.vis = Math.max(0, this.vis - dt);
    this.line();
    this.show = damp(this.show || 0, this.vis > 0 ? 1 : 0.25, 6, dt);
  }

  overlay(b) {
    super.overlay(b);
    const p = this.g.player,
      held = p.seams.some((s) => s.gap && s.gap.src === this);
    joint(b, this.gap, Math.abs(p.x - this.x) < 520 ? 1 : 0, this.show, held, this.t, this.g.env.ink);
    for (let i = 0; i < 3; i++)
      b.quad(
        this.x + (i - 1) * 22,
        this.y + 282,
        9,
        9,
        PI / 4,
        i < this.need ? GOLD : [0.2, 0.18, 0.15, 0.8],
        M.GLOW,
        i < this.need ? 1 : 0,
      );
  }
}
