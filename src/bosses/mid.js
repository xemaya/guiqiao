// What the small ones on the way have in common: one fight without ages, painted with the lantern people's sheets, and a road that goes on behind them.
// His own file brings: N, the moves, *think() (what comes next), *wakes() and *leaves() (what he does before and after), and stands(): the pose he has when nothing is played.
import { fighter, paint } from '../foes/gesture.js';
import { clamp, damp, sign } from '../util.js';
import { STRIDE } from '../batch.js';
import { Guarded } from './guard.js';
import { blot } from './blot.js';

export class Mid extends Guarded {
  constructor(g, o, N) {
    super(g, { hp: N.hp, need: N.need, w: N.w, h: N.h, name: N.name, ...o }, N.guard);
    this.script = (g.dream.words.mid || {})[this.k] || {};
    this.rig = fighter(this, N.cast, N.as, { hip: 100, lamp: 40, first: 'sleep', ...N.fig });
    if (N.tint) this.rig.tint = N.tint;
    this.sub = N.sub;
    this.stage = [o.lock[0], o.lock[1]];
    this.mid = (o.lock[0] + o.lock[1]) / 2;
    this.f = -1;
    this.st = 'intro';
    this.fr = 'sleep';
    this.walk = 0;
    this.last = '';
    this.rig.update(0.001, this.x, this.y, -1, 'sleep');
    this.run(this.enter());
  }

  *enter() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    p.vx = 0;
    g.cam.look = [(this.x + p.x) / 2, 0.55];
    yield 0.5;
    yield* this.wakes();
    if (!g.tries) yield* this.talk(this.script.in);
    g.ui.chapter(this.name, this.sub, 2000);
    yield 0.5;
    g.cam.look = null;
    p.ctl = true;
    this.st = 'fight';
    this.next(0.4);
  }

  next(w = 0.6) {
    this.halt();
    this.st = 'fight';
    this.move = null;
    this.run(this.think(w));
  }

  // he turns to her and keeps his distance: from a to b
  pace(a, b, v) {
    this.to_('walk');
    this.tick = (dt) => {
      const dx = this.g.player.x - this.x,
        d = Math.abs(dx);
      this.f = sign(dx || 1);
      this.vx = damp(this.vx, d > b ? this.f * v : d < a ? -this.f * v * 0.8 : 0, 5, dt);
    };
  }

  glintJaw(red) {
    const [x, y] = this.rig.j.tip;
    if (red) blot(this.g, x, y);
    this.flashTip(red);
  }

  still() {
    this.tick = null;
    this.vx = 0;
  }

  // what he was in the middle of is over
  onBreak() {
    this.move = null;
    this.mark = null;
    this.fly = 0;
    this.ground = this.y <= 2;
    this.rig.stop();
  }

  finish() {
    if (this.over) return;
    const g = this.g;
    this.over = true;
    this.halt();
    this.onBreak();
    this.st = 'end';
    this.hp = 0;
    this.vx = 0;
    for (const h of g.haz) h.gone = 1;
    g.haz = [];
    g.waves = [];
    g.hintNow = null;
    g.slow = 1.2;
    g.stop(0.2);
    g.shake(16);
    g.sfx('gong');
    this.run(this.leave());
  }

  *leave() {
    const g = this.g,
      p = g.player;
    p.ctl = false;
    this.to_('hurt', null, 12);
    g.cam.look = [(this.x + p.x) / 2, 0.6];
    yield 1.2;
    this.f = sign(p.x - this.x || 1);
    p.f = -this.f;
    this.to_('sleep', null, 7);
    yield 0.6;
    yield* this.talk(this.script.out);
    yield* this.leaves();
    g.cam.look = null;
    p.ctl = true;
    this.st = 'gone';
    g.stage.passed(this);
  }

  *wakes() {}
  *leaves() {}

  // he is on his feet again
  up() {
    this.recover();
    this.next(this.G?.rally ?? 0.3);
  }

  update(dt) {
    const r = this.rig;
    this.base(dt);
    r.air = !this.ground || !!this.fly;
    if (this.st === 'intro' || this.over) r.heat = damp(r.heat, this.lit ? 1 : 0, 6, dt);
    if (this.st === 'stun') {
      this.stunT -= dt;
      this.vx = damp(this.vx, 0, 8, dt);
      if (this.off) this.to_('walk0', { r: 0.15 + Math.sin(this.t * 18) * 0.02, x: -10 }, 26);
      else this.to_('hurt', { r: Math.sin(this.t * 7) * 0.015 }, 26);
      if (this.stunT <= 0) this.off ? this.next(0.3) : this.up();
    } else this.drive(dt);
    if (r.move && r.done) r.stop();
    this.x = clamp(this.x, this.stage[0] + 60, this.stage[1] - 60);
    if (!this.fly && this.st !== 'gone') this.fallTo(dt, this.ground ? 0 : 2400); // he stays where he is: the next arena is not his
    const s = clamp(Math.abs(this.vx) / 190, 0, 1.3);
    let fr = this.fr,
      m = this.mod;
    if (fr === 'walk') {
      this.walk += dt * 3.2 * s;
      const back = this.vx * this.f < 0 ? -1 : 1;
      fr = s > 0.15 ? 'walk' + (Math.floor(this.walk) & 1) : 'walk0';
      m = { y: Math.sin((this.walk % 1) * Math.PI) * 7 * Math.min(1, s * 2), r: -0.03 * s * back };
    }
    r.lampOff = this.dark;
    r.update(dt, this.x, this.y, this.f, fr, m, this.pk);
  }

  back(o) {} // drawn behind him, and cut with him

  draw(b) {
    const o = this.own;
    o.reset();
    this.back(o);
    this.glow(o);
    paint(this, o);
    this.front?.(o);
    b.d.set(o.d.subarray(0, o.n * STRIDE), b.n * STRIDE);
    b.n += o.n;
  }

  overlay(b) {
    if (this.over) return;
    this.ring(b);
    this.pips(b);
  }
}
