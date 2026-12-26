// 蜩: what she cuts down first is only its shell. It has already slipped out behind her.
// What it asks: turn round and use the blade itself (J). Seams only ever find a shell, and it grows a new one each time;
// a ring leaves it nowhere to slip to, asleep or thrown off its feet it has no time to.
import { clamp, damp, PI, rnd, sign } from '../util.js';
import { Soldier } from './soldier.js';
import { PALE } from './foe.js';

const N = {
  hp: 40,
  w: 22,
  h: 160,
  dmg: 12,
  sp: 330,
  want: 200,
  cast: 'ding',
  as: 'hook',
  fig: { lamp: 26 },
  tint: [0.72, 0.95, 0.6, 1],
};
const BLOW = {
  scythe: { wind: 0.5, time: 0.34, rest: 0.6, push: 720 },
  back: { wind: 0.62, time: 0.34, rest: 1.1, push: 820 }, // out of the shell and behind her: the same cut, and a long breath after it
};
const HUSK = [0.86, 0.72, 0.42, 1];

export class Cicada extends Soldier {
  static is = { name: '蜩', moves: { scythe: ['镰', '白'], back: ['蜕后一镰', '白'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.shell = true;
  }

  get moves() {
    return ['scythe'];
  }

  may() {
    return ['scythe'];
  }

  onPass(p, a) {
    const st = this.st,
      t = this.t;
    super.onPass(p, a);
    if (st === 'wind' && this.awake && !this.shell) {
      this.st = st; // out of its shell nothing holds it up any more
      this.t = t;
    }
    return true;
  }

  onCut(n, lines, ins, gold) {
    this.held = this.ringed || !this.awake || (this.st === 'hurt' && this.stun > 0);
    if (!this.held) this.shell = true;
    const r = super.onCut(n, lines, ins, gold);
    this.held = false;
    return r && this.gone;
  }

  kill(lines, dir, pw, clean) {
    if (!this.shell || !this.awake || this.held || !this.slip(lines, dir)) super.kill(lines, dir, pw, clean);
  }

  crush(src, a, dir) {
    this.held = true;
    return super.crush(src, a, dir);
  }

  // where it may come out: behind her back, on ground, inside the fight
  behind() {
    const g = this.g,
      p = g.player,
      [a, b] = g.bounds();
    for (const s of [-p.f, p.f]) {
      const x = p.x + s * 170,
        y = g.level.floorAt(x, Math.max(p.y, this.y) + 40);
      if (x > a + 40 && x < b - 40 && y !== null && Math.abs(y - p.safeY) < 200 && g.block(p.x, x, y, this.w) === null)
        return [x, y];
    }
    return null;
  }

  slip(lines, dir) {
    const g = this.g,
      at = this.behind();
    if (!at) return false;
    // the shell stays where it was and falls to pieces
    const husk = { own: this.own, rig: this.rig, x: this.x, cy: this.cy, vx: this.vx, repaint: () => this.repaint() },
      n = g.stat.kills,
      t = this.rig.tint;
    this.rig.tint = HUSK;
    g.slay(husk, lines, dir, 0.7, true);
    g.stat.kills = n;
    this.rig.tint = t;
    g.popAt(this.x, this.y + this.h + 60, '空', { size: 8, color: '#ffe3ae', glow: '0 0 16px #000', life: 700 });
    this.shell = false;
    this.hp = 10;
    this.marks.length = 0;
    this.cracks.length = 0;
    [this.x, this.y] = at;
    this.vx = this.vy = 0;
    this.ground = true;
    this.stun = 0;
    this.rig.fresh = true;
    this.f = sign(g.player.x - this.x);
    g.fx.ink(this.x, this.cy, 8, 200);
    this.back();
    return true;
  }

  onHit(a) {
    this.held = !this.awake; // asleep it has no time to
    const r = super.onHit(a);
    this.held = false;
    return r;
  }

  scythe() {
    this.reap(BLOW.scythe);
  }

  back() {
    this.reap(BLOW.back);
  }

  reap(n) {
    const g = this.g;
    this.melee(n, {
      w: [
        [0.2, 'walk0', { sy: 1 }, { sy: 0.9, x: -6 }],
        [0.5, 'wind', { sy: 0.92 }, { x: -12, k: -0.06 }],
      ],
      hit: [
        [0.1, 'slash', { sx: 1.16, x: 20 }, { x: 8 }],
        [0.6, 'slash', { x: 8 }, {}],
      ],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        this.vx = this.f * n.push;
        g.sfx('swing', 2);
        this.arc(20, 84, 60, 160, { a0: -1.3, a1: 1.6 });
      },
      tick: (dt) => {
        this.vx = damp(this.vx, 0, 9, dt);
        if (this.t < 0.14) this.hitbox(88, 82, 88, 60);
      },
    });
  }

  onParry(p, fine) {
    super.onParry(p, fine);
    if (!this.shell) this.stun = Math.max(this.stun, 1.1); // nothing left between it and the blade
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone) return;
    // folded wings down its back: gold while the shell is whole, gone afterwards
    const f = -this.f,
      k = Math.sin(this.t * 24) * 0.04;
    if (this.shell)
      for (const i of [0, 1])
        b.quad(
          this.x + f * (20 + i * 8),
          this.y + 92,
          26,
          118,
          f * (0.22 + i * 0.14 + k),
          [1, 0.86, 0.5, 0.5],
          6,
          0.35,
          i,
        );
    else if (this.st === 'wind') b.glow(this.x, this.cy, 70, PALE, 0.35 * clamp(this.t / this.act.wind));
  }
}
