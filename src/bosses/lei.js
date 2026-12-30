// 司鼓夜叉 · 雷公: a drummer who keeps his own time. A ring runs from his drum along the ground, never faster, never slower;
// whoever cuts at the first light cuts too early. Sent home (J, when it is there), a ring goes through one skin of the drum. It has two.
// His time can be seen: eight studs round the drum, one lit every beat, and when the eighth is lit he strikes.
// It is his own and not the music's: the world slows down when she sheathes, and he slows down with it.
import { clamp, damp, lerp, sign, PI, TAU, E } from '../util.js';
import { M } from '../batch.js';
import { cutout } from '../drawings/cutout.js';
import { Ring } from '../hazards.js';
import { WATER } from '../level.js';
import { relic, rupture } from '../drawings/relics.js';
import { mark } from '../drawings/strikes.js';
import { roomFor } from './footwork.js';
import { Mid } from './mid.js';
import { blot } from './blot.js';
import { floorMark } from './ge.js';

const BEAT = 0.54,
  ROUND = 8; // beats from one great stroke to the next
const N = {
  name: '雷公',
  sub: '司鼓夜叉',
  hp: 1800,
  need: 24,
  w: 46,
  h: 238,
  cast: 'festival',
  as: 'lei',
  fig: { names: { sleep: 'crush', hurt: 'crush' } },
  // the stroke: two beats of lifting, then the ring; many: and a beat later another, and another
  ring: { wind: 2, v: 620, d: 13, many: [3, 4] },
  half: 0.5, // below this one ring more
  lun: { wind: 0.7, d: 15, near: 300 },
  zhen: { wind: 0.9, up: 0.3, d: 18, r: 185, high: 190 },
  guard: {
    school: '鼓皮',
    answer: '弹回音环',
    punishLimit: 0.315,
    bank: 0.023,
    opening: 0.018,
    rebound: 0.043,
    n: 2,
    through: 0.28,
    hand: 0.4,
    open: 3,
    worth: 1.7,
    tell: { k: [['音环到身前', ''], ['guard'], '打回去，鼓就破一层'], big: '等它走到，再出刀', ps5Big: '等音环到身前' },
  },
};

// After two defeats the same timing that deflects a ring also sends it home.
class ForgivingRing extends Ring {
  onParry(p) {
    super.onParry(p, true);
  }
}

export class Lei extends Mid {
  static is = {
    name: N.name,
    ages: ['开场', '过半血'],
    turn: [N.half],
    moves: { dan: ['单槌', '弹'], san: ['三通鼓', '弹'], lun: ['抡槌', '白'], zhen: ['震地', '地'] },
  };

  constructor(g, o) {
    super(g, o, N);
    if (g.challenge)
      this.G = {
        ...N.guard,
        tell: { big: '先避落点，再格横槌', k: ['等音环近身，单按', ['guard'], '打回去'] },
      };
    this.rig.clean = true;
    this.beat = g.challenge ? 0 : 3; // beats since the last great stroke, with the part of the one that is running. The first round is a short one
    this.studs = 0;
    this.pulse = 0;
    this.skin = N.guard.n;
  }

  *wakes() {
    const g = this.g;
    this.lit = 1;
    g.sfx('alert');
    this.to_('walk0', null, 8);
    yield 0.3;
    // he counts it out once, so that it has been seen
    for (let i = 1; i <= ROUND; i++) {
      this.studs = i;
      this.tap();
      yield 0.15;
    }
    this.to_('over', null, 14);
    yield 0.3;
    this.rig.play('h', [[0.7, 'crush', { sy: 0.8, sx: 1.12 }, {}]]);
    g.sfx('gong');
    g.shake(10);
    this.studs = 0;
    yield 0.6;
    this.to_('walk0', null, 8);
  }

  *leaves() {
    this.lit = 0;
    this.studs = 0;
    this.to_('sleep', { r: 0.02 }, 3);
    this.g.sfx('wood');
    yield 0.8;
  }

  // one beat: everything in the pavilion that can show it shows it
  tap() {
    const g = this.g;
    this.pulse = 1;
    g.sfx('wood');
    this.reverb = { x: this.x, y: WATER + 6, t: 0 };
  }

  get fast() {
    return this.hp < this.maxHp * N.half;
  }

  // until the stroke has to be lifted he has time for a blow or two
  *think(w) {
    const g = this.g,
      p = g.player,
      lift = ROUND - N.ring.wind;
    // Start the reading time after the dialogue and only on the first round.
    if (!this.taught && !g.tries) {
      this.taught = true;
      const hint = (g.hintNow = this.G.tell);
      g.after(9, () => g.hintNow === hint && (g.hintNow = null));
    }
    if (g.challenge && !this.force) return yield* this.challengeBeat(w);
    this.pace(350, 520, 385);
    yield w;
    let m = null;
    while (this.beat < lift || (this.force && this[this.force])) {
      m = this.force || this.blow((lift - this.beat) * BEAT);
      if (m === 'dan' || m === 'san') break;
      this.force = null;
      if (m) {
        this.still();
        this.f = sign(p.x - this.x || 1);
        this.move = this.last = m;
        yield* this[m]();
        this.move = null;
        this.pace(350, 520, 385);
        if (this.force) {
          // in the sandbox (tools/try) he is told to do nothing else: a breath in between, and the count does not run on
          this.beat = 1;
          yield 0.6;
        }
      }
      yield 0.03;
    }
    this.still();
    this.beat = lift; // two whole beats of warning, whatever came before
    this.odd = !this.odd;
    m = this.force || (this.odd ? 'dan' : 'san');
    this.force = null;
    this.move = this.last = m;
    yield* this[m]();
    this.move = null;
    this.next(0.2);
  }

  // Dodge the landing, then meet the side swing. A precise parry may
  // interrupt the swing, but the next downbeat still belongs to the drum.
  *challengeBeat(w) {
    const p = this.g.player;
    if (!this.drumDue) {
      this.pace(350, 520, 385);
      yield w;
      this.still();
      this.move = this.last = 'zhen';
      yield* this.zhen();
      this.drumDue = true;
      this.move = this.last = 'lun';
      this.f = sign(p.x - this.x || 1);
      yield* this.lun();
    }
    this.drumDue = false;
    this.move = null;
    this.still();
    while (this.beat < ROUND - N.ring.wind) yield 0.008;
    // Once a skin has gone, alternate a single note and the full roll.
    this.odd = !this.odd;
    this.move = this.last = this.left === 1 && !this.odd ? 'dan' : 'san';
    yield* this[this.move]();
    // Let the last audible ring reach the far edge before the next jump.
    while (this.g.haz.some((h) => h.from === this && !h.calm && !h.spent && !h.back && (p.x - h.x) * h.dir > 0))
      yield 0.04;
    this.next(0.2);
  }

  get challengeWindow() {
    return (
      !!this.g.challenge &&
      !this.over &&
      !this.open &&
      this.g.haz.some(
        (h) => h.from === this && h.lit && !h.back && !h.spent && !h.gone && (this.g.player.x - h.x) * h.dir >= -34,
      )
    );
  }

  get challengeCue() {
    if (this.challengeWindow) return '单按 J 返环';
    if (this.move === 'zhen') return '避开落点';
    if (this.move === 'lun') return '格开横槌';
    if (this.move === 'san' || this.move === 'dan') return '等环近身';
  }

  // which of them fits into so many seconds
  blow(left) {
    const p = this.g.player,
      d = Math.abs(p.x - this.x);
    // A second side swing into a point-blank guard is too easy to parry by accident.
    if (left >= 1.34 && this.last === 'lun' && d < N.lun.near) return 'zhen';
    if (left >= 1.07 && d < N.lun.near && p.y < 160) return 'lun';
    if (left >= 1.34 && (this.last !== 'zhen' || d > 440)) return 'zhen';
    return null;
  }

  // 单槌, 三通鼓
  *dan() {
    yield* this.drum(1);
  }

  *san() {
    yield* this.drum(N.ring.many[this.fast ? 1 : 0]);
  }

  // Plant before striking. The eye of the ring is still safe for a player
  // who follows him there. No tracking or damage during the retreat.
  *bound() {
    const g = this.g,
      y0 = this.y;
    this.rig.play('l', [[0.33, 'crush', {}, { sy: 0.8, sx: 1.1 }]]);
    yield 0.33;
    const x0 = this.x,
      // Once the player has sent back a note, the next roll keeps the
      // full eight-beat count but travels farther than the single stroke.
      // Pick that landing before leaving the ground.
      changed = g.challenge && this.opened && g.tries < 2,
      distance = changed ? (this.move === 'dan' ? 636 : 885) : 740,
      x = roomFor(this, distance, 610),
      across = (x - g.player.x) * this.f > 0;
    const T = 0.55,
      high = across ? 255 : 86;
    this.fly = 1;
    g.fx.dust(x0, y0, 12, 0);
    g.sfx('jump');
    this.rig.play('l', [[T, 'over', { r: -0.12, sy: 1.07 }, { r: 0.1 }]]);
    let t = 0;
    this.tick = (dt) => {
      const u = clamp((t += dt) / T);
      this.x = lerp(x0, x, E.io(u));
      this.y = y0 + 4 * high * u * (1 - u);
      if (u >= 0.48) this.f = sign(g.player.x - x || this.f);
    };
    yield T;
    this.still();
    this.fly = 0;
    this.x = x;
    this.y = y0;
    this.f = sign(g.player.x - x || this.f);
    g.fx.dust(x, y0, 12, 0);
    this.rig.play('w', [[0.32, 'over', { sy: 0.88 }, { x: -18, r: 0.12 }]]);
  }

  // he lifts it for two beats and strikes on the eighth; the others follow one beat apart
  *drum(n) {
    const g = this.g;
    this.f = sign(g.player.x - this.x || 1);
    if (Math.abs(g.player.x - this.x) < 420) yield* this.bound();
    else
      this.rig.play('w', [
        [BEAT, 'over', { y: 0 }, { x: -8, r: 0.05 }],
        [BEAT, 'over', { x: -8, r: 0.05 }, { x: -18, r: 0.12, sy: 1.05 }],
      ]);
    for (let i = 0; i < n; i++) {
      if (i)
        this.rig.play('w', [
          [0.26, 'crush', { x: 8 }, {}],
          [0.4, 'over', { x: -4 }, { x: -14, r: 0.1 }],
        ]);
      while (this.beat < (i || ROUND)) yield 0.008;
      if (!i) this.beat -= ROUND; // the count begins again on the great stroke
      const notes = this.hitDrum();
      // On the cracked skin a single blow rings twice. Returning the
      // first note at her end silences its echo, even from far away.
      if (n === 1 && this.fast && !this.relief) {
        if (this.muffled) {
          this.muffled = false;
          continue;
        }
        const note = notes.find((q) => (g.player.x - q.x) * q.dir > 0);
        if (!note) continue;
        this.echo = note;
        this.rig.play('w', [
          [0.34, 'crush', { x: 12 }, {}],
          [0.8, 'over', {}, { x: -19, r: 0.12 }],
        ]);
        while (this.beat < 2 && !note.back) yield 0.008;
        this.echo = null;
        if (!note.back && !note.calm) this.hitDrum();
      }
    }
    yield 0.35;
    this.move = null;
  }

  hitDrum() {
    const g = this.g;
    this.rig.play('h', [
      [0.09, 'crush', { sy: 0.78, sx: 1.16, x: 16 }, { x: 10 }],
      [0.9, 'crush', { x: 10 }, { x: 6 }],
    ]);
    this.shook = 1;
    g.shake(9, 0, -8);
    g.sfx('gong');
    g.sfx('slam');
    g.fx.impact(this.x, this.y, 155);
    const Note = g.challenge && g.tries >= 2 ? ForgivingRing : Ring;
    const notes = [1, -1].map((s) => new Note(this, this.x + s * 30, this.y, s, N.ring.v, N.ring.d));
    g.haz.push(...notes);
    return notes;
  }

  // 抡槌: only at whoever stands in the calm eye
  *lun() {
    const g = this.g;
    this.rig.play('w', [
      [0.35, 'side', { x: 0 }, { x: -14, r: 0.04 }],
      [0.6, 'side', { x: -14, r: 0.04 }, { x: -26, r: 0.08 }],
    ]);
    yield* this.white(N.lun.wind);
    const f = this.f;
    this.rig.play('h', [
      [0.1, 'sweep', { sx: 1.2, x: 26 }, { x: 10 }],
      [0.6, 'sweep', { x: 10 }, { x: 6 }],
    ]);
    this.vx = f * 460;
    g.sfx('swing', 4);
    g.shake(6);
    this.arc(0, 130, 140, 330, { a0: 2.9, a1: -0.8, sq: 0.32, life: 0.28 });
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      this.vx = damp(this.vx, 0, 8, dt);
      if (t < 0.13 && !done && this.strike([this.x + f * 140, this.y + 100, 180, 50], N.lun.d, false)) done = 1;
    };
    yield 0.36;
    this.still();
  }

  // 震地: up, and down on the place the ground has shown since he left it
  *zhen() {
    const g = this.g,
      p = g.player,
      Z = N.zhen;
    this.rig.play('w', [[0.4, 'hurt', { sy: 1 }, { sy: 0.86, sx: 1.06 }]]);
    yield Z.up;
    const x0 = this.x,
      y0 = this.y,
      x = clamp(p.x + p.vx * 0.12, this.stage[0] + 90, this.stage[1] - 90),
      T = Z.wind - Z.up;
    this.mark = { x, y: y0, r: Z.r, t: 0, T };
    this.fly = 1;
    this.f = sign(x - x0 || this.f);
    g.sfx('jump');
    this.rig.play('l', [
      [T * 0.7, 'over', { sy: 1.12, sx: 0.94 }, { r: 0.1 }],
      [0.4, 'over', { r: 0.1 }, { r: -0.25 }],
    ]);
    let t = 0;
    this.tick = (dt) => {
      t += dt;
      this.mark.t += dt;
      const u = clamp(t / T);
      this.x = lerp(x0, x, E.io(u));
      this.y = y0 + Z.high * 4 * u * (1 - u);
    };
    yield T - 0.34;
    g.sfx('glint');
    blot(g, x, y0 + 60);
    g.fx.glint(x, y0 + 60, [1, 0.12, 0.05, 1], 1.6);
    yield 0.34;
    this.tick = null;
    this.fly = 0;
    this.mark = null;
    this.x = x;
    this.y = y0;
    this.vy = 0;
    this.rig.play('h', [
      [0.1, 'crush', { sy: 0.7, sx: 1.2 }, {}],
      [0.9, 'crush', {}, {}],
    ]);
    g.shake(20, 0, -16);
    g.sfx('slam');
    g.fx.impact(x, y0, 320);
    g.fx.dust(x, y0, 20, 0);
    this.strike([x, y0 + 50, Z.r - 20, 80], Z.d, true);
    // There is time inside the opening eight beats for a horizontal
    // reply to a player who stayed under the mallet. The beat itself
    // never moves, nor do we shave time off the swing's warning.
    yield !g.challenge && !this.relief && Math.abs(p.x - this.x) < N.lun.near ? 0.24 : 0.43;
  }

  // one of his own rings, come home
  gotBack() {
    const g = this.g;
    if (this.over) return;
    this.rig.flash = 0.08;
    g.shake(10);
    g.sfx('hitBig');
    this.beaten = { x: this.x - this.f * 81, y: this.y + 172, t: 0, f: this.f };
    this.echo = null;
    if (this.open) {
      this.hurtBy(20);
      return;
    }
    this.whole = true;
    this.hurtBy(30);
    this.whole = false;
    if (this.over) return;
    this.advance(N.guard.rebound * this.maxHp);
    g.sfx('break');
    g.popAt(this.x, this.y + 320, '鼓破', { size: 8, color: '#e6f4ff', glow: '0 0 18px #205080', life: 700 });
    this.wear(1);
  }

  // 打闷鼓。Turning the haft stops the echo, never the eight-count
  // or the first live note. Only the note itself strips a skin.
  onParry(p, fine) {
    const rim = this.st === 'fight' && this.move === 'lun' && fine && !this.muffled;
    super.onParry(p, fine);
    if (!rim || this.over) return;
    this.muffled = true;
    this.advance(this.maxHp * 0.019);
    this.reverb = { x: this.x, y: WATER + 6, t: 0 };
    this.g.sfx('wood');
  }

  onBreak() {
    super.onBreak();
    this.studs = 0;
    this.echo = null;
    for (const h of this.g.haz) if (h.from === this && !h.back) h.gone = 1;
    this.g.haz = this.g.haz.filter((h) => !h.gone);
  }

  up() {
    if (this.open) this.muffled = false;
    super.up();
    if (this.g.challenge || this.opened >= 1) {
      this.left = 1;
      this.drumDue = false;
    }
    this.beat = 2;
  }

  // however long he kneels, he gets up once more to be heard with four rings
  hurtBy(d, edge) {
    const was = this.fast,
      least = this.roused ? 0 : this.maxHp * (N.half - 0.04);
    super.hurtBy(least ? Math.min(d, Math.max(0, this.hp - least)) : d, edge);
    this.hp = Math.max(this.hp, least);
    if (!was && this.fast && !this.over && this.st !== 'intro') {
      this.g.brew();
      this.g.sfx('roar');
    }
  }

  update(dt) {
    const was = Math.floor(this.beat);
    if (this.fast && this.st !== 'stun') this.roused = 1;
    if (this.st === 'fight') {
      this.beat += dt / BEAT;
      // The last two studs always give the full two beats of warning.
      if (this.g.challenge && this.move !== 'san' && this.move !== 'dan')
        this.beat = Math.min(this.beat, ROUND - N.ring.wind);
    }
    super.update(dt);
    if (this.st === 'fight') {
      const n = Math.floor(this.beat);
      if (n !== was) this.tap();
      this.studs = this.beat < 1 && this.shook ? ROUND : Math.min(ROUND, Math.floor(this.beat));
      if (this.beat >= 1) this.shook = 0;
    }
    if (this.reverb && (this.reverb.t += dt) > 0.54) this.reverb = null;
    if (this.beaten && (this.beaten.t += dt) > 0.59) this.beaten = null;
    this.pulse = damp(this.pulse, 0, 5, dt);
    this.skin = damp(this.skin, this.left, 9, dt);
  }

  // the drum on his back: two skins, and the studs that count
  back(o) {
    const [hx, hy] = this.rig.artHead || this.rig.j.head,
      x = lerp(this.x, hx, 0.22) - this.f * 81,
      y = lerp(this.y + 177, hy - 35, 0.37),
      beat = this.pulse,
      size = 222 + beat * 6,
      split = this.skin <= 1.5;
    // A rim remains even when the second drumhead has been punched through.
    if (this.skin > 0.5)
      cutout(o, 'festival', split ? 'drum.split' : 'drum.skin', x, y, size * 0.83, size * 0.83, {
        e: 0.09 * beat,
        tint: this.muffled ? [0.63, 0.82, 0.94, 1] : [0.88, 0.76, 0.7, 1],
      });
    cutout(o, 'festival', 'drum.hoop', x, y, size, size);
    for (let i = 0; i < ROUND; i++) {
      const a = PI / 2 - ((i + 0.5) / ROUND) * TAU,
        on = i < this.studs,
        live = on && i === this.studs - 1,
        X = x + Math.cos(a) * size * 0.442,
        Y = y + Math.sin(a) * size * 0.442,
        d = 19 + (live ? 4 * beat : 0);
      cutout(o, 'festival', 'drum.stud', X, Y, d, d, {
        tint: on ? [1.38, 1.13, 0.73, 1] : [0.5, 0.45, 0.49, 1],
        e: on ? 0.75 : 0,
      });
      if (on) o.glow(X, Y, live ? 24 + beat * 24 : 18, [1, 0.75, 0.32, 1], live ? 0.7 + beat * 0.63 : 0.62);
    }
  }

  overlay(b) {
    super.overlay(b);
    if (this.reverb) {
      const { x, y, t } = this.reverb,
        a = clamp(1 - t / 0.54);
      for (const s of [-1, 1])
        mark(b, 'foam', x + s * (54 + 395 * t), y, s * (104 + 103 * t), 16 + 9 * t, 0, a * 0.68, 0.07);
    }
    if (this.echo && !this.echo.back) {
      const x = this.x - this.f * 80,
        y = this.y + 175,
        k = clamp(this.beat / 2);
      relic(b, 'drum', x, y, 175 + 109 * (1 - k), 175 + 109 * (1 - k), 0.52 * (1 - k), 0.29 + 0.29 * k, 0.23);
    }
    if (this.beaten) {
      const { x, y, t, f } = this.beaten;
      rupture(b, x, y, 264, t / 0.46, -f, 'jade');
      relic(
        b,
        'drum',
        x - f * 62 * t,
        y + 123 * t - 214 * t * t,
        187 + 168 * t,
        179 + 157 * t,
        -f * t,
        0.58 * clamp(1 - t / 0.45),
        0.26,
      );
    }
    if (this.mark) floorMark(b, this.mark, this.mark.y);
    if (this.over) return;
    // the lanterns of the pavilion breathe with him
    for (let i = 0; i < 6; i++) {
      const x = lerp(this.stage[0] + 60, this.stage[1] - 60, i / 5),
        y = 436 + (i & 1) * 30,
        k = this.pulse,
        a = 0.045 * Math.sin(this.g.t * 1.9 + i * 0.86);
      b.tube(
        [
          [x, y + 19],
          [x, y + 400],
        ],
        [0.76, 0.76],
        [0.16, 0.075, 0.045, 1],
        M.BODY,
        0,
        0,
      );
      cutout(b, 'festival', 'drum.lantern', x + 29 * a, y - 10, 44, 68, { angle: a, e: 0.08 + 0.22 * k });
      b.glow(x, y, 52 + k * 23, [1, 0.46, 0.12, 1], 0.18 + 0.43 * k);
    }
  }
}
