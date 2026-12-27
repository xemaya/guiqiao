// The lantern people. The colour of the lamp is the state of the mind: amber dreams, red has seen you.
// A blade that glints white can be turned by a cut (J). One that glints red cannot: go through it (K) or be elsewhere.
//
// This is what all of them share. Each one is a file of its own: his numbers N, the numbers of his blows, and the blows.
//   N      hp, w and h (half his width, his height), dmg (what a blow costs her), sp (speed), want (how far from her he likes to stand),
//          far (he fights from this far, at any height), heavy (cannot be thrown), cast (whose sheet he is painted on), fig (his lamp and where his hips are)
//          as (he has no paintings of his own yet: whose he wears), tint (in what colour), poses (and which of them stands for which of his)
//   blows  wind (the sign before it), time (the blow), rest (the opening after it), in seconds; red (cannot be turned); lead (the flash comes this long before it, 0.34 if not said)
//          push (how fast he comes with it), add (damage on top of dmg), wave (damage of the wave along the ground)
//   static is = { name, rank, moves: { method: [what the move is called, 白 红 弹 地] } }: nothing in the game reads it, the sandbox (tools/try) lists him by it
import { fighter, paint } from './gesture.js';
import { clamp, damp, PI, rnd, sign, pick } from '../util.js';
import { M, STRIDE } from '../batch.js';
import { Foe, RED } from './foe.js';

const COMMON = { cast: 'foes', notice: 'wind', step: 6.4, bob: 5 }; // the pose he is startled into, how fast he steps and how much he bobs
const STEP = { distance: 360, time: 0.2 };
const FOOT = new Set(['spear', 'ji', 'fan', 'bow', 'she', 'nu', 'hook', 'chop']);

export class Soldier extends Foe {
  constructor(g, o) {
    super(g, { ...COMMON, ...o });
    this.rig = fighter(this, this.cast, this.as || this.kind, { lamp: 32, hip: 78, first: 'sleep', ...this.fig });
    if (this.tint) this.rig.tint = this.tint;
    if (this.poses) {
      const F = this.rig.frame;
      this.rig.frame = (n = this.rig.fr) => F.call(this.rig, this.poses[n] || n);
    }
    this.walk = rnd(6);
    this.f = o.f || -1;
    this.pat = o.pat || 0;
    this.bare = false;
    this.rig.update(0.001, this.x, this.y, this.f, 'sleep');
  }

  // from the front, a cut does nothing
  get shielded() {
    return false;
  }
  onHit(a) {
    const g = this.g,
      front = Math.sign(-a.dir) === this.f,
      asleep = !this.awake;
    if (this.shielded && front && !a.pierce) {
      g.sfx('clang');
      g.fx.spark(this.x + this.f * 70, this.cy + 10, a.dir > 0 ? PI : 0, 9);
      this.vx = a.dir * 220;
      this.rig.squash(-2);
      if (a.heavy || ++this.guarded >= 4) {
        this.guarded = 0;
        this.open(1.1);
        g.popAt(this.x, this.y + this.h + 40, '破', { size: 7, color: '#ffe3ae', glow: '0 0 20px #d03a10', life: 600 });
      }
      g.stop(0.04);
      return false;
    }
    let d = a.dmg;
    if (asleep) {
      d = this.heavy ? d * 4 : 999;
      g.stealthHit(this);
    } else if (this.heavy && !a.pierce) d *= this.stun > 0 ? 1.1 : 0.6;
    this.hp -= d;
    this.rig.flash = 0.07;
    this.rig.squash(this.heavy ? 1.4 : 3.4);
    g.sfx(a.heavy ? 'hitBig' : 'hit');
    g.fx.spark(this.x - a.dir * 8, this.cy + rnd(-20, 26), a.dir > 0 ? 0.3 : PI - 0.3, a.heavy ? 16 : 8);
    g.fx.burst(this.x, this.cy, a.heavy ? 130 : 84, [1, 0.62, 0.3, 1], 0.55, 0.11);
    g.alarm(this);
    if (this.hp <= 0) {
      this.kill(
        [[this.x, this.cy + rnd(-20, 25), a.dir > 0 ? rnd(-0.7, 0.5) : PI - rnd(-0.7, 0.5)]],
        a.dir,
        a.heavy || a.launch ? 1.4 : 1,
      );
      return true;
    }
    if (!asleep) this.crack(a.heavy ? 2 : 1);
    if (!this.heavy) {
      // Two quick ground cuts drive a foot soldier out of the third.
      // A parry, a launch and a punish during recovery still buy a full combo.
      const light =
          !g.lesson &&
          FOOT.has(this.kind) &&
          this.ground &&
          a.from === g.player &&
          !a.heavy &&
          !a.launch &&
          (a.move === 'a1' || a.move === 'a2' || a.move === 'a3'),
        slip = light && this.st === 'hurt' && this.pressed && this.t < 0.36;
      this.pressed = light && this.st !== 'hurt' && this.st !== 'rest';
      this.f = -a.dir;
      this.stun = a.launch ? 0.75 : 0.42;
      this.to('hurt');
      this.vx = a.push ?? 0;
      if (slip) this.breakAway(a.dir);
      if (a.lift && (a.launch || !this.ground)) {
        this.vy = a.lift;
        this.ground = false;
      }
    } else if (this.st !== 'wind' && this.st !== 'hit' && this.st !== 'hurt') this.vx = (a.push ?? 0) * 0.2;
    return true;
  }

  breakAway(dir) {
    const g = this.g,
      [lo, hi] = g.bounds(this);
    // Up close slip past her, further out slide back. No invulnerability,
    // and never step off a ledge just to escape a light string.
    const first = Math.abs(this.x - g.player.x) < 120 ? -dir : dir;
    for (const s of [first, -first]) {
      const x = this.x + s * STEP.distance;
      if (x < lo + 20 || x > hi - 20 || g.block(this.x, x, this.y, this.w) !== null) continue;
      if (
        !g.level.plats.some(
          (p) => !p.off && p.y === this.y && p.x0 <= Math.min(this.x, x) && p.x1 >= Math.max(this.x, x),
        )
      )
        continue;
      this.to('sidestep');
      this.stun = STEP.time;
      this.vx = (s * STEP.distance) / STEP.time;
      this.cool = 0;
      g.fx.dust(this.x, this.y, 5, -s);
      return;
    }
  }

  open(t) {
    this.stun = t;
    this.to('hurt');
    this.vx = -this.f * 160;
  }

  // her blade met mine
  onParry(p, fine) {
    const dir = sign(this.x - p.x);
    this.rig.flash = 0.05;
    this.rig.squash(3);
    if (this.heavy) {
      this.hp -= 14;
      if (fine) {
        this.stun = 1.6;
        this.to('hurt');
      }
    } else {
      this.stun = fine ? 1.15 : 0.5;
      this.to('hurt');
      this.f = -dir;
      this.vx = dir * (fine ? 420 : 260);
    }
  }

  // struck by n seams when the blade goes home
  onCut(n, lines, inHull, gold) {
    const g = this.g,
      asleep = !this.awake;
    let d = 24 * n + (inHull ? 30 : 0) + gold * 16 + 15 * this.spend();
    if (asleep) d = this.heavy ? 100 * n : 999;
    else d = Math.round(d * g.combat.cutScale);
    this.hp -= d;
    this.marks.length = 0;
    this.rig.flash = 0.1;
    if (this.hp <= 0) {
      this.kill(lines, sign(this.x - g.player.x), 0.55, true);
      return true;
    }
    this.pressed = false;
    this.stun = this.heavy ? (n > 1 ? 1.6 : 0.9) : 0.9;
    this.to('hurt');
    this.vx = 0;
    if (!this.heavy) {
      this.vy = 320;
      this.ground = false;
    }
    g.fx.spark(this.x, this.cy, PI / 2, 18, [0.6, 0.95, 1, 1], 900, 3);
    return false;
  }

  kill(lines, dir, pw, clean) {
    this.gone = true;
    this.g.slay(this, lines, dir, pw, clean);
  }

  dead() {
    if (!this.gone) {
      this.gone = true;
      this.g.slay(this, [[this.x, this.cy, 0.4]], 1, 1);
    }
  }

  crush(src, a, dir) {
    if (this.heavy && this.hp > 200) {
      this.hp -= 200;
      this.stun = 1.8;
      this.to('hurt');
      this.rig.flash = 0.1;
      this.g.sfx('hitBig');
      return false;
    }
    this.kill(
      [
        [this.x, this.cy + rnd(-20, 20), a],
        [this.x, this.cy, a + 1.3],
      ],
      dir,
      1.1,
      false,
    );
    return true;
  }

  onLand(v) {
    if (this.fell) {
      this.fell = 0;
      this.g.landed(this);
      return;
    }
    if (this.act && this.act.land && this.st === 'hit') this.act.land();
    if (v < -500) {
      this.g.fx.dust(this.x, this.y, 6, 0);
      this.rig.squash(-4);
    }
    this.vx *= 0.3;
  }

  // Let the next weapon be seen when the player is backed up against a
  // seal. Only yield ground after impact, never during a tell or a combo.
  makeRoom(d) {
    const g = this.g;
    if (!g.arena || g.lesson || this.then || !this.ground || d > 145) return 0;
    const [l, r] = g.arena.lock,
      p = g.player;
    const side = p.x < l + 135 ? 1 : p.x > r - 135 ? -1 : 0;
    if (
      !side ||
      !g.foes.some(
        (e) =>
          e !== this &&
          e.awake &&
          !e.gone &&
          !e.lamp &&
          !e.boss &&
          Math.abs(e.x - p.x) < 265 &&
          Math.abs(e.y - this.y) < 115,
      )
    )
      return 0;
    const x = this.x + side * 75;
    return g.level.plats.some((q) => !q.off && q.y === this.y && x >= q.x0 && x <= q.x1) ? side : 0;
  }

  inView() {
    const { r, cam } = this.g;
    return Math.abs(this.x - cam.x) < r.halfW / cam.zoom - 36 && Math.abs(this.cy - cam.y) < r.halfH / cam.zoom - 12;
  }

  ready(d) {
    const g = this.g,
      p = g.player;
    return (
      this.cool <= 0 &&
      !p.dead &&
      p.ctl &&
      !g.talk.on &&
      !g.seq &&
      this.inView() &&
      d < (this.far || this.want + 260) &&
      (this.far || Math.abs(p.y - this.y) < 240)
    );
  }

  update(dt) {
    this.base(dt);
    const g = this.g,
      p = g.player,
      r = this.rig,
      dx = p.x - this.x,
      d = Math.abs(dx),
      B = this.heavy;
    let q = 'sleep',
      m = null,
      k = 22;
    this.cool -= dt;
    r.air = !this.ground;
    r.lampOff = this.st === 'hurt' && Math.sin(this.t * 40) > 0.2;
    if (r.move && r.done) r.stop();
    if (this.st === 'calm') {
      r.still = false;
      if (this.pat) {
        const go = this.home + Math.sin(g.t * 0.45 + this.home) * this.pat,
          v = clamp((go - this.x) * 3, -70, 70);
        this.vx = v;
        if (Math.abs(v) > 14) this.f = sign(v);
      } else this.vx = 0;
      this.see(dt);
      m = { r: Math.sin(this.t * 1.1 + this.home) * 0.03, k: Math.sin(this.t * 0.9 + this.home) * 0.02 };
    } else if (this.st === 'notice') {
      this.vx = 0;
      this.f = sign(dx || 1);
      q = this.notice;
      m = { y: 26 * Math.sin(clamp(this.t / 0.3) * PI), r: 0.06 };
      if (this.t > 0 && !this.called) {
        this.called = 1;
        g.sfx('alert');
        g.fx.burst(r.j.head[0], r.j.head[1], 110, RED, 2, 0.3);
        g.popAt(r.j.head[0], r.j.head[1] + 70, '醒', { size: 5, color: '#ff6a4a', glow: '0 0 14px #000', life: 500 });
        r.squash(5);
      }
      if (this.t > 0.45) this.to('fight');
    } else if (this.st === 'sidestep') {
      if (r.move) r.stop();
      [q, m] = this.stroll(dt);
      this.stun -= dt;
      if (this.stun <= 0) {
        this.vx = 0;
        this.to('fight');
      }
    } else if (this.st === 'hurt') {
      this.stun -= dt;
      if (this.ground) this.vx = damp(this.vx, 0, 9, dt);
      else if (p.atk && p.atk.air && this.vy < 0) this.vy = damp(this.vy, -60, 12, dt);
      if (r.move) r.stop();
      q = 'hurt';
      m = B
        ? { r: Math.sin(this.t * 7) * 0.02 }
        : { r: this.ground ? Math.sin(this.t * 16) * 0.03 : clamp(this.vy * 0.0003, -0.3, 0.3) };
      k = 40;
      if (this.stun <= 0 && this.ground) {
        this.to('fight');
        this.cool = Math.max(this.cool, g.lesson ? 0.3 : 0.09);
        this.pressed = false;
      }
    } else if (this.st === 'fight') {
      this.stun = 0;
      this.f = sign(dx || 1);
      const want = this.want,
        mine = g.token(this),
        back = !mine && d < 128 ? this.makeRoom(d) : 0,
        room = g.r.halfW / g.cam.zoom + this.f * (p.x - g.cam.x) - 100,
        gap = g.lesson
          ? mine && this.cool < 0.35
            ? want
            : want + 120 + (this.slot || 0) * 80
          : // The +24 stand-off below must not strand a waiting axe
            // just beyond its reach when the front line never steps away.
            Math.min(want + (mine ? 0 : this.slot * 86), Math.max(100, room), (this.meleeRange || Infinity) - 30);
      let v = 0;
      if (d > gap + 24) v = this.f * (!g.lesson && d > gap + 110 ? 1.55 : 1);
      else if (back) v = back * 1.08;
      else if (d < gap - 60 && !B) v = -this.f * 0.6;
      this.vx = damp(this.vx, v * this.sp, 7, dt);
      [q, m] = this.stroll(dt);
      if (
        this.cool <= 0 &&
        mine &&
        d < (this.far || want + 260) &&
        (Math.abs(p.y - this.y) < 240 || this.far) &&
        !p.dead
      )
        this.begin(d);
    } else if (this.st === 'wind') {
      const a = this.act;
      this.vx = damp(this.vx, 0, 12, dt);
      a.aim && a.aim(dt);
      if (!this.glinted && a.melee) g.combat.prepare(this, a.wind - this.t, a.lead, a.point);
      if (!this.glinted && this.t > a.wind - (a.lead || 0.34)) {
        this.glinted = 1;
        this.glint(a.red);
      }
      if (this.t >= a.wind) {
        this.to('hit');
        this.hits = 0;
        this.fired = 0;
        if (a.hit) r.play('h', a.hit);
        a.go && a.go();
      }
    } else if (this.st === 'hit') {
      const a = this.act;
      a.tick && a.tick(dt);
      if (this.t >= a.time && (this.ground || this.t > 2)) this.to('rest');
    } else if (this.st === 'rest') {
      const back = this.t > Math.max(0.16, this.act.rest - 0.32) ? this.makeRoom(d) : 0;
      if (back && r.move) r.stop();
      this.vx = damp(this.vx, back * this.sp * 1.35, back ? 13 : 9, dt);
      if (!r.move) [q, m] = this.stroll(dt);
      if (this.t >= this.act.rest) {
        // The authored recovery is the punish window. Do not add a second
        // full recovery on top of it.
        this.cool = g.lesson ? rnd(0.45, 1.2) : rnd(0.03, 0.15);
        this.to('fight');
      }
    }
    this.fallTo(dt);
    r.update(dt, this.x, this.y, this.f, q, m, k);
  }

  stroll(dt) {
    const s = clamp(Math.abs(this.vx) / this.sp, 0, 1.4);
    this.walk += dt * this.step * s;
    const i = Math.floor(this.walk) & 1,
      u = this.walk % 1,
      back = this.vx * this.f < 0 ? -1 : 1;
    return [
      s > 0.12 ? 'walk' + i : 'walk0',
      { y: Math.sin(u * PI) * this.bob * Math.min(1, s * 2), r: -0.03 * s * back + Math.sin(this.t * 2) * 0.01 },
    ];
  }

  hitbox(dx, dy, w, h, dmg = this.dmg) {
    if (this.hits) return null;
    const q = this.strike([this.x + this.f * dx, this.y + dy, w, h], dmg, this.act.red);
    if (q) this.hits = 1;
    return q;
  }

  arc(x, y, rin, rout, o = {}) {
    const f = this.f,
      a0 = o.a0 === undefined ? 2 : o.a0,
      a1 = o.a1 === undefined ? -0.9 : o.a1;
    this.g.fx.slash({
      x: this.x + f * x,
      y: this.y + y,
      a0: f > 0 ? a0 : PI - a0,
      a1: f > 0 ? a1 : PI - a1,
      sq: o.sq || 1,
      rin,
      rout,
      c: this.act.red ? [1, 0.25, 0.1, 1] : [1, 0.82, 0.6, 1],
      life: o.life || 0.24,
    });
  }

  // Opt in at the actual close-range move. A pale light at the hand that
  // launches a projectile must not become an early parry instruction.
  melee(n, a) {
    this.do(n, a);
    this.act.melee = true;
  }

  // one blow. n: its numbers, from the table at the head of the file; a: what it looks like and what it does
  do(n, a) {
    this.act = { ...n, ...a };
    this.to('wind');
    this.glinted = 0;
    this.hits = 0;
    this.rig.play('w', a.w);
  }

  // which of his blows make sense from here: d away, she stands `up` higher. Never the same one twice if there is another
  may(d, up) {
    return this.moves.filter((m) => m !== this.lastMove);
  }

  begin(d) {
    const L = this.may(d, this.g.player.y - this.y),
      m = pick(L.length ? L : [this.lastMove]);
    this.lastMove = m;
    this[m](d);
  }

  draw(b) {
    this.own.reset();
    this.glow(this.own);
    paint(this, this.own);
    const n = this.own.n * STRIDE;
    b.d.set(this.own.d.subarray(0, n), b.n * STRIDE);
    b.n += this.own.n;
  }

  overlay(b) {
    this.ring(b);
    if (!this.awake && this.aware > 0.05) {
      const h = this.rig.j.head;
      for (let i = 0; i < 3; i++)
        if (this.aware > i / 3)
          b.quad(h[0] + (i - 1) * 13, h[1] + 48 * this.rig.S, 7, 7, 0.78, [1, 0.35, 0.1, 1], M.GLOW, 1.2);
    }
  }
}
