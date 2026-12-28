// 薪尽火传 and 物化归鞘: what comes of it, whichever she chose. Both are played by the people themselves, on the same page.
import { E, lerp, rnd, sign, smooth } from '../../util.js';
import { Figure } from '../../figure.js';
import { CYAN } from '../../player.js';
import { Depart } from './flight.js';
import { lapel } from '../../people/wick.js';
import { HERE, THERE } from './half.js';
import { Stride } from './stride.js';
import { paperDetail } from './detail.js';
import { knocks } from '../../drawings/knocks.js';
import { Again, bowl, fish, Gourd, Kept, ling, Lone, Rain, seat } from './things.js';
import { BANK, BREAK, FAR, SEAT, WATER } from './place.js';

const TICK = 0.008;

// a figure falls to pieces of ink, and is gone. draw(batch): how it is drawn
export function falls(g, draw, x, y, blue = 0) {
  const departure = g.beats.put(new Depart(g, draw, x, y, blue));
  if (blue) g.scn.flock = departure;
  else {
    // Release ink from the silhouette, with a little upward drift. Starting
    // every fleck over his face hid the instant he opened his hands.
    const first = g.fx.p.length;
    g.fx.ink(x, y, 12, 185);
    for (let i = first; i < g.fx.p.length; ++i) {
      const q = g.fx.p[i];
      q.x += q.vx * 0.29;
      q.y += q.vy * 0.32 - 24;
      q.vy += 78;
      q.size *= 0.37;
      q.grow = 0.64;
      q.c = [0.14, 0.13, 0.16, 0.51];
    }
  }
}

export class Ends {
  // S: the beats; page, wick, zhu: what is there already
  constructor(S, o) {
    Object.assign(this, { S, g: S.g, p: S.g.player, words: S.g.dream.words, ...o });
    this.again = S.put(new Again(this.g, SEAT));
    this.lone = S.put(new Lone(this.g));
  }

  // ---- what both of them need
  // she walks there; nobody else moves her
  *goes(x, v = 250, frame) {
    const p = this.p;
    this.g.scn.stride = new Stride(p, x);
    for (let n = 0; Math.abs(p.x - x) > 7 && n < 900; n++) {
      const d = x - p.x;
      p.f = sign(d);
      if (frame) frame(Math.abs(d));
      p.vx = sign(d) * Math.min(v, Math.abs(d) * 5 + 50);
      yield TICK;
    }
    p.vx = 0;
    this.g.scn.stride = null;
  }

  // she keeps this pose until free()
  pose(q) {
    const p = this.p;
    p.to('flourish');
    p.rig.play('fl', q);
    p.atk = { t0: 99, t1: 0, next: 99, end: 99 };
  }

  free() {
    const p = this.p;
    p.atk = null;
    p.rig.stop();
    p.to('idle');
  }

  *tell(L, who) {
    const g = this.g;
    if (this.S.mute) return;
    g.talk.start(L, who);
    while (g.talk.on) yield 0.03;
    g.ui.show(false);
    yield 0.2;
  }

  // the picture goes from a to b in T seconds. each(u): what goes with it
  *pan(a, b, T, up = 0, each) {
    const g = this.g;
    for (let t = 0; t < T; t += TICK) {
      const u = E.io(t / T);
      g.cam.look = [lerp(a, b, u), 1, up];
      if (each) each(t / T, u);
      yield TICK;
    }
    g.cam.look = [b, 1, up];
  }

  *writes(how, x) {
    const g = this.g,
      [a, b] = this.words.after[how];
    if (this.S.mute) return;
    const w = [g.words.write(a, x, { p: 1, size: 50, top: 478, pace: 0.22, col: [0.01, 0.01, 0.015] })];
    yield 3.6;
    // side by side they would push one another off the paper
    const q = g.words.write(b, x - 5000, {
      p: 1,
      size: 27,
      top: 330,
      pace: 0.09,
      quiet: true,
      col: [0.01, 0.01, 0.015],
    });
    q.x = x - 250;
    w.push(q);
    yield 4.4;
    for (const v of w) v.out = 1;
    yield 0.5;
  }

  begin() {
    const { g, p, page } = this;
    p.ctl = false;
    p.vx = 0;
    p.inv = 99;
    g.hintNow = null;
    g.ui.show(false);
    g.arena = null;
    page.shake = 0.2;
    // Until the last handoff the player may still be holding the hilt.
    if (this.S.mute) return;
    page.walk = {
      take(b) {
        if (page.holdingThrough) page.posture(b,null);
        else if (page.scene.stride) page.scene.stride.draw(b);
        else p.draw(b);
      },
    };
    page.scene.grip = page.walk;
  }

  // ---- K. Her own seam lies across the break, and somebody has to hold it
  *stays(him) {
    const { g, p, page, wick, zhu, S } = this;
    this.begin();
    if (S.mute) return;
    // Walk into position from the hilt before the old crossing. Changing
    // sides in the choice itself never moves her or starts a dash.
    yield* this.goes(THERE, 480);
    const d = sign(BREAK - p.x || 1),
      x0 = p.x,
      x1 = BREAK + d * 210;
    p.f = d;
    g.sfx('dash');
    this.pose([[9, 'dash', {}, {}]]);
    for (let t = 0; t < 0.16; t += TICK) {
      p.x = lerp(x0, x1, t / 0.16);
      yield TICK;
    }
    this.free();
    g.sfx('seam', 4);
    page.mark = page.seam();
    g.fx.spark(BREAK, 90, 0, 14, CYAN, 800, 3);
    g.stop(0.1);
    yield 0.3;
    g.sfx('snag');
    page.torn = 0.5;
    page.shake = 0.5;
    p.f = -d;
    yield 1.1;
    // he lets go, and looks at his hands
    him.free = 1;
    page.mouth.to = 0;
    him.fr = 'open';
    const pairZoom = Math.min(1.12, g.r.halfW / (1.12 * (Math.abs(p.x - SEAT) * 0.5 + 124)));
    g.cam.look = [(p.x + SEAT) * 0.5, 1, 5];
    g.cam.tz = pairZoom;
    yield 0.23;
    him.fr = 'release';
    yield 0.29;
    him.fr = 'last';
    const release = paperDetail(g, 'release', 1.08);
    yield 0.47;
    him.f = 1;
    yield 0.61;
    release.end();
    yield 0.5;
    yield* this.tell(this.words.said.alone, him);
    yield 0.5;
    him.leaves();
    g.sfx('wipe');
    falls(g, (o) => him.rig.draw(o), him.x, him.y + 90);
    yield 1.5;
    // and she sits down where he has sat
    yield* this.goes(SEAT + 20, 230, distance => {
      g.cam.look = [(p.x + SEAT) * 0.5, 1, -10];
      g.cam.tz = lerp(1.48, pairZoom, smooth(12, 548, distance));
    });
    p.f = -1;
    p.vx = 0;
    this.sits();
    page.changePose('stay');
    g.sfx('breath');
    yield 1.4;
    page.shake = 0;
    // over there it begins again
    this.again.x = SEAT - 380;
    this.again.to = 1;
    page.show('tai');
    page.hush = 1;
    const L = [-590, -380, -170].map((dx, i) =>
      S.put(
        new Kept(g, SEAT + dx, {
          cast: 'foes',
          n: i === 1 ? 'fan.guard' : 'fan.sleep',
          s: 0.86,
          f: i === 2 ? -1 : 1,
          to: 1,
          tint: [0.62, 0.56, 0.58, 1],
        }),
      ),
    );
    const seatedZoom = g.cam.tz;
    yield* this.pan(SEAT, SEAT - 380, 2.2, 30, t => {
      g.cam.tz = lerp(seatedZoom, 1, smooth(0, 0.76, t));
    });
    yield 1.6;
    g.sfx('silk');
    for (let t = 0; t < 1.6; t += TICK) {
      // Open the fans in succession. Only the middle dancer leaves the
      // boards, with the two others framing her turn.
      for (const [i, q] of L.entries()) {
        const s = t - i * 0.19;
        if (s < 0) continue;
        if (i === 1) {
          q.n = s < 0.22 ? 'fan.wind' : 'fan.whirl';
          const up = smooth(0.2, 0.6, s);
          q.y = 4 * 15 * up * (1 - up);
        } else q.n = s < 0.32 ? 'fan.guard' : 'fan.wind';
      }
      yield TICK;
    }
    yield 1.6;
    const rain = S.put(new Rain(g, SEAT - 1180, 118)),
      fu = S.put(new Kept(g, SEAT - 1310, { sketch: fish }));
    rain.to = fu.to = 1;
    yield* this.pan(SEAT - 380, SEAT - 1200, 2, 20);
    yield 0.9;
    rain.stop = 1;
    g.sfx('drip');
    yield 1.6;
    // what is left of the lamp goes a long way
    // The right edge is clamped by the camera at FAR + 60. She and the
    // flame must still be in the picture when the light becomes a person.
    const from = page.lapel || lapel(p),
      to = FAR - 230;
    yield* this.pan(SEAT - 1200, SEAT + 60, 1.7, 0);
    for (const q of [...L, fu, rain, this.again]) q.to = 0;
    g.sfx('lamp');
    wick.at = from.slice();
    yield* this.pan(SEAT + 60, FAR - 420, 3.6, 10, (u) => {
      const v = u * u * (3 - 2 * u);
      wick.at = [lerp(from[0], to, v), lerp(from[1], 124, v) + Math.sin(u * Math.PI) * (150 + Math.sin(u * 17) * 10)];
    });
    yield 0.8;
    g.sfx('lamp');
    g.fx.ring(wick.at[0], wick.at[1], 170, [1, 0.62, 0.24, 1], 0.7, 0.9);
    zhu.pale = 0;
    zhu.dist = 0;
    zhu.come(wick.at[0] + 34, 0, true);
    zhu.alpha = 0.05;
    wick.to = 0;
    yield 1.3;
    // and comes running back
    const start = zhu.x, beside = SEAT + 190;
    let said = 0;
    for (let t = 0; t < 3.2; t += TICK) {
      // Drive her destination. Her own velocity chooses the flying and
      // landing poses, with the cloth following the change in direction.
      const u = smooth(0, 2.25, t);
      zhu.come(lerp(start, beside, u), 124 * Math.sin(u * Math.PI));
      g.cam.look = [Math.max(SEAT + 60, zhu.x - 200), 1, 0];
      if (!said && t > 0.7) {
        said = 1;
        g.talk.road('zhu', this.words.said.comes[0][1]);
      }
      yield TICK;
    }
    zhu.come(beside, 0);
    yield 0.7;
    g.talk.hush();
    g.cam.tz = 1.56;
    g.cam.look = [SEAT + 74, 1, 8];
    // The blue seam is to her right. Place the question in the space
    // between them, even when the display is too narrow for a margin.
    zhu.side = -1;
    zhu.gap = 0.081;
    yield 1.5; // she sees the seam, and the hand
    yield* this.tell(this.words.said.sees, zhu);
    g.cam.tz = 1;
    g.cam.look = [SEAT + 60, 1, 0];
    yield 0.9;
    yield* this.writes('k', SEAT + 110);
    zhu.sits = true;
    zhu.come(SEAT + 116, 0);
    yield 2.2;
    // out of her sleeve
    const b = this.lone,
      // The top of 濠 is 106 units above the paper, not the top of its
      // transparent source rectangle.
      SIT = [BANK, 108];
    b.on = 1;
    page.scene.flight = b;
    g.sfx('wing', 1);
    page.scene.shore = 1;
    page.show('tai');
    const A = [page.crack.x + 15, page.crack.y + 4];
    let lx = A[0];
    for (let t = 0; t < 9; t += TICK) {
      const u = t / 9,
        v = u * u * (3 - 2 * u);
      b.progress = u;
      b.x = lerp(A[0], SIT[0], v);
      b.y = lerp(A[1], SIT[1], v) + Math.sin(u * Math.PI) * 170 + Math.sin(t * 2.3) * 22 * (1 - u);
      lx = b.x;
      g.cam.look = [lx, 1, 20];
      g.cam.tz = 1 + 0.53 * smooth(0.72, 0.98, u);
      yield TICK;
    }
    b.still = 1;
    b.progress = 1;
    yield 1.5;
    // a woman with a mask the colour of the moon, who remembers nothing
    const her = S.put(new Other(g, BANK + 104));
    g.sfx('wing', 3);
    for (let i = 0; i < 12; i++) g.fx.fly(her.x + rnd(-30, 30), rnd(30, 150), { c: CYAN, life: rnd(0.6, 1.4) });
    b.on = 0;
    her.on = 1;
    g.cam.tz = 1.86;
    g.cam.look = [BANK + 47, 1, -18];
    yield 3.4;
  }

  // she sits, and does not let go
  sits() {
    this.pose([[600, 'sh1', {}, {}]]);
    this.page.bear();
  }

  // ---- L. The blade goes home, by her hand and his leave
  *goesHome(him) {
    const { g, p, page, wick, S } = this;
    this.begin();
    if (S.mute) return;
    yield* this.goes(HERE, 160);
    p.f = 1;
    this.pose([
      [0.4, 'sh1', {}, { x: 4 }],
      [600, 'sh1', { x: 4 }, { x: 4 }],
    ]);
    page.changePose('reach');
    page.holdingThrough=false;
    g.cam.look = [SEAT - 60, 0.9];
    g.cam.tz = 1.16;
    yield 0.9;
    g.sfx('sheathSoft');
    for (let t = 0; t < 3.4; t += TICK) {
      page.mouth.out = lerp(17, 4, smooth(0, 3.4, t));
      page.shake = 0.8 * (1 - t / 3.4);
      if (t > 1.4 && !him.looks) {
        him.looks = 1;
        him.fr = 'bow'; // he looks up at her
        him.mod = null;
      }
      yield TICK;
    }
    yield 0.4;
    yield* this.tell(this.words.said.back, him);
    him.free = 1;
    him.mod = null;
    him.fr = 'open';
    yield 0.23;
    him.fr = 'release';
    const last = paperDetail(g, 'home', 1.2);
    yield 0.27;
    this.pose([[600, 'sh2', { sy: 0.97 }, {}]]);
    page.mouth.out = 0;
    page.torn = 0;
    page.pull = 0;
    page.shake = 0;
    page.crack.cut = 1;
    last.touch();
    g.sfx('click', 3);
    g.v.flash = 0.5;
    g.cam.tz = 1;
    page.show(null);
    yield 1.5;
    last.end();
    // one after the other, and nobody cries out
    const at = (i) => SEAT - 620 - i * 330,
      K = (i, o) => S.put(new Kept(g, at(i), o)),
      grey = [0.66, 0.65, 0.68, 1],
      place = K(0.32, { sketch: seat }),
      L = [
        K(0, { cast: 'boss', n: 'actor.kneel', s: 0.9, f: -1, tint: [0.72, 0.6, 0.62, 1] }),
        K(1, { cast: 'last', n: 'jade.itch0', s: 0.86, tint: grey }),
        K(2, { cast: 'last', n: 'cook.wipe', s: 0.86, tint: grey }),
        K(3.3, { sketch: fish }),
        K(4.4, { cast: 'last', n: 'kite.land', s: 0.91, tint: grey }),
        K(5.3, { cast: 'people', n: 'qin.sit', s: 1, f: -1, tint: grey }),
        K(6.4, { cast: 'last', n: 'end.line', s: 1, tint: grey }),
        K(7.3, { sketch: ling, y: 20 }),
        K(8.1, { cast: 'last', n: 'li.sit', s: 1, tint: grey, after: bowl }),
        K(9, { cast: 'last', n: 'ying.down', s: 0.94, tint: [0.64, 0.65, 0.73, 1] }),
      ];
    for (const q of [place, ...L]) q.to = 1;
    yield* this.pan(SEAT - 60, at(0), 2.2, 10);
    yield 1;
    place.fly = 1; // somebody has come to sit beside him
    g.sfx('wing', 1);
    yield 1.7;
    place.out = 1;
    L[0].go();
    let x = at(0);
    for (const [i, q] of L.entries()) {
      if (!i) continue;
      const to = q.x;
      yield* this.pan(x, to, i > 5 ? 0.75 : 0.95, 10, (u) => {
        if (i === 8) q.turned = smooth(0.47, 1, u);
        if (i === 9) q.reflection = smooth(0.1, 0.98, u);
      });
      x = to;
      if (i === 1) q.n = 'jade.itch1';
      if (i === 2) q.n = 'cook.home';
      if (i === 5) {
        g.sfx('qin', { k: 3, v: 1 });
        q.n = 'qin.play';
      }
      if (i === 7) for (let t = 0; t < 0.6; t += TICK) (q.spin = t * 10.5), yield TICK;
      if (i === 8) {
        q.turned = 1;
        g.sfx('wood');
      }
      yield i > 5 ? 0.35 : 0.55;
      q.go(i === 6 ? 5 : 8);
    }
    yield 0.8;
    // Follow the last departing butterfly back to him across the empty page.
    const guide = this.lone;
    page.scene.flight = guide;
    guide.on = guide.returning = 1;
    yield* this.pan(x, SEAT - 40, 2.6, 0, (u, eased) => {
      guide.progress = u;
      guide.x = lerp(x, SEAT - 40, eased);
      guide.y = 96 + Math.sin(Math.PI * u) * 125 + Math.sin(u * 13) * 14;
    });
    guide.on = 0;
    him.fr = 'rest';
    him.mod = null;
    yield 0.9;
    him.leaves();
    falls(g, (o) => him.rig.draw(o), him.x, him.y + 80, 0);
    for (let i = 0; i < 9; i++)
      g.fx.fly(him.x + rnd(-30, 30), rnd(40, 140), {
        c: [0.3, 0.26, 0.42, 1],
        e: 0.1,
        vy: rnd(90, 300),
        life: rnd(2, 3.6),
      });
    yield 1.2;
    wick.to = 0;
    yield 1.2;
    this.free();
    page.mouth.to = 0;
    page.closed = true;
    page.changePose('rise');
    yield* this.writes('l', SEAT + 190);
    yield* this.morning(p);
  }

  // the paper goes, and it is only a brook
  *morning(p) {
    const { g, page, S } = this,
      gourd = S.put(new Gourd(g, SEAT + 1050, SEAT - 1500, WATER + 6));
    g.sfx('drip');
    for (let t = 0; t < 5; t += TICK) {
      page.scene.dawn = t / 5;
      if (t > 1.6) gourd.v = 210;
      if (t > 3 && !this.bird) {
        this.bird = 1;
        g.sfx('bird');
      }
      yield TICK;
    }
    page.scene.dawn = 1;
    g.sfx('splash');
    g.cam.look = [SEAT - 60, 1, 0];
    yield 3.4;
    // where she used to feel for it there is only a little warm wind
    const collar = paperDetail(g, 'empty-lapel', 1.5);
    yield 1.5;
    collar.end();
    yield* this.goes(SEAT + 60, 130);
    p.f = 1;
    g.cam.look = [SEAT + 200, 1, 10];
    g.sfx('bird');
    yield 3;
    yield* this.tell(this.words.said.dawn, { x: p.x + 300, w: 30 });
    yield 0.7;
    yield* knocks(g, null, true);
    falls(g, (b) => page.take(b), p.x, p.y + 80, 26);
    p.hide = true;
    g.sfx('flap');
    g.sfx('wing', 3);
    yield 3.6;
  }
}

// whoever has come out of it at the other end
export class Other {
  constructor(g, x) {
    Object.assign(this, { g, x, y: 0, t: 0, on: 0 });
    this.rig = new Figure('last', 'other');
    this.rig.update(0.001, x, 0, -1, 'idle');
  }

  update(dt) {
    if (!this.on) return;
    this.t += dt;
    this.rig.update(dt, this.x, 0, -1, this.t > 1.1 ? 'sip0' : 'idle', this.t > 1.1 ? { r: 0.03 } : null, 6);
  }

  draw(b) {
    if (this.on) this.rig.draw(b, Math.min(1, this.t * 2.4));
  }
}
