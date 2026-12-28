// The ones who hold a dream together: what they share. Each of them has a file in bosses/.
// Their blades keep the rule of the whole game: a pale glint can be turned with a cut (J), a red one has to be passed (K) or avoided.
import { PI, rnd, sign } from './util.js';
import { STRIDE } from './batch.js';
import { Foe } from './foes/foe.js';
import { bladeCut, bladeHit, pressure } from './combat/blade.js';
import { TUNE, isBroken } from './combat/tuning.js';

export const WARN = (red, k) => (red ? [1, 0.13, 0.05, 0.25 + 0.6 * k] : [1, 0.86, 0.58, 0.25 + 0.6 * k]);
const VER = [1, 0.12, 0.05, 1],
  PALE = [1, 0.93, 0.78, 1];
// Every fight has all its numbers in one table, N, at the head of the boss's own file; the moves below it hold only what they look like.
//   hp; need    how much he can take; how much it takes to bring him to his knees
//   turn        the shares of his life at which he changes
//   A list is one number for each phase, unless the line says otherwise.
//   slow        his signs get this much shorter; rest: how long he waits after a move
//   moves       what he may do; far: what he will not do from further away than this; low: what he will not do while she is up in the air
//   wind        seconds from the first sign to the blow, before `slow`; the flash comes LEAD before the blow
//   d           what it costs her
const LEAD = 0.34;
export class Boss extends Foe {
  constructor(g, o) {
    super(g, { big: true, ...o });
    this.boss = true;
    this.awake = true;
    this.maxHp = this.hp;
    this.poise = 0;
    this.payoff = false;
    this.need = o.need || 6;
    this.wait = 0;
    this.co = null;
    this.tick = null;
    this.phase = 1;
    this.say = this.name;
    this.fr = 'stand';
    this.mod = null;
    this.pk = 14;
    this.script = g.dream.words.talk || {};
  }

  // moves are written as generators: yield a number of seconds
  run(gen) {
    if (this.co) this.cancelWind();
    this.co = gen;
    this.wait = 0;
  }

  cancelWind() {
    this.preFlash = null;
    this.g.combat.cancelWhite(this);
  }

  halt() {
    this.cancelWind();
    this.co = null;
    this.tick = null;
  }

  drive(dt) {
    this.wait -= dt;
    let n = 0;
    while (this.co && this.wait <= 0 && n++ < 8) {
      this.preFlash = null;
      const c = this.co,
        r = c.next();
      if (r.done) {
        if (this.co === c) {
          this.co = null;
          break;
        }
        continue;
      }
      if (this.co === c) this.wait += r.value || 0;
    }
    if (this.preFlash) {
      const { enemy, lead, point, phase } = this.preFlash;
      if (phase !== this.phase || this.g.combat.prepare(enemy, this.wait + lead, lead, point)) this.preFlash = null;
    }
    if (this.tick) this.tick(dt);
  }

  to_(fr, mod, k = 14) {
    this.rig.stop();
    this.fr = fr;
    this.mod = mod;
    this.pk = k;
  }

  // the number for this phase
  by(list) {
    return list[this.phase - 1];
  }
  // the phase his life says he should be in
  due(turn) {
    const f = this.hp / this.maxHp;
    return 1 + turn.filter((t) => f <= t).length;
  }
  // words: the fight waits for talk(), nobody waits for bark(). What the dream has not written is not said
  *talk(L) {
    const g = this.g;
    if (g.trial || !L || !L.length || (g.fast && !g.slowTalk)) return;
    g.talk.start(L, this);
    while (g.talk.on) yield 0.03;
    yield 0.12;
  }

  bark(s) {
    this.g.brew();
    this.cry(s);
  }

  cry(s) {
    const g = this.g;
    if (s && (!g.fast || g.slowTalk)) g.talk.bark(s, this);
  }

  onPass(p, a) {
    super.onPass(p, a);
    this.bladeDamage(4, false);
  }

  // Physical contact with a weapon is separate from a puzzle or scripted
  // consequence such as a stone falling, two enemies colliding, or a cut seal.
  bladeDamage(d) {
    this.hurtBy(d);
  }

  hurtBy(d) {
    if (this.over) return;
    // Floor the combined loss, after guard and stagger multipliers. Even a
    // fully banked strike cannot finish the next act before it starts.
    const boundary = this.G?.school && this.turns?.[this.phase - 1];
    const floor = boundary ? Math.min(this.hp, boundary * this.maxHp - 0.5) : 0;
    this.hp = Math.max(floor, this.hp - d * (this.st === 'stun' ? 1.35 : 1));
    if (floor && this.hp === floor && this.open) this.stunT = Math.min(0.4, this.stunT);
    // Applying a fractional opening budget through the stagger multiplier can
    // leave sub-pixel numerical residue. A real phase threshold still wins.
    if (this.hp <= 0 || (!floor && this.hp < 1e-7)) {
      this.hp = 0;
      this.finish();
    }
  }

  onHit(a) {
    const g = this.g;
    if (this.over) return false;
    bladeHit(this, a);
    this.crack(a.heavy ? 2 : 1);
    this.rig && ((this.rig.flash = 0.05), this.rig.squash && this.rig.squash(0.9));
    g.sfx(a.heavy ? 'hitBig' : 'hit');
    g.fx.spark(this.x - a.dir * 10, this.cy + rnd(-30, 40), a.dir > 0 ? 0.3 : PI - 0.3, a.heavy ? 16 : 9);
    if (a.reflected) {
      g.fx.add({ x: this.x, y: this.cy, r: -a.dir * 0.21, size: 1.03, life: 0.14, stamp: 'clang' });
    } else g.fx.burst(this.x, this.cy, 64, [1, 0.62, 0.3, 1], 0.4, 0.11);
    return true;
  }

  onCut(n, lines, ins, gold, seams) {
    if (this.over) return false;
    this.marks.length = 0;
    const c = this.spend();
    bladeCut(this, n, ins, gold, c, seams);
    if (this.rig) this.rig.flash = 0.1;
    const g = this.g;
    for (const [x, y, a] of lines) {
      g.fx.spark(x, y, a, 10, [0.6, 0.95, 1, 1], 1100, 0.12);
      g.fx.spark(x, y, a + PI, 10, [0.6, 0.95, 1, 1], 1100, 0.12);
    }
    g.fx.petals(
      this.x,
      this.cy,
      8 * n,
      [
        [1, 0.3, 0.08, 1],
        [1, 0.75, 0.35, 1],
        [0.8, 0.03, 0.05, 1],
      ],
      620,
      0.4,
    );
    return this.over;
  }

  // her blade met mine: a clean one throws me off for a moment
  onParry(p, fine) {
    if (this.over || this.st === 'stun') return;
    this.poise += (this.need * (fine ? TUNE.blade.precise : TUNE.blade.foil)) / 100;
    this.bladeDamage(fine ? 52 : 9);
    this.met = fine ? 2 : 1;
    this.rig && this.rig.squash && this.rig.squash(1.4);
    if (this.over) return;
    if (this.G?.school) this.poise = Math.min(this.poise, 0.98 * this.need);
    if (this.poise >= this.need) this.stagger();
    else if (fine) {
      this.halt();
      this.onBreak && this.onBreak();
      this.stunT = 0.95;
      this.st = 'stun';
      this.off = true;
      this.vx = sign(this.x - p.x || 1) * 300;
    }
  }

  // The ultimate is a separate source. It cannot finish a boss, skip a phase
  // or operate an environmental target. Special bosses can reject it here.
  onButterfly(power) {
    if (this.over || this.parting || this.hidden || this.st === 'intro' || this.hp <= 1) return false;
    const broken = isBroken(this),
      rule = TUNE.ultimate;
    const floor = Math.max(1, (this.turns?.[this.phase - 1] || 0) * this.maxHp + 1);
    const dmg = Math.max(0, Math.min(this.hp - floor, this.maxHp * (broken ? rule.broken : rule.guarded) * power));
    if (dmg > 0) {
      if (this.g.challenge && this.G?.school && !broken) this.bladeDamage(dmg);
      else this.hurtBy(dmg / (this.st === 'stun' ? 1.35 : 1));
    }
    if (!broken) pressure(this, rule.pressure * power);
    return true;
  }

  stagger(t = 2.3) {
    this.payoff = true;
    this.breakTime = t;
    this.poise = 0;
    this.halt();
    this.stunT = t;
    this.st = 'stun';
    this.off = false;
    this.g.sfx('break');
    if (!this.paintedBreak) this.g.fx.fracture(this.x, this.cy, -this.f);
    this.g.stop(0.12);
    this.g.shake(14);
    this.onBreak && this.onBreak();
    this.g.popAt(this.x, this.y + this.h + 70, '破', {
      size: 10,
      color: '#ffe3ae',
      glow: '0 0 26px #d03a10',
      life: 800,
    });
  }

  // a key was pressed; true: it was meant for him, she does not get it
  key(k) {
    return false;
  }
  crossed(seam) {} // she has left a seam in the air
  // Watch the next existing yield. Splitting it would move a hit by a
  // simulation step at some frame boundaries. The cue stays on its owner.
  warnWhite(lead = LEAD, point, enemy = this) {
    this.preFlash = { enemy, lead, point, phase: this.phase };
  }

  *white(T, L = LEAD, point) {
    this.warnWhite(L, point);
    yield* this.lead(T, false, L);
  }

  // the rule of every flash: it comes LEAD before the blow, so the hand that answers the light is on time
  *lead(T, red, L = LEAD) {
    yield Math.max(0.02, T - L);
    this.glintJaw ? this.glintJaw(red, L) : this.flashTip(red, L);
    yield L;
  }

  flashTip(red, lead = LEAD) {
    this.g.combat.signal(this, red, lead);
    const t = this.rig.j.tip;
    this.g.sfx('glint');
    this.g.fx.glint(t[0], t[1], red ? VER : PALE, 1.5, true);
  }

  paint(b) {
    const n = this.own.n * STRIDE;
    b.d.set(this.own.d.subarray(0, n), b.n * STRIDE);
    b.n += this.own.n;
    return n;
  }

  arc(x, y, rin, rout, o = {}) {
    const f = this.f,
      a0 = o.a0 === undefined ? 2.3 : o.a0,
      a1 = o.a1 === undefined ? -1.2 : o.a1;
    this.g.fx.slash({
      follow: o.free ? null : this,
      x: this.x + f * x,
      y: this.y + y,
      a0: f > 0 ? a0 : PI - a0,
      a1: f > 0 ? a1 : PI - a1,
      sq: o.sq || 0.8,
      rin,
      rout,
      c: o.c || [1, 0.8, 0.6, 1],
      life: o.life || 0.22,
    });
  }
}
