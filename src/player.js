// 蝶. Everything about how she moves and cuts. All feel numbers sit in T.
import { clamp, lerp, smooth, damp, approach, hyp, PI, TAU, E, rnd, sign, hull, segBox } from './util.js';
import { Figure } from './figure.js';
import { HeroFigure } from './motion/hero.js';
import { MOVES, FLIP } from './moves.js';
import { runningFrame, strideLength } from './motion/stride.js';
import { Batch, STRIDE } from './batch.js';
import { bottle, CELADON } from './vial.js';
import { EASE } from './ease.js';
import { TUNE, isChargedStrike } from './combat/tuning.js';
import { breathe, keepSeam, ordinary, spendDash, supporting } from './combat/qi.js';

export const T = {
  run: 570,
  accel: 6200,
  air: 4600,
  stop: 7200,
  jump: 1210,
  jump2: 1120,
  g: 2850,
  gFall: 3300,
  vmax: 1450,
  cut: 0.6,
  coyote: 0.13,
  buffer: 0.18,
  ledge: 46, // a jump that comes up this much short still makes the platform
  dash: 340,
  dashT: 0.125,
  dashOut: 560,
  aim: 0.55,
  aimR: 480,
  turnAfterDash: 0.23, // one neutral follow-up, never a held attack
  seamLife: 9,
  wings: TUNE.trailSlots,
  hang: 0.42, // seconds the fall waits after a dash
  airHang: 0.2, // and after an air cut
  glide: 175, // fastest fall while the jump key is held
  reach: 270, // an air cut flies to a foe this near
  parry: TUNE.guardWindow, // a cut this young turns a white blade
  fine: TUNE.guardRest, // and it counts as clean if no other cut was thrown this shortly before
  after: TUNE.follow, // a red blade that lands this soon after the dash still counts as passed through
  perfect: 0.3, // seconds of slowed world after passing through a live blade
  // 入间
  along: 0.86, // how true the direction has to be
  into: 330, // how far away the line may start
  off: 150, // how far beside it she may stand
  past: 72, // how far she comes out
  hurtT: 0.38,
  safe: 1.0,
};

const CYAN = [0.3, 0.9, 1, 1],
  AU = [1, 0.72, 0.25, 1],
  VER = [0.75, 0.04, 0.03, 1];
const HIT = {
  // frame data: t0 active, t1 end of active, cancel into next, total, box [forward, up, half w, half h], damage, push, lift, stop
  a1: {
    t0: 0.055,
    t1: 0.12,
    next: 0.15,
    end: 0.3,
    box: [84, 80, 96, 72],
    dmg: 11,
    push: 190,
    stop: 0.045,
    step: 330,
  },
  a2: {
    t0: 0.055,
    t1: 0.12,
    next: 0.15,
    end: 0.3,
    box: [88, 86, 100, 80],
    dmg: 11,
    push: 190,
    stop: 0.045,
    step: 330,
  },
  a3: {
    t0: 0.065,
    t1: 0.15,
    next: 0.19,
    end: 0.36,
    box: [70, 76, 150, 62],
    dmg: 14,
    push: 300,
    stop: 0.06,
    step: 480,
    both: 1,
  },
  a4: {
    t0: 0.125,
    t1: 0.2,
    next: 0.3,
    end: 0.46,
    box: [106, 76, 122, 94],
    dmg: 26,
    push: 560,
    lift: 420,
    stop: 0.1,
    step: 620,
    heavy: 1,
  },
  up: {
    t0: 0.055,
    t1: 0.15,
    next: 0.2,
    end: 0.34,
    box: [62, 116, 92, 108],
    dmg: 13,
    push: 60,
    lift: 1010,
    stop: 0.07,
    step: 120,
    launch: 1,
  },
  j1: {
    t0: 0.05,
    t1: 0.12,
    next: 0.14,
    end: 0.28,
    box: [72, 74, 104, 84],
    dmg: 11,
    push: 60,
    lift: 300,
    stop: 0.045,
    air: 1,
  },
  j2: {
    t0: 0.05,
    t1: 0.12,
    next: 0.14,
    end: 0.28,
    box: [72, 78, 104, 88],
    dmg: 11,
    push: 60,
    lift: 300,
    stop: 0.045,
    air: 1,
  },
  j3: {
    t0: 0.06,
    t1: 0.2,
    next: 0.24,
    end: 0.4,
    box: [50, 70, 150, 110],
    dmg: 17,
    push: 300,
    lift: 240,
    stop: 0.07,
    air: 1,
    both: 1,
  },
};

export class Player {
  constructor(g) {
    this.g = g;
    this.rig = new HeroFigure();
    this.own = new Batch(4200);
    this.maxHp = TUNE.health;
    this.maxMp = TUNE.qi;
    this.maxWings = T.wings;
    this.flaskMax = EASE.flask;
    this.seamLife = T.seamLife;
    this.reset(0, 0);
  }

  reset(x, y) {
    Object.assign(this, {
      x,
      y,
      vx: 0,
      vy: 0,
      stroll: 1, // less than 1: somebody walks beside her and talks
      f: 1,
      ground: true,
      st: 'idle',
      t: 0,
      hp: this.maxHp,
      wings: this.maxWings,
      mp: this.maxMp,
      breathDelay: 0,
      qiWarning: 0,
      redPaid: false,
      goldDash: false,
      dashCost: 0,
      recentLine: null,
      holdT: 0,
      holdLock: false,
      freshAttack: 0,
      slashOnly: false,
      lastGuard: 9,
      replyTo: null,
      replyT: 0,
      path: null,
      jumps: 1,
      coy: 0,
      combo: 0,
      comboT: 0,
      atk: null,
      seams: [],
      dashN: 0,
      inv: 0,
      hurtT: 0,
      run: 0,
      stepN: -1,
      landT: 0,
      turnT: 0,
      jumpHeld: 0,
      jumpCredit: 0,
      rising: false,
      liftOff: y,
      airN: 0,
      airUp: 1,
      hurtFlag: false,
      plat: null,
      drop: 0,
      cd: 0,
      dead: false,
      hang: 0,
      airAtk: 3,
      buf: {},
      flip: 1,
      safeX: x,
      safeY: y,
      ctl: true,
      lastDash: [1, 0],
      perfectT: 0,
      outT: 0,
      still: 0,
    });
    this.lastCut = 9;
    this.flask = this.flaskMax;
    this.heal = 0;
    this.toss = null;
    this.nHull = false;
    this.gliding = false;
    this.wpos = [];
    this.fan = 0;
    this.rig.stop();
    this.rig.fresh = true;
    this.rig.sq = this.rig.sqv = this.rig.lx = this.rig.ly = this.rig.sx = this.rig.sy = 0;
    this.rig.update(0.001, x, y, 1, 'idle', null, 9999);
  }

  get cx() {
    return this.x;
  }

  get cy() {
    return this.y + 82;
  }

  get dashing() {
    return this.st === 'dash';
  }

  get safe() {
    return this.inv > 0 || this.st === 'dash' || this.st === 'sheath' || this.dead;
  }

  press(k, slashOnly = false) {
    if (k === 'jump') this.jumpHeld = 0;
    // Two distinct taps can fall inside the second cut's hitstop. Remember
    // that fourth J just long enough to recognise JJJJL. Auto-repeat never
    // calls press(), and this cannot create another parry opportunity.
    if (k === 'atk' && this.atk?.n === 'a2' && this.buf.atk > 0 && this.freshAttack > 0) this.buf.fourth = T.buffer;
    this.buf[k] = k === 'drink' ? 0.45 : T.buffer;
    if (k === 'atk') {
      this.freshAttack = T.buffer;
      this.slashOnly = slashOnly;
      // The pad's slash may still be buffered when the player switches
      // devices. Its ability to turn a blade belongs to this press.
      if (slashOnly) return;
      // Time a deliberate answer from the physical press, not from the
      // end of the previous cut. Held auto-repeat doesn't go through press.
      for (const [source, flash] of this.g.combat.tells) {
        if (!flash.melee || flash.red || flash.preparing || flash.answered) continue;
        flash.answered = true;
        this.replyTo = source;
        this.replyT = T.parry;
        break;
      }
    }
  }

  took(k) {
    if (this.buf[k] > 0) {
      this.buf[k] = 0;
      return true;
    }
    return false;
  }

  step(dt, inp) {
    // dt: world seconds
    const g = this.g;
    this.t += dt;
    this.freshAttack -= dt;
    if (this.replyTo && (this.replyT -= dt) <= 1e-8) this.replyTo = null;
    breathe(this, dt);
    for (const k in this.buf) {
      // Some authored crossings last longer than an ordinary dash.
      if (k === 'sheath' && this.dashing && this.buf[k] > 0) continue;
      this.buf[k] -= dt;
    }
    this.inv -= dt;
    this.comboT -= dt;
    this.cd -= dt;
    this.perfectT -= dt;
    this.outT -= dt;
    this.turnT -= dt;
    this.drop -= dt;
    this.lastCut += dt;
    this.lastGuard += dt;
    this.runT = (this.runT || 0) - dt;
    if (this.inv <= 0) this.hurtFlag = false;
    if (this.heal > 0 && !this.dead) {
      const k = Math.min(this.heal, 170 * dt);
      this.heal -= k;
      this.hp = Math.min(this.maxHp, this.hp + k);
    }
    const o = this.toss;
    if (o) {
      o.vy -= 2100 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.r += o.w * dt;
      o.t += dt;
      const fl = g.level.floorAt(o.x, o.y + 40);
      if (o.t > 2 || (fl !== null && o.y < fl)) {
        this.toss = null;
        if (o.t < 2) {
          g.sfx('shard');
          g.fx.petals(o.x, o.y + 12, 11, CELADON, 340, 0.8);
        }
      }
    }
    if (this.dead) {
      this.physics(dt, 0);
      this.rig.update(dt, this.x, this.y, this.f, 'down');
      return;
    }
    let ax = this.ctl ? inp.x : 0;
    const ay = this.ctl ? inp.y : 0;
    // Supporting lines do not block expiry of newer, ordinary lines.
    for (let i = this.seams.length - 1; i >= 0; i--) {
      const s = this.seams[i];
      if (supporting(s)) {
        s.t = 0;
        continue;
      }
      s.t += dt;
      if (this.st !== 'sheath' && s.t > this.seamLife) this.release(this.seams.splice(i, 1)[0]);
    }
    this.syncWings();
    if (this.st === 'sheath') {
      this.vx = damp(this.vx, 0, 14, dt);
      this.vy = damp(this.vy, 0, 14, dt);
      this.x += this.vx * dt;
      if (!this.ground) this.y += this.vy * dt;
      this.pose(dt, 0);
      return;
    }
    if (this.st === 'hurt') {
      this.hurtT -= dt;
      this.physics(dt, 0);
      this.pose(dt, 0);
      if (this.hurtT <= 0) this.to('idle');
      return;
    }
    if (this.st === 'dash') {
      this.dashStep(dt);
      this.pose(dt, ax);
      if (this.st === 'dash') {
        return;
      }
    }
    this.holdT = inp.atk && this.ctl ? (this.holdT || 0) + dt : 0;
    if (!inp.atk) this.holdLock = false;
    if (this.holdT > 0.2 && !this.holdLock && !(this.buf.atk > 0)) {
      this.buf.atk = 0.02;
      this.slashOnly = !!(inp.ps5 && inp.pad?.atk && !inp.h?.atk);
    }
    // ---- choices, in order of urgency: dash and sheath cancel anything
    if (this.took('dash')) {
      if (this.startDash(ax, ay)) {
        this.pose(dt, ax);
        return;
      }
    }
    // JJJJ → L can be faster than the last swing. Keep the intention only
    // through a committed finisher (including its already queued J).
    const cut = this.atk;
    if (this.buf.sheath > 0 && !this.seams.length && this.buf.fourth > 0 && cut?.n === 'a3' && this.ground && !ay) {
      this.buf.atk = Math.max(this.buf.atk || 0, cut.next - this.t + 2 * dt);
      this.buf.fourth = 0;
    }
    const marking = cut && !cut.swung && (cut.n === 'a4' || cut.n === 'j3');
    const pending = this.buf.atk > 0 && (cut?.n === 'a3' || cut?.n === 'j2');
    if (this.buf.sheath > 0 && !this.seams.length && (marking || pending)) {
      this.buf.sheath = Math.max(this.buf.sheath, 2 * dt);
    } else if (this.took('sheath') && this.ctl) {
      if (this.seams.length) {
        g.sheath(true);
        this.pose(dt, ax);
        return;
      } else if (!this.atk) {
        this.emptySheath();
      }
    }
    // A timed guard can interrupt an ordinary combo or a wind-up, but
    // not an already committed heavy, a drink, or a descending strike.
    if (
      this.ctl &&
      this.buf.guard > 0 &&
      (!this.atk || this.atk.slashOnly || this.atk.charging || this.t >= this.atk.end)
    ) {
      this.buf.guard = 0;
      if (this.lastGuard >= T.parry + TUNE.follow) this.guard(ax);
    }
    if (this.atk?.charging) {
      this.vx = damp(this.vx, 0, 20, dt);
      if (!this.ctl || !this.ground) this.to(this.ground ? 'idle' : 'air');
      else if (this.t >= TUNE.chargeFull || (!this.atk.auto && this.t >= TUNE.chargeMin && !inp.atk)) this.heavy();
      else {
        this.rig.hot = 0.3 + (1.2 * this.t) / TUNE.chargeFull;
        this.physics(dt, 0);
        this.pose(dt, 0);
        return;
      }
    }
    if (this.buf.jump > 0) {
      if (ay < -0.5 && this.ground && this.plat && this.plat.thin) {
        this.buf.jump = 0;
        this.drop = 0.22;
        this.ground = false;
        this.y -= 4;
      } else if ((this.ground || this.coy > 0) && (!this.atk || this.t > this.atk.t1)) this.jump(T.jump);
      else if (this.jumps > 0 && !this.ground && (!this.atk || this.t > this.atk.t1)) {
        this.jumps--;
        this.jump(T.jump2, true);
      }
    }
    if (this.buf.jump > 0 && inp.jump) this.jumpHeld += dt;
    if (this.ctl && this.buf.heavy > 0 && (!this.atk || this.t >= this.atk.next)) {
      this.buf.heavy = 0;
      if (!this.ground || g.combat.hasHeavy) {
        if (ax) this.f = sign(ax);
        else if (this.backCut()) this.f *= -1;
        if (this.ground) this.beginCharge(true);
        else this.plunge();
      }
    }
    if (this.buf.atk > 0) this.attack(ax, ay);
    if (this.buf.drink > 0 && this.ctl && (!this.atk || (!this.atk.sip && !this.atk.plunge && this.t > this.atk.t1)))
      this.drink();
    // ---- running attack
    if (this.atk) {
      const a = this.atk;
      if (a.charging) {
        this.vx = damp(this.vx, 0, 20, dt);
      } else if (a.guard) {
        this.vx = damp(this.vx, 0, 18, dt);
        if (this.t >= a.end) this.to(this.ground ? 'idle' : 'air');
      } else if (this.st === 'plunge') {
        this.vx = damp(this.vx, 0, 10, dt);
        if (this.t > 0.11) this.vy = -1900;
      } else if (a.sip) {
        // she keeps walking while she drinks, and falls slowly
        this.vx = damp(this.vx, ax * T.run * 0.42, 12, dt);
        if (ax) this.f = sign(ax);
        if (!this.ground) this.vy = Math.max(this.vy, -230);
        if (!a.threw && this.t > 0.36) {
          a.threw = 1;
          this.toss = {
            x: this.x - this.f * 78,
            y: this.y + 108,
            vx: -this.f * 420,
            vy: 330,
            r: 0.5 * this.f,
            w: 9 * this.f,
            t: 0,
          };
        }
        if (this.t >= a.end) this.to(this.ground ? 'idle' : 'air');
      } else {
        const wish =
          a.step && this.t < a.t1 + 0.02 ? this.f * a.step * (Math.sign(ax) === this.f || ax === 0 ? 1 : 0.35) : 0;
        if (this.ground) this.vx = damp(this.vx, wish, 22, dt);
        else {
          this.vx = damp(this.vx, ax * 260, 6, dt);
          if (a.n === 'up') this.vx = damp(this.vx, 0, 5, dt);
          else if (a.air) {
            const e = a.to && !a.to.gone ? a.to : null;
            if (e && this.t < a.t1) {
              const gx = e.x - this.x - this.f * (62 + e.w * 0.5),
                gy = e.cy - 82 - this.y;
              this.vx = damp(this.vx, clamp(gx * 13, -1150, 1150), 26, dt);
              this.vy = damp(this.vy, clamp(gy * 11, -520, 760), 26, dt);
            } else this.vy = damp(this.vy, 34, 18, dt);
            this.hang = Math.max(this.hang, T.airHang);
          }
        }
        if (!a.swung && this.t >= a.t0) {
          a.swung = true;
          this.swing(a);
        }
        if (this.t >= a.t0 && this.t < a.t1) this.hitScan(a);
        if (this.t >= a.end || (this.t >= a.next && Math.abs(ax) > 0.3 && !(this.buf.atk > 0)))
          this.to(this.ground ? 'idle' : 'air');
      }
    }
    if (!this.atk) {
      const max = T.run * (Math.abs(ax) > 0.05 ? this.stroll : 0);
      if (ax) this.f = sign(ax);
      const want = ax * max;
      if (Math.abs(this.vx) > T.run + 1 && Math.sign(this.vx) === Math.sign(ax || this.vx))
        this.vx = approach(this.vx, want, (this.ground ? 3000 : 1500) * dt); // dash momentum bleeds instead of snapping
      else this.vx = approach(this.vx, want, (ax ? (this.ground ? T.accel : T.air) : this.ground ? T.stop : 1800) * dt);
    }
    // A second press just above a platform is a buffered jump. Starting
    // a glide there would postpone touchdown until the press had expired.
    this.gliding =
      this.ctl && !this.ground && !this.atk && inp.jump && this.vy < 0 && this.st === 'air' && !this.nearLanding();
    if (ay < -0.5 && !this.ground) this.hang = 0;
    if (!inp.jump && this.vy > 0 && this.rising && !this.atk) {
      if (this.jumpCredit > 1e-6 && this.t < 0.06) this.jumpCredit -= dt;
      else this.vy *= 1 - (1 - T.cut) * Math.min(1, dt * 30);
    }
    this.physics(dt, ax);
    this.pose(dt, ax);
  }

  to(st) {
    this.turnT = 0;
    if (st !== 'air') this.flip = 1;
    this.st = st;
    this.t = 0;
    this.atk = null;
    this.rig.stop();
    this.rig.hot = 0;
  }

  nearLanding() {
    const t = this.buf.jump;
    if (!(t > 0) || this.jumps > 0) return false;
    const y = this.g.level.floorAt(this.x, this.y + 4, this.drop);
    return y != null && this.y - y <= -this.vy * t + 0.5 * T.gFall * t * t + 4;
  }

  jump(v, twice) {
    // Count the first few milliseconds of a buffered tap toward lift, so
    // releasing before the landing produces the same small hop as on land.
    this.jumpCredit = Math.min(this.jumpHeld, 0.06);
    this.buf.jump = 0;
    this.coy = 0;
    this.vy = v;
    this.ground = false;
    this.liftOff = this.y;
    this.rising = true;
    this.to('air');
    this.rig.squash(4.5);
    if (twice) {
      this.flip = 0;
      this.g.fx.feather(this.x, this.y + 12, 'step', this.f);
      for (let i = 0; i < 3; i++)
        this.g.fx.fly(this.x + rnd(-20, 20), this.y + 20, { vy: rnd(-260, -40), size: 13, life: 0.8 });
      this.g.sfx('flap');
    } else {
      this.g.fx.dust(this.x, this.y, 5, 0);
      this.g.sfx('jump');
    }
  }

  // Four butterflies indicate available ordinary trail slots, never a second dash gate.
  syncWings() {
    const used = this.seams.filter(ordinary).length + (this.dashing && !this.path && !this.goldDash ? 1 : 0);
    this.wings = Math.max(0, this.maxWings - used);
  }

  gain() {
    // Compatibility for returning butterflies, lamps and pickups. Never manufacture MP.
    this.syncWings();
  }

  get canDash() {
    return this.mp + 1e-6 >= TUNE.dash;
  }

  release(s) {
    // a seam lets go; its butterfly flies home
    if (s.free) return;
    this.g.fx.fly((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, {
      to: () => [this.x, this.cy],
      life: 3,
      done: () => this.gain(1),
    });
  }

  emptySheath() {
    this.to('flourish');
    this.rig.play('fl', MOVES.soft);
    this.atk = { t0: 9, t1: 0, next: 0.14, end: 0.45 };
    this.g.sfx('sheathSoft');
    if (this.g.lesson) this.g.teach('emptySheath');
    this.syncWings();
  }

  // ---- 药: half a second, on the ground or in the air; anything may cut it short, what is drunk is drunk
  drink() {
    const g = this.g;
    this.buf.drink = 0;
    if (g.lesson) return;
    if (this.flask <= 0 || this.hp >= this.maxHp - 0.5) {
      g.sfx('empty');
      g.ui.shakeFlask();
      return;
    }
    this.flask--;
    this.heal += EASE.heal;
    this.to('drink');
    this.rig.play('drink', MOVES.drink);
    this.atk = { t0: 9, t1: 0, next: 0.3, end: 0.54, sip: 1 };
    this.inv = Math.max(this.inv, 0.4);
    g.sfx('drink');
    g.drank(this);
  }

  // ---- 穿: the dash that leaves a seam
  // 入间: a line in something solid, near, and in the direction asked for. She goes in at one end of it and out at the other
  thread(dx, dy) {
    let best = null,
      bs = 1e9;
    for (const q of this.g.gaps())
      for (const e of [1, -1]) {
        const c = Math.cos(q.a) * e,
          n = Math.sin(q.a) * e;
        if (c * dx + n * dy < T.along) continue;
        const L = q.len / 2,
          ex = q.x - c * L,
          ey = q.y - n * L,
          vx = ex - this.x,
          vy = ey - this.cy,
          al = vx * c + vy * n,
          pe = Math.abs(vx * n - vy * c);
        if (al < -60 || al > T.into || pe > T.off) continue;
        const sc = Math.max(0, al) + pe * 1.6;
        if (sc < bs) {
          bs = sc;
          best = { q, c, n, L, ex, ey, px: q.x + c * (L + T.past), py: q.y + n * (L + T.past) };
        }
      }
    return best;
  }

  startDash(ax, ay) {
    if (!this.ctl || this.dead || this.hide || this.dashing || this.g.seq || this.g.combat.ultimate) return false;
    let dx = Math.abs(ax) > 0.35 ? Math.sign(ax) : 0,
      dy = Math.abs(ay) > 0.35 ? Math.sign(ay) : 0;
    if (!dx && !dy) dx = this.f;
    if (dy < 0 && this.ground && !(this.plat && this.plat.thin)) {
      dy = 0;
      if (!dx) dx = this.f;
    }
    let L = T.dash * (dx && dy ? 1.25 : 1);
    const l = hyp(dx, dy);
    dx /= l;
    dy /= l;
    const w = this.thread(dx, dy);
    if (!spendDash(this, w?.q)) return false;
    this.path = null;
    // bend a little toward whoever is in that direction, and always come out the far side
    let best = null,
      bs = 1e9;
    for (const e of this.g.targets()) {
      const ex = e.x - this.x,
        ey = ((dy > 0 && e.high) || e.cy) - this.cy, // high: what there is to be cut of it is over its head
        d = hyp(ex, ey);
      if (d > T.aimR || d < 1 || e.aside === 2 || (dx && dy && e.aside)) continue; // aside: slantwise she is after something else just now; 2: always, it is not himself she is after
      const c = (ex * dx + ey * dy) / d;
      if (c < Math.cos(T.aim) || this.g.block(this.x, e.x, this.y, 0) !== null) continue;
      const sc = d * (2.2 - c);
      if (sc < bs) {
        bs = sc;
        best = [ex / d, ey / d, d, e];
      }
    }
    if (best) {
      dx = best[0];
      dy = best[1];
      L = Math.max(L * 0.8, Math.min(best[2] + 120 + (best[3].w || 30), 560));
      if (this.ground && dy < 0.12 && dy > -0.4) dy = 0;
    }
    if (w) {
      const x = this.x,
        y = this.cy,
        l0 = hyp(w.ex - x, w.ey - y);
      this.path = { ...w, x, y, l0 };
      dx = w.c;
      dy = w.n;
      L = l0 + w.L * 2 + T.past;
      if (w.n < -0.5) this.drop = 0.35;
    }
    if (dx) this.f = sign(dx);
    this.to('dash');
    this.syncWings();
    this.d = [dx, dy];
    this.dl = L;
    this.dgone = 0;
    this.da = [this.x, this.cy];
    this.passed = new Set();
    this.ground = this.ground && dy <= 0.01;
    this.jumps = 1;
    this.airAtk = 3;
    this.dashN++;
    const a = Math.atan2(dy, Math.abs(dx));
    this.rig.play('dash', [
      [0.055, 'dash', { r: a - 0.06, x: -6 }, { r: a, x: 6 }],
      [1, 'dash', { r: a, x: 6 }, { r: a }],
    ]);
    this.ghostT = 0;
    this.g.onDash(this);
    for (let i = 0; i < 5; i++)
      this.g.fx.fly(this.x + rnd(-14, 14), this.y + rnd(20, 120), {
        size: rnd(9, 17),
        life: rnd(0.5, 1.1),
        vx: -dx * rnd(40, 300),
        vy: rnd(-60, 200) - dy * 160,
      });
    if (this.ground) this.g.fx.dust(this.x, this.y, 7, -this.f);
    return true;
  }

  dashStep(dt) {
    const v = this.dl / Math.max(T.dashT, this.dl / 4200),
      k = Math.min(v * dt, this.dl - this.dgone),
      ox = this.x,
      oy = this.cy,
      w = this.path;
    this.dgone += k;
    if (w) {
      const u = this.dgone;
      if (u < w.l0) {
        this.x = lerp(w.x, w.ex, u / w.l0);
        this.y = lerp(w.y, w.ey, u / w.l0) - 82;
      } else {
        this.x = w.ex + w.c * (u - w.l0);
        this.y = w.ey + w.n * (u - w.l0) - 82;
        if (!w.told) {
          w.told = 1;
          this.g.threaded(this, w.q);
        }
      }
    } else {
      this.x += this.d[0] * k;
      this.y += this.d[1] * k;
      const q = this.g.block(ox, this.x, this.y);
      if (q !== null) {
        this.x = q;
        // A wall ends the dash before the usual vertical clamp. Without
        // it, each diagonal collision can buy another jump above the sky.
        this.y = Math.min(this.y, this.g.level.top - 160);
        this.bonk();
        return;
      }
    }
    const [x0, x1] = this.g.bounds();
    this.x = clamp(this.x, x0, x1);
    const fl = this.g.level.floorAt(this.x, oy - 82 + 6, this.d[1] < 0 ? this.drop : 0);
    if (fl !== null && this.y <= fl) {
      this.y = fl;
      if (this.d[1] < 0) this.ground = true;
    }
    if (this.y > this.g.level.top - 160) this.y = this.g.level.top - 160;
    this.ghostT -= dt;
    if (this.ghostT <= 0) {
      this.ghostT = 0.022;
      this.snap = 1;
    }
    for (const e of this.g.targets(true))
      if (
        !this.passed.has(e) &&
        segBox(ox, oy, this.x, this.cy, e.x - e.w - 20, e.y - 14, e.x + e.w + 20, e.y + e.h + 14)
      ) {
        this.passed.add(e);
        this.g.combat.crossed(this, e);
        e.onPass(this, Math.atan2(this.d[1], this.d[0]));
      }
    this.g.bossFoe?.onDashStep?.(this, ox, oy);
    if (this.dgone >= this.dl - 0.5) this.endDash();
  }

  // solid stone, and not where it opens
  bonk() {
    const g = this.g,
      w = g.blocker,
      f = this.d[0] > 0 ? 1 : -1;
    if (this.dgone < 170) {
      this.path = null;
      this.passed = new Set();
      this.da = [this.x, this.cy];
    }
    g.sfx('clang');
    g.shake(6, -f * 6);
    g.fx.spark(this.x + f * 18, this.cy, f > 0 ? PI : 0, 14, [1, 0.86, 0.6, 1], 800, 0.9);
    w && w.onBonk();
    this.endDash();
    if (this.y >= this.g.level.top - 160) this.vy = Math.min(0, this.vy);
    this.vx = -f * 230;
    this.x -= f * 2;
    g.teach('bonk');
  }

  endDash() {
    const w = this.path,
      s = w
        ? {
            a: [w.ex - w.c * 40, w.ey - w.n * 40],
            b: [this.x, this.cy],
            t: 0,
            sd: rnd(9),
            gold: this.goldDash,
            hits: this.passed,
            ph: rnd(6),
            free: 1,
            gap: w.q,
          }
        : { a: this.da, b: [this.x, this.cy], t: 0, sd: rnd(9), gold: this.goldDash, hits: this.passed, ph: rnd(6) };
    this.path = null;
    this.goldDash = false;
    if (hyp(s.b[0] - s.a[0], s.b[1] - s.a[1]) > 40 && keepSeam(this, s)) this.recentLine = s;
    const d = this.d;
    this.vx = d[0] * T.dashOut;
    this.vy = d[1] > 0.2 ? d[1] * 380 : this.ground ? 0 : 40;
    this.hang = T.hang;
    this.rising = false;
    this.outT = T.after;
    this.to(this.ground ? 'idle' : 'air');
    if (this.ground) this.rig.brace(this.f, 0.1, true);
    if (!w && this.passed.size && this.ground) this.turnT = T.turnAfterDash;
    this.flip = 1;
    this.inv = Math.max(this.inv, 0.07);
    this.syncWings();
    if (this.recentLine) this.g.onSeam(this);
  }

  // 界: two seams are enough. The corners are the ends of the seams, and she is the last corner herself, so moving opens or closes it.
  hull() {
    if (this.seams.length < 2) return null;
    const p = [[this.x, this.cy]];
    for (const s of this.seams) p.push(s.a, s.b);
    const h = hull(p);
    if (h.length < 3) return null;
    let A = 0;
    for (let i = 0; i < h.length; i++) {
      const a = h[i],
        b = h[(i + 1) % h.length];
      A += a[0] * b[1] - b[0] * a[1];
    }
    if (A < 26000) return null;
    const c = h.reduce((a, q) => [a[0] + q[0] / h.length, a[1] + q[1] / h.length], [0, 0]);
    return h.map((q) => {
      const dx = q[0] - c[0],
        dy = q[1] - c[1],
        l = hyp(dx, dy) || 1;
      return [q[0] + (dx / l) * 30, q[1] + (dy / l) * 30];
    });
  }

  // the last cut of a chain leaves a seam of its own; it costs no butterfly
  freeSeam(x0, y0, x1, y1, hits) {
    const s = { a: [x0, y0], b: [x1, y1], t: 0, sd: rnd(9), hits: new Set(hits), ph: rnd(6), free: 1 };
    if (keepSeam(this, s)) this.g.onSeam(this);
    this.syncWings();
  }

  // R1 has a stance and a timed response, never a damage box. Its
  // precision depends on spacing of guard taps, not the last square hit.
  guard(ax) {
    if (ax) this.f = sign(ax);
    else if (this.backCut()) this.f *= -1;
    this.buf.atk = this.buf.fourth = this.buf.heavy = this.freshAttack = 0;
    this.replyTo = null;
    this.to('guard');
    this.fine = this.lastGuard > T.fine;
    this.lastGuard = 0;
    this.atk = { guard: true, t0: 0, t1: T.parry, next: T.parry, end: T.parry + TUNE.follow };
    this.rig.play('guard', MOVES.guard);
  }

  get turningBlade() {
    const a = this.atk;
    return !!(a && (a.guard ? this.t < T.parry : a.hits && !a.committed && !a.slashOnly));
  }

  // S + J follows the held key. A single heavy button commits to the
  // same wind-up and release, without tying the move to the slash key.
  beginCharge(auto = false) {
    this.buf.atk = this.freshAttack = this.combo = this.comboT = 0;
    this.holdLock = true;
    this.to('charge');
    this.atk = { charging: true, auto, t0: 9, t1: 9, next: 9, end: 9 };
    this.rig.play('charge', MOVES.charge);
  }

  heavy() {
    const charged = this.t >= TUNE.chargeFull;
    this.to('atk');
    this.atk = {
      ...HIT.a4,
      n: 'charged',
      committed: true,
      charged,
      hits: new Set(),
      dmg: charged ? TUNE.charged : TUNE.heavy,
      step: charged ? 710 : 450,
      t0: 0.1,
      t1: 0.21,
      next: 0.36,
      end: 0.49,
      stop: charged ? 0.115 : 0.065,
    };
    this.lastCut = 0;
    this.fine = false;
    this.rig.play('heavy', MOVES.heavy);
    this.g.sfx('swing', 'charged');
  }

  // A single, unsteered cut after crossing an opponent takes the back
  // line only when the forward strike would meet nobody. Never home in.
  backCut() {
    if (this.turnT <= 0 || !this.ground || this.atk) return false;
    let behind = false;
    for (const e of this.g.targets()) {
      const d = (e.x - this.x) * this.f;
      if (e.lamp || e.aside || e.y > this.y + 155 || e.y + e.h < this.y + 8 || Math.abs(d) > 215 + e.w) continue;
      if (d >= -e.w) return false;
      if (this.passed.has(e)) behind = true;
    }
    return behind;
  }

  plunge() {
    this.buf.atk = 0;
    this.to('plunge');
    this.atk = { plunge: 1, t0: 0, t1: 9, next: 0.3, end: 9 };
    this.vy = 320;
    this.rig.play('plunge', MOVES.plunge);
    this.g.sfx('swing', 2);
  }

  // ---- 斩
  attack(ax, ay) {
    if (this.atk && this.t < this.atk.next) return;
    if (!this.ctl) return;
    let n;
    const fresh = this.freshAttack > 0;
    if (this.slashOnly && ay < 0) ay = 0;
    if (ax) this.f = sign(ax);
    else if (!ay && fresh && this.backCut()) this.f *= -1;
    if (this.ground && ay < -0.5 && fresh && this.g.combat.hasHeavy) {
      this.beginCharge();
      return;
    }
    this.freshAttack = 0;
    if (!this.ground) {
      if (ay < -0.5) return this.plunge();
      if (this.airAtk <= 0) return;
      this.airAtk--;
      if (ay > 0.5 && this.airUp) {
        n = 'up';
        this.airUp = 0;
      } else {
        this.airN = this.comboT > 0 ? ((this.airN || 0) % 3) + 1 : 1;
        n = 'j' + this.airN;
      }
    } else if (ay > 0.5) n = 'up';
    else {
      this.combo = this.comboT > 0 ? (this.combo % 4) + 1 : 1;
      n = 'a' + this.combo;
    }
    this.buf.atk = 0;
    const a = HIT[n],
      linked = !this.g.lesson && !(this.g.bossFoe && this.g.tries >= EASE.steady) && (!fresh || !!this.atk?.hits);
    this.to('atk');
    this.atk = { ...a, n, linked, slashOnly: this.slashOnly, hits: new Set() };
    this.comboT = a.end + 0.34;
    this.fine = !this.slashOnly && fresh && this.lastCut > T.fine;
    this.lastCut = 0;
    this.rig.play(n, MOVES[n]);
    if (a.air) {
      let bd = T.reach,
        be = null;
      for (const e of this.g.targets()) {
        if (e.lamp) continue;
        const ex = e.x - this.x,
          ey = e.cy - this.cy,
          d = hyp(ex, ey * 1.15),
          ok = ax ? Math.sign(ex) === Math.sign(ax) || Math.abs(ex) < 60 : 1;
        if (ok && d < bd) {
          bd = d;
          be = e;
        }
      }
      if (be) {
        this.atk.to = be;
        if (Math.abs(be.x - this.x) > 20) this.f = sign(be.x - this.x);
      }
    }
    // step up to whoever is just out of reach so the first cut lands
    let bd = 230,
      be = null;
    for (const e of this.g.targets()) {
      const d = (e.x - this.x) * this.f;
      if (d > 0 && d < bd && Math.abs(e.cy - this.cy) < 110) {
        bd = d;
        be = e;
      }
    }
    if (be && this.ground) this.atk.step = clamp((bd - 74) * 9, 0, 900);
    if (n === 'up') {
      this.liftOff = this.y;
      this.vy = 860;
      this.hang = 0;
      if (this.ground) {
        this.ground = false;
        this.coy = 0;
        this.g.fx.dust(this.x, this.y, 7, 0);
      }
    }
    this.g.sfx('swing', n);
  }

  swing(a) {
    const f = this.f;
    this.g.fx.slash({
      stroke: a,
      follow: this,
      x: this.x,
      y: this.y,
      f,
      life: a.heavy ? 0.245 : a.n === 'j3' ? 0.22 : 0.174,
    });
    if (a.heavy) {
      this.g.shake(7);
      this.g.fx.dust(this.x + f * 100, this.y, 9, f);
      this.g.fx.impact(this.x + f * 105, this.y, 120, f);
    }
    if (a.n === 'a4') this.freeSeam(this.x - f * 70, this.y + 190, this.x + f * 260, this.y + 26, []);
    if (a.n === 'j3') this.freeSeam(this.x - f * 120, this.cy - 26, this.x + f * 250, this.cy + 30, []);
  }

  hitScan(a) {
    const bx = this.x + this.f * a.box[0],
      by = this.y + a.box[1];
    if (isChargedStrike(a)) for (const rule of this.g.rules) rule.onChargedStrike?.(this, a, bx, by);
    for (const e of this.g.targets()) {
      if (a.hits.has(e)) continue;
      if (Math.abs(e.x - bx) < a.box[2] + e.w && Math.abs(e.cy - by) < a.box[3] + e.h / 2) {
        a.hits.add(e);
        if (e.lamp) {
          e.onPass(this);
          continue;
        }
        const back = sign(e.x - this.x) || this.f;
        this.landed(e, a, a.both ? back : this.f);
      }
    }
  }

  landed(e, a, dir) {
    // a blade hit
    const g = this.g;
    if (
      e.onHit({
        dmg: a.dmg,
        move: a.n,
        committed: !!a.committed,
        charged: !!a.charged,
        push: (a.push || 0) * dir,
        lift: a.lift || 0,
        launch: a.launch || a.heavy,
        dir,
        heavy: a.heavy,
        from: this,
      }) === false
    )
      return;
    // One pulse per triangle impact, including a plunge through a crowd.
    if (g.input?.ps5 && (isChargedStrike(a) || a.n === 'slam') && !a.felt) {
      a.felt = true;
      g.input.haptics?.play('strike');
    }
    // A light cut glancing off a guard shouldn't repeatedly freeze the
    // wind-up. Keep full weight on finishers and real openings.
    const glanced = e.G?.school && e.st === 'fight' && !a.heavy && !a.committed;
    g.stop(a.stop * (glanced ? 0.34 : e.boss ? 0.8 : 1));
    g.shake(a.heavy ? 8 : 3, dir * 5);
    g.combat.landed(a);
    for (const s of this.seams) s.t = Math.min(s.t, 1.2);
    if (!this.ground) {
      this.airAtk = Math.min(3, this.airAtk + 1);
      this.jumps = Math.max(this.jumps, 1);
      if (a.air) {
        this.vy = Math.max(this.vy, 110);
        this.hang = Math.max(this.hang, 0.3);
      }
    }
  }

  // ---- being hit. Passing through a live blade inside a dash is 无厚.
  parried(dir, src, fine) {
    const g = this.g;
    this.inv = Math.max(this.inv, 0.22);
    this.vx = dir * (fine ? 120 : 300);
    if (!this.ground) {
      this.vy = Math.max(this.vy, 160);
      this.hang = 0.3;
      this.airAtk = 3;
    }
    g.input?.haptics?.play(fine ? 'precise' : 'parry');
    this.rig.play('guard', MOVES.guard);
    this.rig.perform(this, 0);
    const { hF, tip } = this.rig.j;
    const x = lerp(hF[0], tip[0], 0.48),
      y = lerp(hF[1], tip[1], 0.48);
    this.t = Math.max(this.t, this.atk.t1);
    this.g.sfx('clang');
    g.stop(fine ? 0.1 : 0.05);
    g.shake(fine ? 9 : 4, dir * 7);
    g.fx.spark(x, y, dir > 0 ? PI : 0, fine ? 22 : 10, [1, 0.95, 0.8, 1], 900, 1);
    g.fx.glint(x, y, [1, 0.96, 0.85, 1], fine ? 0.84 : 0.56);
    for (const s of this.seams) s.t = 0;
    if (fine) {
      this.gain(1);
      if (!src?.paintedBreak) g.fx.feather(x, y, 'guard', this.f);
      g.popAt(this.x, this.cy + 120, '格', {
        size: 8,
        color: '#fff6e0',
        glow: '0 0 20px #ffd48a, 0 0 4px #5a3a00',
        life: 520,
      });
    }
    if (src && src.onParry) src.onParry(this, fine);
    g.combat.guard(src, fine);
    g.teach && g.teach('parry', fine);
  }

  hurt(dmg, dir, src, red, deflectable = false, move) {
    if (this.st === 'dash' || this.outT > 0 || this.perfectT > 0) {
      if (red && !deflectable && src && this.d && this.d[0] * dir < -0.25) this.g.combat.perfect(this, src);
      return 'pass';
    }
    // The first answer to a real flash can arrive while the preceding
    // slash is still recovering. Only the weapon that flashed can take it.
    const reply = src && this.replyTo === src;
    // 格: a cut thrown in time turns a white blade. Red ones do not care.
    if (
      !red &&
      this.turningBlade &&
      (reply || (this.t < T.parry && (!this.atk.linked || (this.t >= this.atk.t0 && this.t < this.atk.t1)))) &&
      !this.safe &&
      (Math.sign(-dir) === this.f || this.atk.both || !this.ground || src?.act?.fromBelow)
    ) {
      if (reply) {
        this.replyTo = null;
        this.buf.atk = this.freshAttack = 0;
      }
      this.parried(dir, src, this.fine && this.t <= TUNE.preciseWindow);
      return 'foil';
    }
    if (this.safe || this.g.god) return null;
    if (this.g.lesson && this.g.lesson.hold(src, red)) return null;
    this.g.combat.counter = null;
    this.g.combat.tells.delete(src);
    this.loseHealth(dmg, move ?? src?.originMove);
    const g = this.g;
    if (dmg > 0) g.input?.haptics?.play('hurt');
    this.to('hurt');
    this.hurtFlag = true;
    this.hurtT = T.hurtT;
    this.inv = T.safe + T.hurtT;
    this.vx = dir * 420;
    this.vy = 380;
    this.ground = false;
    this.f = -dir;
    this.rig.play('hurt', MOVES.hurt);
    // Leave the open hand on the incoming palm until contact releases.
    if (!src?.holdsPalm) this.rig.perform(this, 0);
    for (const s of this.seams.splice(0)) {
      g.fx.petals((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, 5, CYAN, 200, 0.7);
      this.release(s);
    }
    this.syncWings();
    g.stop(0.09);
    if (!src?.paintImpact?.(this)) {
      g.shake(15, dir * 14);
      const blade = src?.sweep?.kind && src.sweep.t < 0.15;
      g.flashHurt(blade ? 0.46 : 1);
      g.sfx('hurt');
      g.fx.petals(this.x, this.cy, 9, [0.75, 0.03, 0.05, 1], 460, 0.3);
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
    }
    return 'hit';
  }

  loseHealth(dmg, move) {
    this.g.trial?.hurt(Math.min(dmg, this.hp), move);
    this.hp = Math.max(0, this.hp - dmg);
    this.g.stat.hurt += dmg;
  }

  // Continuation of the low sweep only. No new stun, knockback or
  // invincibility window: she can still jump or dash out after the hit.
  graze(dmg) {
    this.loseHealth(dmg, 'sweep');
    this.g.flashHurt(0.16);
    if (!this.hp) this.die();
  }

  die() {
    this.dead = true;
    this.to('dead');
    this.vy = 500;
    this.rig.play('down', MOVES.down);
    this.g.onDeath();
  }

  physics(dt, ax) {
    const g = this.g,
      lv = g.level;
    const was = this.ground;
    if (!this.ground) {
      this.hang -= dt;
      const gr =
        this.hang > 0
          ? this.vy > 60
            ? 1500
            : 190
          : Math.abs(this.vy) < 130 && !this.atk
            ? T.g * 0.62
            : this.vy > 0
              ? T.g
              : T.gFall;
      if (this.st !== 'plunge' || this.t < 0.11) this.vy = Math.max(this.vy - gr * dt, -T.vmax);
      if (this.gliding && this.hang <= 0 && this.vy < -T.glide) this.vy = damp(this.vy, -T.glide, 14, dt);
    }
    const oy = this.y,
      ox = this.x;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const wx = g.block(ox, this.x, this.y);
    if (wx !== null) {
      this.x = wx;
      this.vx = 0;
    }
    const [x0, x1] = g.bounds();
    if (this.x < x0) {
      this.x = x0;
      this.vx = 0;
    }
    if (this.x > x1) {
      this.x = x1;
      this.vx = 0;
    }
    let hit = lv.floorAt(this.x, Math.max(oy, this.y) + 10, this.drop, true);
    // toes over the edge are enough
    if (!this.ground && this.drop <= 0 && this.vy < 260 && this.vy > -900 && this.st !== 'plunge') {
      const q = lv.floorAt(this.x + this.f * 16, this.y + T.ledge, 0, true);
      // Ordinary touchdown already reaches the surface. Treating that as
      // a ledge would add 16 units of unrequested travel and erase the impact.
      const reached = hit && this.vy <= 0 && this.y <= hit.y && oy >= hit.y - 12;
      if (q && (!reached || q.y > hit.y + 0.5) && q.y > this.y + 0.5 && q.y - this.y < T.ledge && (ax || q.thin)) {
        this.y = q.y;
        this.vy = 0;
        this.x += this.f * 16;
        hit = q;
        this.rig.squash(3);
      }
    }
    if (this.vy <= 0 && hit && this.y <= hit.y && Math.max(oy, this.y) >= hit.y - 12) {
      const v = -this.vy;
      this.y = hit.y;
      this.vy = 0;
      this.plat = hit;
      this.ground = true;
      this.coy = T.coyote;
      this.jumps = 1;
      this.airAtk = 3;
      this.airUp = 1;
      this.rising = false;
      this.flip = 1;
      if (hit.vx) this.x += hit.vx * dt;
      if (!hit.move && !hit.thin && this.x > hit.x0 + 60 && this.x < hit.x1 - 60) {
        this.safeX = this.x;
        this.safeY = hit.y;
      }
      if (!was) {
        if (this.st === 'plunge') this.slam();
        else {
          this.rig.squash(-clamp(v / 210, 0, 7));
          if (v > 500) {
            g.fx.dust(this.x, this.y, 6, 0);
            g.sfx('land', clamp(v / 1400));
            this.landT = 0.13;
          }
          if (this.st === 'air') this.to('idle');
        }
      }
    } else {
      this.coy -= dt;
      if (this.ground) {
        this.ground = false;
        if (this.st === 'idle') this.st = 'air';
      }
    }
    if (this.y < lv.deep) g.fell();
  }

  slam() {
    const g = this.g;
    this.to('slam');
    this.atk = { t0: 9, t1: 0, next: 0.16, end: 0.3, n: 'slam' };
    this.rig.play('land', MOVES.land);
    g.shake(13, 0, -10);
    g.stop(0.05);
    g.sfx('slam');
    g.fx.impact(this.x, this.y, 190, 0, 30);
    g.fx.dust(this.x - 30, this.y, 8, -1);
    g.fx.dust(this.x + 30, this.y, 8, 1);
    const strike = { n: 'slam', dmg: 18, push: 230, lift: 620, launch: 1, stop: 0.06, heavy: 1 };
    for (const e of g.targets())
      if (Math.abs(e.x - this.x) < 150 + e.w && Math.abs(e.y - this.y) < 90) {
        const d = sign(e.x - this.x);
        this.landed(e, strike, d);
      }
  }

  pose(dt, ax) {
    const r = this.rig,
      sp = Math.abs(this.vx) / T.run;
    let q = 'idle',
      face = this.f,
      m = null,
      k = 26;
    this.landT = Math.max(0, this.landT - dt);
    r.air = !this.ground;
    r.wing =
      this.dead || Math.abs(r.m.r) > 1.2
        ? 0
        : this.gliding
          ? 1
          : this.st === 'dash'
            ? 0.8
            : this.hang > 0 && !this.ground
              ? 0.65
              : 0;
    if (this.st === 'idle') {
      if (sp > 0.12 && (ax || sp > 0.6)) {
        this.run += (dt * Math.abs(this.vx)) / strideLength;
        q = runningFrame(this.run);
        k = 60;
        const s = Math.floor(this.run * 2 + 0.1);
        if (s !== this.stepN) {
          const first = this.stepN < 0;
          this.stepN = s;
          this.g.sfx('step', first);
          // The first push is from the foot already on the ground.
          if (!first) {
            if (this.g.dream.look.dust) this.g.fx.dust(this.x - this.f * 8, this.y, 1, -this.f);
            this.g.ripple && this.g.ripple(this.x);
          }
        }
      }
      if (r.move === 'draw' && ax && sp > 0.1) r.stop();
      if (!r.move && this.ctl) {
        if (r.pose?.leg && sp > 0.35 && (!ax || sign(ax) !== sign(this.vx))) {
          r.brace(sign(this.vx), ax ? 0.109 : 0.113);
        }
        if (this.landT > (ax ? 0.078 : 0.016)) {
          q = ax ? 'glide' : 'land';
          m = { y: -3, r: 0.025 };
          k = 64;
        } else if (r.brake > 0) {
          const u = r.brake / r.brakeLength;
          face = r.brakeFace;
          q = r.slide ? 'glide' : 'skid';
          m = { x: -3 + 4 * u, y: -5 + 5 * u, r: 0.045 * u };
          k = 68;
          // With the new drive already engaged, go straight from the
          // braking leg into the next push-off instead of flashing idle.
          r.brake = Math.max(0, r.brake - dt);
          if (ax && sign(this.vx) === sign(ax) && sp > 0.32 && (!r.slide || u < 0.5)) r.brake = 0;
        }
      } else if (q === 'idle' && this.landT > 0) q = 'land';
    } else if (this.st === 'air') {
      if (this.flip < 1) {
        this.flip = Math.min(1, this.flip + dt / 0.36);
        [q, m] = FLIP(E.io(this.flip));
        k = 90;
        if (this.flip >= 1) {
          r.m.r = 0;
          q = 'apex';
          m = null;
        }
      } else {
        q = this.gliding ? 'apex' : this.hang > 0 ? 'apex' : this.vy > 260 ? 'jump' : this.vy > -330 ? 'apex' : 'fall';
        m = { r: clamp(this.vy * 0.00012, -0.12, 0.1) };
        k = 14;
      }
    }
    if (r.move && r.done && !this.atk && this.st !== 'sheath' && this.st !== 'dash') r.stop();
    if (r.move && this.st === 'air' && !this.atk && r.move !== 'draw' && r.move !== 'guard') r.stop();
    if (this.st !== 'idle') r.brake = 0;
    r.perform(this, dt, q, m, k, face);
  }

  draw(b) {
    if (this.toss) bottle(b, this.toss.x, this.toss.y, this.toss.r, 0.55);
    if (this.heal > 0) b.glow(this.x, this.cy, 150, CELADON, 0.4);
    const r = this.rig;
    if (this.snap) {
      this.snap = 0;
      this.own.reset();
      r.clean = true;
      r.draw(this.own);
      r.clean = false;
      const n = this.own.n * STRIDE;
      this.g.fx.ghost(this.own.d.slice(0, n), [0.25, 0.85, 1], 0.26);
    }
    if (r.open > 0.03) {
      this.wingsOfLight(b, r.open);
    }
    r.tint = this.hurtFlag && this.st !== 'hurt' && Math.sin(this.t * 46) > 0 ? [1.5, 1.7, 1.9, 1] : [1, 1, 1, 1];
    r.draw(b);
  }

  wingsOfLight(b, o) {
    // four paintings of one beat, held or driven by what she is doing
    const w = (this.lw =
        this.lw ||
        Object.assign(new Figure('hero', '', { hip: 0, first: 'wing0' }), { still: true, clean: true, air: true })),
      dash = this.st === 'dash',
      q = dash
        ? 3
        : this.gliding
          ? [0, 1, 1, 2, 1][Math.floor(this.g.t * 7) % 5]
          : this.flip < 1
            ? 2
            : this.vy > 120
              ? 2
              : 1,
      a = (this.rig.m.r || 0) * (dash ? 1 : 0.35);
    w.x = this.x - this.f * (dash ? 6 : 12);
    w.y = this.y + (dash ? 92 : 122);
    w.f = this.f;
    w.fr = 'wing' + q;
    w.t = this.g.t;
    w.m = { x: 0, y: 0, r: a + Math.sin(this.g.t * 9) * 0.04, sx: 0.55 + 0.45 * o, sy: 0.55 + 0.45 * o, k: 0 };
    w.tint = [0.75, 1.05, 1.25, 1];
    w.sheet(b, w.fr, w.m, 0.82 * Math.min(1, o * 1.3));
    b.glow(w.x - this.f * 60, w.y, 170 * o, CYAN, 0.13 * o);
  }

  drawWings(b, t, real) {
    // The four butterflies represent unused marks. Let them follow the
    // sash, making a fan behind the mask whenever the sword comes forward.
    const r = this.rig,
      j = r.j;
    const action = !!(this.atk || this.dashing || this.st === 'hurt' || this.st === 'sheath');
    const fan = (this.fan = damp(this.fan || 0, action || r.pose?.leg ? 1 : 0, action ? 19 : 7, real));
    for (let i = 0; i < this.maxWings; i++) {
      const a = t * 1.36 + (i * TAU) / this.maxWings;
      const side = i % 2 === 0 ? 1 : -1;
      const x = this.x - r.f * lerp(32 + 57 * Math.cos(a), 46 + i * 19 + Math.sin(a) * 9, fan);
      const y =
        this.cy + lerp(34 + 19 * Math.sin(a) + side * 13, 24 + (i - 1.5) * 20 + 8 * Math.cos(a) + side * 2, fan);
      const q = (this.wpos[i] ||= [x, y, 0]);
      const k = hyp(x - q[0], y - q[1]) > 380 ? 50 : 10;
      q[0] = damp(q[0], x, k, real);
      q[1] = damp(q[1], y, k, real);
      const clear = smooth(13, 43, hyp(q[0] - j.head[0], q[1] - j.head[1]));
      const size = (this.st === 'sheath' ? 0.22 : 1) * clear;
      q[2] = damp(q[2], i < this.wings ? size : 0, 15, real);
      if (q[2] > 0.04)
        this.g.fx.butterfly(
          b,
          q[0],
          q[1],
          (11 - 1.8 * fan) * q[2],
          t * 14 + i * 2,
          clamp((x - q[0]) * 0.02, -0.5, 0.5),
          CYAN,
          (0.8 - 0.21 * fan) * (0.4 + 0.6 * clear),
        );
    }
  }
}

export { CYAN, AU, VER };
