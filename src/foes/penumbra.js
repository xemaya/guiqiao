// 罔两: the faint edge round a shadow. It never strikes while there is anybody to hide behind: it draws the fallen back again.
// What it asks: go through the others and cut this one first. When it goes, everybody it held up drops their arms.
import { clamp, damp, lerp, rnd, sign, PI } from '../util.js';
import { M } from '../batch.js';
import { Moth } from '../hazards.js';
import { Soldier } from './soldier.js';

// reach: how far its threads go; most: how many it holds; again: how long it takes to draw one back, and how often it can
const N = {
  hp: 24,
  w: 24,
  h: 170,
  dmg: 9,
  sp: 330,
  want: 480,
  far: 900,
  reach: 620,
  most: 4,
  again: 1.5,
  times: 2,
  as: 'bow',
  notice: 'up',
  tint: [0.5, 0.5, 0.56, 1],
};
const BLOW = {
  blot: { wind: 0.8, time: 0.3, rest: 1.2, red: 1, v: 520 }, // when it is alone: a moth of ink. A cut sends it back
};
const INK = [0.02, 0.018, 0.025, 1];

export class Penumbra extends Soldier {
  static is = { name: '罔两', moves: { blot: ['墨蛾', '弹'] } };

  constructor(g, o) {
    super(g, { ...N, ...o });
    this.links = [];
    this.lost = []; // the ones being drawn: { e, t }
  }

  get alone() {
    return !this.links.length && !this.lost.length;
  }

  // whom it can hold: not another one of its kind, not what has no body
  tie() {
    const g = this.g;
    for (const e of this.links)
      if (e.gone && (e.again || 0) < N.times) {
        this.lost.push({ e, t: 0 });
        g.sfx('brush');
      }
    this.links = g.foes
      .filter((e) => e !== this && !e.gone && !e.lamp && e.kind && e.kind !== this.kind && e.awake && !e.boss)
      .filter((e) => Math.abs(e.x - this.x) < N.reach)
      .slice(0, N.most);
  }

  // drawn again, thinner than before
  redraw(q) {
    const g = this.g,
      o = q.e,
      e = g.stage.spawn({ k: o.kind, x: o.x, y: Math.max(o.y, g.level.floorAt(o.x, o.y + 60) || 0), f: o.f }, true),
      G = g.groups.find((w) => w.live && w.live.includes(o));
    e.again = (o.again || 0) + 1;
    e.hp *= 0.6;
    if (G) G.live.push(e);
    g.sfx('brush');
    g.popAt(e.x, e.y + e.h + 60, '又', { size: 7, color: '#f6f1e4', glow: '0 0 14px #000', life: 600 });
  }

  kill(...a) {
    const g = this.g;
    super.kill(...a);
    for (const e of this.links)
      if (!e.gone && e.open) {
        e.open(e.heavy ? 1.4 : 1.1);
        g.fx.ink(e.x, e.cy, 6, 200);
      }
    this.links = [];
    this.lost = [];
  }

  // it keeps somebody between her and itself
  get shelter() {
    const p = this.g.player,
      s = this.links.length ? sign(this.links.reduce((a, e) => a + e.x - p.x, 0) || 1) : sign(this.x - p.x || 1),
      L = this.links.map((e) => (e.x - p.x) * s);
    return p.x + s * clamp(Math.max(200, ...L) + 170, 330, 560);
  }

  ready(d) {
    return this.alone && super.ready(d);
  }

  begin() {
    if (this.alone) this.blot();
  }

  blot() {
    const g = this.g;
    this.do(BLOW.blot, {
      w: [[0.8, 'up', {}, { x: -8, sy: 1.04 }]],
      hit: [[0.4, 'loose', { x: -10 }, {}]],
      aim: () => (this.f = sign(g.player.x - this.x || 1)),
      go: () => {
        const p = g.player,
          x = this.x + this.f * 50,
          y = this.y + 150;
        g.sfx('brush');
        g.haz.push(new Moth(x, y, Math.atan2(p.cy - y, p.x - x), BLOW.blot.v, this.dmg, this));
      },
    });
  }

  // its own moth has come back to it
  hurtBy(d) {
    if (this.gone) return;
    this.onHit({ dmg: d, push: 200 * -this.f, lift: 0, dir: -this.f, pierce: 1 });
  }

  update(dt) {
    super.update(dt);
    if (this.gone || !this.awake) return;
    if (this.st === 'fight') {
      const x = this.shelter,
        v = clamp((x - this.x) * 3, -this.sp, this.sp);
      this.vx = damp(this.vx, Math.abs(x - this.x) < 30 ? 0 : v, 8, dt);
    }
    this.tie();
    if (this.st !== 'hurt')
      this.lost = this.lost.filter((q) => {
        q.t += dt;
        if (q.t < N.again) return true;
        this.redraw(q);
        return false;
      });
  }

  stroll(dt) {
    return this.lost.length
      ? ['up', { r: Math.sin(this.t * 9) * 0.06, x: Math.sin(this.t * 7) * 5 }]
      : super.stroll(dt);
  }

  overlay(b) {
    super.overlay(b);
    if (this.gone) return;
    const h = this.rig.j.head,
      to = (x, y, w, a) => {
        const P = [],
          W = [];
        for (let i = 0; i <= 10; i++) {
          const u = i / 10;
          P.push([
            lerp(h[0], x, u) + Math.sin(this.t * 2 + u * 5) * 5 * Math.sin(u * PI),
            lerp(h[1], y, u) + Math.sin(u * PI) * 46 + Math.sin(this.t * 3 + u * 7) * 6 * Math.sin(u * PI),
          ]);
          W.push(w * (0.5 + 0.5 * Math.sin(u * PI)));
        }
        b.tube(
          P,
          W.map((v) => v + 2),
          [0.9, 0.88, 0.82, 0.35 * a],
          M.GLOW,
          0,
        );
        b.tube(P, W, [INK[0], INK[1], INK[2], a], M.GLOW, 0);
      };
    for (const e of this.links) if (e.rig) to(e.rig.j.head[0], e.rig.j.head[1], 2.4, 0.75);
    for (const q of this.lost) {
      const k = clamp(q.t / N.again),
        e = q.e;
      to(e.x + Math.sin(q.t * 22) * 26, e.y + 20 + k * e.h, 3.4, 0.95);
      e.rig.tint = [0.02, 0.02, 0.03, 1];
      e.rig.flash = 0;
      e.rig.stop();
      e.rig.update(1 / 60, e.x, Math.max(e.y, 0), e.f, 'walk0');
      e.rig.draw(b, 0.15 + 0.6 * k);
      if (Math.floor(q.t * 20) % 3 === 0) b.glow(e.x + rnd(-20, 20), e.y + k * e.h, 20, [1, 0.15, 0.08, 1], 0.3);
    }
  }
}
