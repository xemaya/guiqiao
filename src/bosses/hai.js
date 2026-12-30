// 十九年巨牛 · 玉骸: what is left of the ox of nineteen years, put together again out of jade and poured gold. There is no man in it to cut at.
// What it asks: look for the joints. Three of them hold it; each shows its gold line only after one thing it does, and only for so long:
//   前腿  go through its charge (红, K), then along the line above its forelegs
//   脖子  turn its horns (白, J); its head sinks, and the line in its neck lies open, from below or from above
//   脊背  when it stamps (地) jump what comes along the floor: the line on its back lies in the air
// Along the line and home (K, L): the joint hangs loose, and the line goes out. A second time, and that piece falls off, and with it what it did with it.
// Everything else only rings.
import { clamp, damp, PI, rnd, sign } from '../util.js';
import { Batch, M } from '../batch.js';
import { inkPath, rupture, relic } from '../drawings/relics.js';
import { mark } from '../drawings/strikes.js';
import { gapOf, joint } from '../gap.js';
import { rubble } from '../rubble.js';
import { floorMark } from './ge.js';
import { Ox } from './ox.js';
import { Mid } from './mid.js';

const PARTS = ['leg', 'neck', 'spine'],
  WORD = { leg: '腿断', neck: '头落', spine: '脊开' };
const N = {
  name: '十九年巨牛',
  sub: '玉骸',
  hp: 900,
  need: 1e9,
  w: 170,
  h: 262,
  cast: 'valley',
  as: 'jian', // nobody sees this one: ox.js takes its place
  guard: { n: 3, through: 0, open: 2.5, worth: 1 },
  each: 2, // so many times cut along its line, and that piece falls
  open: 2.5, // how long a line shows
  rest: 0.31,
  haste: [1, 0.94, 0.88], // the fewer pieces, the shorter its signs
  chong: { wind: 1.0, d: 18, v: 1500, time: 0.62, slip: 0.14, near: 620 },
  shuai: { wind: 0.75, d: 13, near: 430 },
  ta: { wind: 0.9, d: 16, wave: 9, at: 110, r: 190, near: 460 },
  tuo: { wind: 0.8, d: 14, v: 760, near: 470 },
  chip: 18, // whoever only cuts: after so many blows the nearest line opens by itself
};
const TURN = 0.4, // so long before it runs its direction is settled
  // where the lines lie, in its own measure (it looks to the right): x, y, angle, length
  LINE = { leg: [128, 78, 0, 150], neck: [160, 168, 1.96, 130], spine: [-20, 246, 0, 230] },
  CUT = {
    leg: { big: '前腿', k: [['A/D', 'K'], '横穿金缝，再按', ['L']] },
    neck: { big: '颈下', k: ['站在金缝下，按', ['W', 'K'], '向上穿，再按', ['L']] },
    spine: { big: '脊背', k: ['跳到金缝旁，按', ['A/D', 'K'], '横穿，再按', ['L']] },
  },
  CLOSE = { k: [['L'], '归鞘断骨'] },
  TELL = { k: [['K'], '顺着金缝穿过去', ['L'], '归鞘'], big: '砍石头没有用' };

export class Hai extends Mid {
  static is = {
    name: '十九年巨牛 · 玉骸',
    moves: { chong: ['冲撞', '红'], shuai: ['甩角', '白'], ta: ['踏地', '地'], tuo: ['拖身扫', '白'] },
  };

  constructor(g, o) {
    super(g, o, { ...N, guard: { ...N.guard, tell: TELL } });
    this.rig = new Ox();
    this.own = new Batch(26000);
    this.fr = 'sleep';
    this.has = { leg: N.each, neck: N.each, spine: N.each };
    this.split = { leg: 0, neck: 0, spine: 0 };
    this.lines = {};
    for (const k of PARTS) this.lines[k] = Object.assign(gapOf(this, 0, 0, LINE[k][2], LINE[k][3]), { part: k });
    this.lit_ = null; // the line that shows, and for how long still
    this.chips = 0;
    this.lay();
    this.rig.update(0.001, this.x, this.y, -1, 'sleep');
  }

  // The head extends beyond the point where the hooves stop. Give the
  // camera room to see it without moving the arena or any of the joints.
  get cameraMargin() {
    return 470;
  }

  frameDuel(g) {
    const p = g.player;
    const left = Math.min(this.x - 370, p.x - 168);
    const right = Math.max(this.x + 370, p.x + 168);
    const top = Math.max(435, p.y + 204);
    return {
      tx: (left + right) / 2,
      ty: Math.max(143, top / 2 - 71),
      z: Math.min(1, g.r.halfW / ((right - left) / 2 + 52), g.r.halfH / (top / 2 + 131)),
    };
  }

  get cells() {
    return PARTS.length * N.each;
  }

  get guardDisplay() {
    const l = this.lit_;
    const threaded = this.g.player.seams.some(
      ({ gap }) => gap?.src === this && gap === this.lines[gap.part] && this.has[gap.part] === gap.exposed,
    );
    return {
      name: '玉骨',
      values: PARTS.map((key) => (this.has[key] - this.split[key]) / N.each),
      active: l ? PARTS.indexOf(l.k) : -1,
      cue: this.open ? '断骨' : threaded ? '按 L 归鞘' : l ? CUT[l.k].big + '金缝' : '等金缝',
      time: l && l.t / l.T,
    };
  }

  get gap() {
    return this.lit_ && !this.over ? this.lines[this.lit_.k] : null;
  }

  get challengeWindow() {
    return !!this.g.challenge && !!this.lit_ && !this.over;
  }

  get blocksUltimate() {
    return this.g.challenge && !this.lit_;
  }

  get lost() {
    return PARTS.filter((k) => !this.has[k]).length;
  }

  lay() {
    for (const k of PARTS) {
      const [x, y, a, l] = LINE[k],
        q = this.lines[k];
      q.x = this.x + this.f * x;
      q.y = this.y + y - (k === 'neck' && !this.has.leg ? 26 : 0);
      q.a = this.f > 0 ? a : PI - a;
      q.len = l;
    }
  }

  *wakes() {
    const g = this.g;
    this.lit = 1;
    g.sfx('alert');
    rubble(g, this.x, this.y + 150, 3);
    g.shake(9, 0, -6);
    this.to_('stand', { head: 0.3 }, 5);
    yield 0.35;
    g.sfx('roar');
    yield 0.5;
    this.to_('stand', null, 6);
  }

  // before it falls apart it turns its head
  *leaves() {
    const g = this.g;
    // at the lamp, if there is one: it was an ox once, and is afraid of fire
    const zhu = g.beats && g.beats.who.zhu;
    if (zhu) {
      zhu.come(zhu.behind(190), 34);
      this.f = sign(zhu.x - this.x || 1);
      this.to_('stand', { head: 0.34, body: -0.03 }, 3);
      yield 1.3;
    }
    this.to_('sleep', { head: 0.12 }, 2.5);
    yield 0.9;
    this.lit = 0;
    g.sfx('beng');
    g.shake(12, 0, -8);
    for (const n of ['neck', 'spine', 'ribs', 'leg', 'hind']) {
      this.rig.drop(g, n, n === 'hind' ? -this.f : this.f);
      g.fx.dust(this.x + rnd(-150, 150), this.y, 8, 0);
      yield 0.09;
    }
    yield 0.7;
  }

  // ---- what comes next
  *think(w) {
    const g = this.g,
      p = g.player;
    this.pace(this.has.leg ? 280 : 240, 400, this.has.leg ? 425 : 315);
    const m = this.force || this.choose();
    this.force = null;
    yield w;
    for (let i = 0; i < 160 && Math.abs(p.x - this.x) > N[m].near; i++) yield 0.02;
    this.still();
    this.f = sign(p.x - this.x || 1);
    this.move = this.last = m;
    yield* this[m]();
    // Once a foreleg cracks he can no longer brake after a miss.
    // Slipping between the horns stops the charge. Jumping past him
    // instead makes him turn off the far hoof and come back low.
    if (
      m === 'chong' &&
      this.has.leg === 1 &&
      !this.foiled &&
      !this.relief &&
      !this.ranBack &&
      !p.dead &&
      Math.abs(p.x - this.x) > 235
    ) {
      this.f = sign(p.x - this.x || 1);
      this.ranBack = true;
      this.to_('stand', { body: 0.1, head: -0.31, fore: 0.39 }, 11);
      g.fx.impact(this.x, this.y, 161, -this.f);
      yield 0.22;
      yield* this.chong();
      this.ranBack = false;
    }
    this.move = null;
    this.next(N.rest);
  }

  // what it still has the pieces for; whichever it has not done for longest
  choose() {
    const L = [];
    if (this.has.leg) L.push('chong');
    if (this.has.neck) L.push('shuai');
    if (this.has.spine) L.push('ta');
    if (!this.has.leg) L.push('tuo');
    if (this.g.challenge) return L[(L.indexOf(this.last) + 1) % L.length];
    this.did = this.did || {};
    // from far off it charges, if it did not just do that
    const far = this.has.leg && this.last !== 'chong' && Math.abs(this.g.player.x - this.x) > 560,
      m = far ? 'chong' : L.sort((a, b) => (this.did[a] || 0) - (this.did[b] || 0))[0];
    this.did[m] = this.t;
    return m;
  }

  get haste() {
    return N.haste[Math.min(2, this.lost)];
  }

  // 冲撞
  *chong() {
    const g = this.g,
      p = g.player,
      T = N.chong.wind * this.haste,
      A = (this.aim = { t: 0, T });
    this.foiled = false;
    this.to_('stand', { head: -0.34, body: -0.05, x: -30, y: -6 }, 6);
    this.tick = (dt) => {
      A.t += dt;
      if (A.t < T - TURN) this.f = sign(p.x - this.x || 1);
      this.mod.fore = Math.max(0, Math.sin(A.t * 13)) * 0.3; // it paws the ground
      if (Math.sin(A.t * 13) > 0.96) g.fx.dust(this.x + this.f * 120, this.y, 2, -this.f);
    };
    yield* this.lead(T, true);
    this.aim = null;
    const f = this.f;
    this.going = true;
    g.sfx('roar');
    g.shake(6);
    let t = 0,
      done = 0,
      end = N.chong.time;
    this.to_('walk', { head: -0.42, step: 1.5, y: 4 }, 20);
    this.tick = (dt) => {
      t += dt;
      if (this.foiled && end > t + N.chong.slip) end = t + N.chong.slip; // she went between its ribs: its forelegs give
      const run = t < end;
      this.vx = run ? f * N.chong.v : damp(this.vx, 0, this.foiled ? 13 : 7, dt);
      this.mod.body = Math.sin(t * 24) * 0.05;
      if (run && (t * 20) % 2 < 1) g.fx.dust(this.x - f * 130, this.y, 2, -f);
      if (run && !done) done = this.strike([this.x + f * 130, this.y + 96, 130, 80], N.chong.d, true);
      this.going = run;
    };
    while (t < end + 0.28) yield 0.02;
    this.going = false;
    this.still();
    if (
      this.foiled ||
      (g.challenge &&
        (done !== 'hit' || g.tries >= 2) &&
        (this.has.leg !== 1 || this.ranBack || this.relief || Math.abs(g.player.x - this.x) <= 235))
    )
      yield* this.show('leg');
    else {
      this.to_('stand', { head: -0.2 }, 6);
      yield 0.27;
    }
  }

  // 甩角
  *shuai() {
    const g = this.g;
    this.to_('stand', { head: 0.42, body: 0.04, x: -20 }, 7);
    yield* this.white(N.shuai.wind * this.haste);
    const f = this.f;
    this.to_('stand', { head: -0.42, body: -0.04, x: 46 }, 34);
    this.vx = f * 420;
    g.sfx('swing', 4);
    g.shake(6);
    this.arc(150, 130, 120, 270, { a0: 1.9, a1: -1.1, sq: 0.8, life: 0.26 });
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      this.vx = damp(this.vx, 0, 8, dt);
      if (t < 0.13 && !done) done = this.strike([this.x + f * 250, this.y + 104, 150, 90], N.shuai.d, false);
    };
    yield 0.44;
    this.still();
    if (g.challenge && (done !== 'hit' || g.tries >= 2)) yield* this.show('neck');
  }

  // 踏地: up on its hind legs, and down where the ground has already said so
  *ta() {
    const g = this.g,
      f = this.f,
      T = N.ta.wind * this.haste,
      x = clamp(this.x + f * N.ta.at, this.stage[0] + 40, this.stage[1] - 40);
    this.mark = { x, r: N.ta.r, t: 0, T };
    this.tick = (dt) => (this.mark.t += dt);
    this.to_('stand', { body: 0.36, head: 0.1, fore: 0.5 }, 5);
    yield* this.lead(T, true);
    this.mark = null;
    this.tick = null;
    this.to_('stand', { body: -0.04, head: -0.3, y: -4 }, 38);
    yield 0.04;
    g.shake(20, 0, -16);
    g.sfx('slam');
    g.sfx('beng');
    g.fx.impact(x, this.y, 330, f);
    g.fx.dust(x, this.y, 24, 0);
    // Clear the hoof itself. Simply being off screen or invulnerable
    // when it lands cannot split the spine.
    const reach = N.ta.r - 20,
      p = g.player;
    if (Math.abs(p.x - x) < reach && !p.ground && p.y > this.y + 100) this.fissure('spine', 0.18);
    this.strike([x, this.y + 40, reach, 60], N.ta.d, true);
    for (const s of [1, -1]) g.wave(x + s * 70, this.y, s, N.ta.wave, 0.62);
    yield* this.show('spine');
  }

  // 拖身扫: without its forelegs it throws itself along the floor behind its horns
  *tuo() {
    const g = this.g;
    this.to_('stand', { head: 0.34, x: -34 }, 6);
    yield* this.white(N.tuo.wind * this.haste);
    const f = this.f;
    this.to_('stand', { head: -0.2, x: 40 }, 30);
    this.vx = f * N.tuo.v;
    g.sfx('swing', 4);
    g.sfx('beng');
    this.arc(150, 90, 120, 280, { a0: 2.6, a1: -0.7, sq: 0.4, life: 0.28 });
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      this.vx = damp(this.vx, 0, 5, dt);
      g.fx.dust(this.x + f * 120, this.y, 1, -f);
      if (t < 0.2 && !done && this.strike([this.x + f * 230, this.y + 84, 170, 70], N.tuo.d, false)) done = 1;
    };
    yield 0.46;
    this.still();
    if (g.challenge && this.turned) {
      const k = this.turned;
      this.turned = null;
      yield* this.show(k);
    }
  }

  // ---- the lines
  // it stands there with one of its joints open. Lost to it before: a little longer
  *show(k) {
    if (!this.has[k]) return;
    const g = this.g,
      T = g.challenge ? (k === 'leg' ? 1.45 : 1.75) + Math.min(g.tries, 5) * 0.22 : N.open + (g.tries || 0) * 0.35;
    // The receipt belongs to this piece of jade, not one flash. Waiting
    // for it to glint again is fine, spending it on the next piece is not.
    if (this.lines[k].exposed !== this.has[k]) this.lines[k] = { ...this.lines[k], exposed: this.has[k] };
    this.lit_ = { k, t: T, T };
    this.chips = 0;
    this.still();
    g.sfx('open');
    this.to_(
      'stand',
      { leg: { head: -0.16, body: -0.03, fore: -0.1 }, neck: { head: -0.5 }, spine: { head: -0.24 } }[k],
      9,
    );
    while (this.lit_ && this.lit_.t > 0) {
      this.lit_.t -= 0.02;
      yield 0.02;
    }
    this.lit_ = null;
  }

  opens(k) {
    this.halt();
    this.onBreak();
    this.run(
      (function* (o) {
        yield* o.show(k);
        o.next(0.25);
      })(this),
    );
  }

  onBreak() {
    super.onBreak();
    this.aim = this.lit_ = this.turned = null;
    this.ranBack = false;
    this.going = false;
  }

  onFoiled() {
    if (this.move === 'chong') {
      this.foiled = true;
      this.fissure('leg', 0.18);
    }
  }

  // from close by she is behind it before it runs: that is through it as well, once it can no longer turn
  onPass(p, a) {
    this.g.sfx('mark');
    if (this.move === 'chong' && (this.aim ? this.aim.t > this.aim.T - TURN : this.going)) this.onFoiled();
  }

  onParry(p, fine) {
    if (this.over || this.st === 'stun' || this.lit_) return;
    this.met = fine ? 2 : 1;
    if (fine && (this.move === 'shuai' || this.move === 'tuo')) this.fissure(this.has.neck ? 'neck' : 'spine', 0.18);
    this.rig.squash(1.4);
    if (this.g.challenge) {
      if (this.move === 'tuo') this.turned = this.has.neck ? 'neck' : fine ? 'spine' : null;
      return;
    }
    if (this.has.neck) this.opens('neck');
    else if (fine) this.opens(this.has.leg ? 'leg' : 'spine');
  }

  crossed(s) {
    if (s.gap && s.gap.src === this) s.hits.add(this);
  }

  // Each remaining fracture is a real sixth of the bar. Only the
  // correct line can deepen it, and only its sheath removes the piece.
  fissure(k, depth) {
    if (this.over || !this.has[k] || depth <= this.split[k]) return;
    this.hp -= (this.maxHp / this.cells) * (depth - this.split[k]);
    this.split[k] = depth;
    const q = this.lines[k];
    this.fracture = { x: q.x, y: q.y, a: q.a, t: 0, f: this.f, broken: false };
  }

  onThread(p, gap) {
    if (!gap || gap !== this.gap) return;
    this.fissure(gap.part, 0.42);
    this.g.sfx('perfect');
    this.rig.flash = 0.05;
  }

  // jade rings
  knock(k, heavy) {
    const g = this.g;
    this.rig.flash = 0.03;
    this.rig.squash(heavy ? 1.2 : 0.4);
    g.sfx('qing', 1 + (this.chips % 5));
    this.spent(0.34 * k);
    if (g.challenge || this.lit_ || this.st !== 'fight' || this.move) return;
    this.chips += k;
    if (this.chips >= N.chip) this.opens(PARTS.find((n) => this.has[n]));
  }

  onHit(a) {
    if (this.over) return false;
    this.g.fx.spark(
      this.x - a.dir * 100,
      this.y + rnd(70, 160),
      a.dir > 0 ? PI - 0.4 : 0.4,
      9,
      [0.8, 1, 0.92, 1],
      620,
      0.8,
    );
    this.knock(1, a.heavy);
    return true;
  }

  onCut(n, lines, ins, gold, L = []) {
    if (this.over) return false;
    const S = L.filter(
      ({ gap }) => gap && gap.src === this && gap === this.lines[gap.part] && gap.exposed === this.has[gap.part],
    );
    this.marks.length = 0;
    if (!S.length) {
      // Keep the ordinary refusal cadence. Put the callout above the three jade markers.
      if (this.g.t >= (this.saidAt || -9) + 2.2) {
        this.saidAt = this.g.t;
        this.g.popAt(this.x, this.y + this.h + 132, '只响', {
          size: 6,
          life: 700,
          color: '#fff2cc',
          glow: '0 1px 2px #081d18, 0 0 4px #0c251e, 0 0 8px #0c281f, 0 0 13px #0c281f',
        });
      }
      this.knock(2 * n);
      return false;
    }
    for (const k of PARTS) {
      if (S.some((s) => s.gap.part === k)) this.part(k); // however often she went along it: once each time it shows
      if (this.over) return true;
    }
    return false;
  }

  // 化蝶 finds a joint by itself: the one whose turn it is
  onButterfly() {
    if (this.over || this.blocksUltimate) return false;
    this.part(this.g.challenge ? this.lit_.k : PARTS.find((k) => this.has[k]));
    return true;
  }

  // k comes apart a little further
  part(k) {
    const g = this.g,
      q = this.lines[k];
    if (!this.has[k] || this.over) return;
    this.has[k]--;
    this.hp = Math.max(0, this.hp - (this.maxHp / this.cells) * (1 - this.split[k]));
    this.split[k] = 0;
    this.lit_ = null;
    g.sfx('jie', 3 + this.lost);
    for (const e of [0, PI]) g.fx.spark(q.x, q.y, q.a + e, 18, [1, 0.8, 0.4, 1], 1200, 0.14);
    this.fracture = { x: q.x, y: q.y, a: q.a, t: 0, f: this.f, broken: !this.has[k] };
    if (this.has[k]) {
      this.rig.slack[k] = 1;
      this.rig.squash(2);
      g.shake(7);
      this.off = true; // a moment only
      this.halt();
      this.stunT = 0.42;
      this.st = 'stun';
      return;
    }
    g.popAt(q.x, q.y + 90, WORD[k], { size: 8, color: '#ffe3ae', glow: '0 0 18px #a02020', life: 800 });
    this.rig.drop(g, k, this.f);
    if (this.lost === PARTS.length) return void this.finish();
    this.stagger(0.88);
  }

  // nothing else touches it
  hurtBy() {}

  crush(src, a, dir) {
    this.part(
      PARTS.find((k) => this.has[k]),
      1,
    );
    return this.over;
  }

  finish() {
    if (this.over) return;
    this.lit_ = null;
    super.finish();
  }

  update(dt) {
    super.update(dt);
    if (this.fracture && (this.fracture.t += dt) > 0.6) this.fracture = null;
    if (this.lines) this.lay();
    // The wider framing also admits the completion notice at the
    // entrance. Let it recede while he fights, then return as he falls.
    for (const w of this.g.words.list) {
      if (w.out || w.z === 1 || Math.abs(w.x - this.stage[0]) > this.cameraMargin) continue;
      w.a = damp(w.a, this.over ? 1 : 0.16, 5, dt);
    }
    // A horizontal K cannot enter a raised spine or the slant in the neck.
    // Once the line is threaded only L matters, even if the joint closes.
    const g = this.g;
    if (g.hintNow && g.hintNow !== this.prompt && g.hintNow !== TELL) return;
    const mine = g.player.seams.some((s) => s.gap?.src === this);
    const h = !this.over && !g.seq && g.player.ctl ? (mine ? CLOSE : this.lit_ && CUT[this.lit_.k]) : null;
    if (h || g.hintNow === this.prompt) g.hintNow = this.prompt = h;
  }

  // the red about its head goes with the head
  glow(b) {
    if (this.rig.on.neck) super.glow(b);
  }

  // The three stones with half states are on the life strip. A second
  // row over his spine would cover her hands during a jumping cut.
  pips() {}

  overlay(b) {
    super.overlay(b);
    // A dark hairline follows the plate after the gold goes out. It is
    // shorter than the live joint and has no lit endpoints to aim for.
    if (!this.over && this.st !== 'intro') {
      for (const k of PARTS) {
        if (!this.split[k] || this.lit_?.k === k) continue;
        const q = this.lines[k];
        mark(b, 'crack', q.x, q.y, q.len * (0.28 + this.split[k]), 18, q.a, 0.83, 0, [0.22, 0.33, 0.29]);
      }
    }
    if (this.fracture) {
      const { x, y, a, t, f, broken } = this.fracture;
      rupture(b, x, y, broken ? 269 : 180, t / 0.53, f, 'jade');
      mark(b, 'ore', x, y, 258, 28, a, clamp(1 - t / 0.29), 0.41);
    }
    if (this.gap) {
      const q = this.gap,
        k = clamp(this.lit_.t / this.lit_.T);
      // Even on the last sixth of a second the actual gold never blinks out.
      const age = this.lit_.T - this.lit_.t;
      if (age < 0.45) relic(b, 'jade', q.x, q.y, 174, 156, q.a, clamp(1 - age / 0.45) * 0.57, 0.11);
      // A dark jade recess separates the active joint from the ox's own gold inlay.
      const half = q.len / 2 + 10,
        dx = Math.cos(q.a) * half,
        dy = Math.sin(q.a) * half;
      b.tube(
        [-1, -0.86, 0, 0.86, 1].map((u) => [q.x + u * dx, q.y + u * dy]),
        [2, 7, 9, 7, 2],
        [0.014, 0.054, 0.043, 0.87],
        M.GLOW,
        0,
        0,
      );
      joint(
        b,
        q,
        1,
        0.5 + 0.5 * k,
        this.g.player.seams.some((s) => s.gap === q),
        this.t,
        this.g.env ? this.g.env.ink : 0,
      );
    }
    if (this.aim) {
      const k = clamp(this.aim.t / this.aim.T);
      const end = clamp(this.x + this.f * 999, this.stage[0], this.stage[1]);
      inkPath(b, this.x + this.f * 74, this.y + 90, end, this.y + 90, k, true);
      if (this.ranBack) mark(b, 'danger', this.x + this.f * 174, this.y + 122, this.f * 233, 71, 0.12, k, 0.31);
    }
    if (this.mark) floorMark(b, this.mark, this.y);
  }
}
