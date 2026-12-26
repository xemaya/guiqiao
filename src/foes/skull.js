// 髑髅: bones that got up. A seam goes in between the ribs and finds nothing.
// What it asks: the blade first (J), until it falls in a heap, and only then a seam across the heap and the sheath (K, L). Leave the heap alone and it gets up again.
import { clamp, damp, E, hash, PI, rnd, sign } from '../util.js';
import { M } from '../batch.js';
import { stamp, frameOf } from '../figure.js';
import { Sent } from '../hazards.js';
import { Soldier } from './soldier.js';

// lies: how long it lies in a heap; rises: how long it takes to stand up again
const N = {
  hp: 22,
  w: 26,
  h: 172,
  dmg: 13,
  sp: 230,
  want: 220,
  lies: 3,
  rises: 0.6,
  as: 'spear',
  fig: { lamp: 0 },
  tint: [0.86, 0.84, 0.76, 1],
};
const BLOW = {
  rake: { wind: 0.56, time: 0.62, rest: 0.8, push: [900, 900] }, // twice; turning either of them ends it
  toss: { wind: 0.62, time: 0.3, rest: 0.9, d: 10, v: 620 }, // its own head
};
const BONE = [0.86, 0.83, 0.74, 1],
  EDGE = [0.05, 0.045, 0.05, 1]; // on white paper white bones need an outline

export class Skull extends Soldier {
  static is = { name: '髑髅', moves: { rake: ['两爪', '白'], toss: ['扔头', '弹'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
  }

  get moves() {
    return ['rake', 'toss'];
  }

  may(d) {
    return d > 330 ? ['toss'] : super.may();
  }

  get heap() {
    return this.st === 'heap';
  }

  // asleep it is only bones, too
  get loose() {
    return this.heap || !this.awake;
  }

  onPass(p, a) {
    if (this.loose) return super.onPass(p, a);
    this.g.sfx('wood');
    this.g.fx.petals(this.x, this.cy, 4, BONE, 200, 0);
    this.refuse('空');
    return false;
  }

  onHit(a) {
    const g = this.g;
    if (this.heap) {
      g.sfx('wood');
      g.fx.petals(this.x, this.y + 30, 5, BONE, 260, 0);
      this.refuse('散', 120);
      return false;
    }
    if (this.st === 'rise') return false;
    this.hp -= this.awake ? a.dmg : 99;
    this.rig.flash = 0.07;
    this.rig.squash(3);
    this.vx = a.push;
    g.sfx(a.heavy ? 'hitBig' : 'hit');
    g.fx.spark(this.x - a.dir * 8, this.cy + rnd(-20, 26), a.dir > 0 ? 0.3 : PI - 0.3, a.heavy ? 16 : 8);
    g.alarm(this);
    if (this.hp <= 0) this.collapse(a.dir);
    else {
      this.stun = 0.4;
      this.to('hurt');
    }
    return true;
  }

  onParry(p) {
    this.collapse(sign(this.x - p.x || 1));
  }

  gotBack(q) {
    this.g.fx.spark(q.x, q.y, rnd(6), 14, BONE, 800, 2);
    this.collapse(sign(q.vx));
  }

  // a ring shuts on all of it; a single seam does not
  onCut(n, lines, ins, gold, L) {
    this.marks.length = 0;
    if (this.loose) {
      this.kill(lines, sign(this.x - this.g.player.x), 0.7, true);
      return true;
    }
    if (this.ringed) this.collapse(sign(this.x - this.g.player.x || 1));
    else this.refuse('空');
    return false;
  }

  crush(src, a, dir) {
    this.to('heap');
    return super.crush(src, a, dir);
  }

  collapse(dir) {
    const g = this.g;
    this.awake = true;
    this.hp = N.hp;
    this.fallen = dir;
    this.to('heap');
    this.vx = dir * 120;
    this.sd = rnd(99);
    this.cracks.length = 0;
    this.rig.stop();
    g.sfx('wood');
    g.sfx('hitBig');
    g.fx.dust(this.x, this.y, 10, 0);
    g.fx.petals(this.x, this.cy, 8, BONE, 380, 0);
  }

  rake() {
    const g = this.g;
    this.melee(BLOW.rake, {
      w: [[0.56, 'wind', { x: 0 }, { x: -22, k: -0.08 }]],
      hit: [
        [0.12, 'thrust', { sx: 1.24, x: 26 }, { x: 8 }],
        [0.2, 'wind', {}, { x: -10 }],
        [0.12, 'thrust', { sx: 1.28, x: 32 }, { x: 10 }],
        [0.5, 'thrust', { x: 10 }, {}],
      ],
      go: () => (this.n = -1),
      tick: (dt) => {
        const i = this.t < 0.34 ? 0 : 1,
          u = this.t - i * 0.34;
        if (i !== this.n) {
          this.n = i;
          this.hits = 0;
          this.f = sign(g.player.x - this.x || 1);
          this.vx = this.f * BLOW.rake.push[i];
          g.sfx('swing', 3);
        }
        if (!i && !this.fired) g.combat.prepare(this, 0.34 - this.t, 0.32);
        if (!i && this.t > 0.02 && !this.fired) {
          this.fired = 1;
          this.glint(false, 0.34 - this.t); // for the second one
        }
        this.vx = damp(this.vx, 0, 9, dt);
        if (u < 0.13) this.hitbox(100, 88, 96, 44);
      },
    });
  }

  toss() {
    const g = this.g;
    this.do(BLOW.toss, {
      w: [[0.6, 'wind', { x: 0 }, { x: -18, r: 0.12 }]],
      hit: [[0.3, 'slam', { sy: 1.1 }, {}]],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        const p = g.player,
          x = this.x + this.f * 40,
          y = this.y + 150,
          T = clamp(Math.abs(p.x - x) / BLOW.toss.v, 0.3, 0.9),
          G = 1500;
        this.head = true;
        g.sfx('swing', 2);
        g.haz.push(
          new Sent(this, x, y, (p.x - x) / T, (p.cy - y) / T + (G * T) / 2, BLOW.toss.d, {
            g: G,
            paint: (b, q) => this.skull(b, q.x, q.y, 1.25, q.t * 9 * -sign(q.vx), q.back),
          }),
        );
      },
    });
  }

  update(dt) {
    if (this.st !== 'heap' && this.st !== 'rise') return super.update(dt);
    this.base(dt);
    this.vx = damp(this.vx, 0, 6, dt);
    this.fallTo(dt);
    if (this.heap && this.t > N.lies) {
      this.to('rise');
      this.marks.length = 0;
      this.g.sfx('wood');
    } else if (this.st === 'rise' && this.t > N.rises) {
      this.to('fight');
      this.cool = 0.5;
    }
    this.rig.update(dt, this.x, this.y, this.f, 'walk0', { sy: 0.2 + 0.8 * E.io(clamp(this.t / N.rises)) });
  }

  // how much of it is lying about: 1 a heap, 0 standing
  get down() {
    return this.heap ? clamp(this.t * 6) : this.st === 'rise' ? 1 - E.io(clamp(this.t / N.rises)) : 0;
  }

  draw(b) {
    const k = this.down;
    this.own.reset();
    if (k < 1) this.rig.draw(this.own, 1 - k);
    if (k > 0) this.bones(this.own, k);
    const n = this.own.n * 12;
    b.d.set(this.own.d.subarray(0, n), b.n * 12);
    b.n += this.own.n;
  }

  repaint() {
    if (!this.heap) return super.repaint();
    this.own.reset();
    this.bones(this.own, 1);
  }

  // a heap: ribs and long bones anyhow, the head on top. It rattles before it gets up
  bones(b, k) {
    const late = this.heap ? clamp((this.t - N.lies + 0.9) / 0.9) : 0,
      j = Math.sin(this.t * 60) * 3 * late,
      s = this.sd || 1;
    for (let i = 0; i < 11; i++) {
      const h = hash(s + i),
        x = this.x + (h - 0.5) * 120 * k + j * (i & 1 ? 1 : -1),
        y = this.y + 8 + hash(s + i + 40) * 26 + (1 - k) * i * 14,
        a = (hash(s + i + 80) - 0.5) * 2.4,
        l = 20 + hash(s + i + 120) * 22,
        c = Math.cos(a) * l,
        n = Math.sin(a) * l * 0.5,
        P = [
          [x - c, y - n],
          [x, y + 3],
          [x + c, y + n],
        ];
      b.tube(P, [9, 6.4, 9], EDGE, M.GLOW, 0);
      b.tube(P, [6, 3.4, 6], BONE, M.BODY, 0.1);
    }
    this.skull(b, this.x + (this.fallen || 1) * 14 + j, this.y + 46 + late * 10, 1.35, 0.2 * (this.fallen || 1), false);
  }

  // what it has for a head
  skull(...a) {
    skull(...a);
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone || this.down === 1 || this.paintedHead) return;
    const h = this.rig.j.head;
    this.skull(b, h[0], h[1] + 4, 1.1, 0, false, this.f);
  }
}

// the head is one of the masks for now
function skull(b, x, y, s, r, back, f = 1) {
  const q = frameOf('foes', 'mask'),
    k = q.s * s,
    c = Math.cos(r),
    n = Math.sin(r),
    [, , w, h] = q.r;
  for (const [z, o] of [
    [1.16, { solid: EDGE }],
    [1, { tint: back ? [0.5, 0.95, 1, 1] : [1.1, 1.06, 0.95, 1] }],
  ])
    stamp(
      b,
      'foes',
      'mask',
      (px, py) => {
        const u = (px - w / 2) * k * z * f,
          v = (h / 2 - py) * k * 1.4 * z;
        return [x + u * c - v * n, y + u * n + v * c];
      },
      o,
    );
  b.glow(x, y, 40, back ? [0.35, 0.9, 1, 1] : [1, 0.25, 0.1, 1], back ? 0.9 : 0.28);
}
