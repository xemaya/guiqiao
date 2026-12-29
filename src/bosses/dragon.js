// 纸鸢: a kite as long as a street, and in its belly the one who built it. One hide, a line of bamboo hoops and a single lifeline.
// She can wound its body in flight, but only cutting the supporting lines will bring it down.
// 顺线: the string itself is let down first. It comes slack across the place, draws tight with a crack, and he slides down along it, head first. Where it lies is where not to be.
// 拽落: the same string, once she has been through its knot, is on her blade. The blade going home reels it in, and he comes down at her feet, hoop after hoop, with his lamps out.
import { mark, split } from '../drawings/strikes.js';
import { braid, castDown, strikeRoot, flightPath } from '../drawings/kite-silk.js';
import { clamp, lerp, smooth, damp, hyp, PI, E, rnd, segBox, sign, chance, pick, wrap } from '../util.js';
import { cutout } from '../drawings/cutout.js';
import { Batch, M, STRIDE } from '../batch.js';
import { Figure, stamp, ribbon, frameOf } from '../figure.js';
import { Foe } from '../foes/foe.js';
import { Freed } from '../foes/freed.js';
import { Pillar } from './pillar.js';
import { ExchangeKeeper } from './exchange.js';
import { Harp } from './harp.js';
import { Rule } from '../rules/rule.js';

const RED = [0.9, 0.08, 0.05, 1],
  GOLD = [1, 0.6, 0.16, 1],
  TEAL = [0.05, 0.4, 0.62, 1],
  CREAM = [1, 0.86, 0.66, 1],
  HOT = [1, 0.1, 0.03, 1],
  VER = [1, 0.12, 0.05, 1],
  PALE = [1, 0.93, 0.78, 1];
// units between hoops; units per painted pixel; painted pixels between hoops; scale of the head
const SP = 84,
  K = 0.27,
  HOOP = 316,
  HK = 0.27;
const N = {
  hp: 5800,
  counter: 0.026,
  stringCut: 0.021,
  crash: 0.02,
  need: 24,
  turn: [0.55, 0.24],
  slow: [1, 0.84, 0.88],
  flight: [
    [
      ['spit', 'dive'],
      ['sweep', 'shun'],
      ['coil', 'claw'],
    ],
    [
      ['fire', 'shun'],
      ['spit', 'claw'],
      ['sweep', 'twice'],
    ],
    [
      ['spit', 'bo'],
      ['dive', 'bo'],
      ['claw', 'bo'],
    ],
  ],
  loose: [2.15, 1.9, 2.7],
  // First put her under pressure, then show one loose end as the kite
  // banks low. A missed chance is followed by a different pair of attacks.
  pursuit: [
    [
      ['sweep', 'dive'],
      ['spit', 'shun'],
      ['coil', 'claw'],
    ],
    [
      ['fire', 'shun'],
      ['sweep', 'twice'],
      ['spit', 'claw'],
    ],
    [
      ['dive', 'bo'],
      ['claw', 'bo'],
      ['spit', 'bo'],
    ],
  ],
  slackTime: [1.65, 1.45, 2.35],
  // his body: what one hoop can take, how many he has, how many when he changes;
  // with fewer than `few` left he grows back to `back`
  hoops: { hp: 105, first: 12, soar: 13, few: 6, back: [8, 11, 8] },
  dive: { wind: { first: 0.7, then: 0.5 }, d: 16, v: 1750 }, // twice: three of them in a row
  // still: so long before it cracks the string lies where it will; w: how near it bites; then: from the crack to his head
  shun: { wind: 0.96, still: 0.46, d: 13, w: 22, tall: 112, then: 0.66, from: [450, 380] },
  haul: 0.42, // so long the way down is, at the end of her blade
  claw: { n: [3, 4, 3], wind: { first: 0.56, then: 0.5 }, d: 14 },
  sweep: { wind: 0.68, d: 18, v: 1550, graze: 2, limit: 7 },
  coil: { time: 2.1, d: 15 },
  spit: { n: [8, 11, 9], wind: 0.55, step: [0.13, 0.11, 0.12], d: 11, v: 940 },
  fire: { v: 1140, step: 90, wind: 0.62, d: 14 }, // step: between two flames; wind: how long the ground takes to answer
  // 线: he is held up by one string, tied to one hoop of him; the knot rides `knot` above it. Go up there and through it, and sheathe:
  // he comes down, all of him, along the ground. While it holds, his hoops are pulled tight and a seam only dents them
  guard: {
    school: '线头',
    punishLimit: 0.235,
    answer: '剪断提线',
    bank: 0.022,
    opening: 0.015,
    n: 1,
    through: 0.42,
    open: 2.55,
    worth: 1.5,
    tell: { k: [['W'], '加左右，再按', ['K'], '斜穿蝴蝶结'], big: '找到红金线头' },
  },
  // 折翼: nine silver strings instead of the one. Three of them, and down she comes
  strings: {
    school: '银弦',
    answer: '斜穿三弦',
    punishLimit: 0.25,
    bank: 0.022,
    opening: 0.015,
    n: 3,
    through: 0.42,
    open: 3.25,
    worth: 1.5,
    tell: { k: [['W'], '加左右，再按', ['K'], '斜穿银弦'], big: '剪断三根银弦' },
  },
  bo: { wind: 0.9, d: 15, often: 0.62 },
  bare: 0.72, // all his hoops gone, and the string still whole: that long till he has pulled in new ones
  knot: 165,
  sight: 300, // the knot stays at least this near the middle of the picture; its edge is at 376
  torn: 2, // no more than two ribs lose their anchorage in one fall
  ribScale: [1, 0.55, 0.25],
  slack: 44, // and what cutting one through takes out of him once it does not
};

const fat = (i) => clamp(1.3 - i * 0.045, 0.72, 1.3);
const SCRAP = new Batch(9000);
// Repeated hits used to bleach the whole head and draw a stack of straight,
// luminous bars all along the ribs. Leave the dye visible under the cut.
function scars(b, part) {
  for (let i = Math.max(0, part.cracks.length - 2); i < part.cracks.length; i++) {
    const c = part.cracks[i];
    const alpha = clamp((5 - c.t) * 2) * 0.85;
    mark(b, 'ore', part.x + c.x, part.cy + c.y, 67 * clamp(c.t * 12), 13, c.a, alpha, 0.13);
  }
  for (const m of part.marks) {
    const len = (86 + part.h * 0.34) * clamp(m.t * 14);
    mark(b, 'foam', part.x + m.x, part.cy + m.y, len, 18, m.a, 0.87, 0.19, [0.56, 1.03, 1.1]);
  }
}

class Seg extends Foe {
  // one hoop of the body
  constructor(g, o) {
    super(g, { hp: N.hoops.hp, w: 42, h: 84, ...o });
    this.boss = true;
    // They cannot drop health, kills, or wings, even in ordinary play.
    this.bodyPart = true;
    this.awake = true;
    this.noShadow = true;
    this.a = 0;
    this.own = new Batch(4200);
    this.k = 0;
    this.fl = 0;
    this.p0 = this.p1 = null;
    this.u = 69 + (this.i % 6) * HOOP;
  }

  // while the strings are up they are what a slanting dash is for
  get aside() {
    return this.d.aside;
  }

  onPass(p, a) {
    super.onPass(p, a);
    this.d.bladeDamage(1.5, false);
  }

  onHit(a) {
    const g = this.g;
    if (this.gone) return false;
    this.fl = 0.08;
    this.strain(a.dmg);
    if (a.reflected) this.d.repel(this);
    this.d.ribDamage(a.dmg * 0.6, a.from?.atk || (a.from || a.reflected ? a : null));
    this.crack(a.heavy ? 2 : 1);
    g.sfx(a.heavy ? 'hitBig' : 'hit');
    g.fx.spark(this.x, this.cy, a.dir > 0 ? 0.3 : PI - 0.3, 9);
    if (this.hp <= 0 && !this.d.over) this.snap([[this.x, this.cy, rnd(-1, 1)]], a.dir, false);
    return true;
  }

  strain(dmg) {
    const d = this.d;
    if (!d.open || d.over || d.torn >= N.torn) return;
    this.hp -= dmg;
    if (this.hp <= 0) d.torn++;
  }

  onCut(n, lines, ins, gold) {
    const d = this.d;
    if (this.gone || d.over) return false;
    const bite = (d.open ? N.slack : 20) + 8 * n + gold * 20 + this.spend() * 16;
    this.fl = 0.08;
    this.marks.length = 0;
    this.strain(32 * n + 14 * gold);
    d.ribDamage(bite * this.g.combat.cutScale, this.g.seq);
    if (this.hp <= 0 && !d.over) this.snap(lines, sign(this.x - this.g.player.x), true);
    return false;
  }

  onParry(p, fine) {
    this.d.onParry(p, fine);
  }

  snap(lines, dir, clean) {
    this.gone = true;
    this.fl = 0;
    SCRAP.reset();
    this.draw(SCRAP);
    this.vx = this.d.vx * 0.3;
    this.g.slay(this, lines, dir, 0.6, clean);
    this.d.lost(this);
  }

  update(dt) {
    this.t += dt;
    this.mend(dt);
    this.fl -= dt;
    this.k = damp(this.k, 1, 5, dt);
    for (const m of this.marks) m.t += dt;
    const p = this.g.player;
    if (!p.seams.length && this.marks.length && p.st !== 'sheath' && p.st !== 'dash') this.marks.length = 0;
  }

  draw(b) {
    const o = this.own;
    o.reset();
    if (!this.p0) return;
    const D = this.d,
      hot = D.hot,
      c = [this.x, this.cy],
      A = this.p0,
      Z = this.p1,
      up = D.side,
      P = [],
      e = 0.22 * smooth(0, 0.08, this.fl),
      tn = D.tint(hot),
      w0 = fat(this.i) * this.k;
    // As two hoops double back after a pull the quadratic can reverse
    // its tangent inside one panel. Limit the bend by the panel's half
    // width, keeping both joins and the physical rib exactly where they are.
    const mx = (A[0] + Z[0]) / 2, my = (A[1] + Z[1]) / 2;
    const span = Math.hypot(Z[0] - A[0], Z[1] - A[1]);
    const radius = frameOf('kite', 'body').o[1] * K * w0;
    const maxOffset = Math.min(span * 0.15, span * span / Math.max(1, 7 * radius));
    const bend = Math.min(1, maxOffset / Math.max(1e-6, Math.hypot(c[0] - mx, c[1] - my)));
    for (let i = 0; i <= 5; i++) {
      const t = i / 5,
        weight = 2 * (1 - t) * t * bend;
      P.push([
        lerp(A[0], Z[0], t) + weight * (c[0] - mx),
        lerp(A[1], Z[1], t) + weight * (c[1] - my),
        w0 * (1 - 0.035 * t),
      ]);
    }
    if (this.claw) {
      const sw = D.swing && this.claw === 1 ? D.swing : 0,
        idle = -2.5 - (this.sag || 0) * 0.5 + Math.sin(this.t * 2.2 + this.i) * 0.14,
        an = sw > 1 ? -0.95 : lerp(idle, 1.05, E.io(sw));
      this.limb(o, c, D.ang, up, an, 0.19 * this.k, tn, e);
    }
    ribbon(o, 'kite', 'body', P, { k: K, kx: SP / HOOP, u0: this.u, up: -up, tint: tn, e });
    // Just visible through a single backlit panel, between the hoops.
    if (this.i === 1 && !this.tail && this.k > 0.1) {
      const size = this.k * 55;
      o.glow(c[0], c[1], size * 0.89, [1, 0.66, 0.32, 1], 0.34 * D.wick);
      cutout(o, 'sky', 'kite.inner', c[0], c[1], size * 0.9 * up, size, {
        angle: this.a + (up < 0 ? PI : 0),
        alpha: 0.78,
        tint: [0.42, 0.31, 0.26, 1],
      });
    }
    if (this.tail) {
      const T = frameOf('kite', 'tail'),
        a = Math.atan2(Z[1] - c[1], Z[0] - c[0]),
        co = Math.cos(a),
        si = Math.sin(a),
        k = 0.2 * this.k,
        t = this.t;
      stamp(
        o,
        'kite',
        'tail',
        (x, y) => {
          const X = (T.o[0] - x) * k,
            r = X / 420,
            Y = (T.o[1] - y) * k * -up + Math.sin(t * 6 - X * 0.018) * 46 * r * r;
          return [Z[0] + co * X - si * Y, Z[1] + si * X + co * Y];
        },
        { tint: tn, e },
      );
    }
    const m = o.n * STRIDE;
    b.d.set(o.d.subarray(0, m), b.n * STRIDE);
    b.n += o.n;
    if (hot > 0.2) b.glow(c[0], c[1], 90, HOT, hot * 0.22);
  }

  limb(o, c, ang, up, an, k, tn, e) {
    const q = frameOf('kite', 'claw'),
      a = ang + an * up,
      co = Math.cos(a),
      si = Math.sin(a),
      nx = Math.sin(ang) * up,
      ny = -Math.cos(ang) * up,
      x0 = c[0] + nx * 26,
      y0 = c[1] + ny * 26;
    stamp(
      o,
      'kite',
      'claw',
      (x, y) => {
        const X = (x - q.o[0]) * k,
          Y = (q.o[1] - y) * k * up;
        return [x0 + co * X - si * Y, y0 + si * X + co * Y];
      },
      { tint: tn, e },
    );
  }

  overlay(b) {
    scars(b, this);
  }
}

// where the string is tied. She can fly at it as she flies at a lantern
class Knot extends Foe {
  constructor(g, o) {
    super(g, { w: 26, h: 56, ...o });
    this.lamp = true;
    this.lit = 0;
  }

  get aim() {
    return this.d.phase < 3 && this.d.left > 0 && this.d.challengeWindow && !this.d.furled;
  }

  onPass(p) {
    if (!this.aim || !p?.dashing) return;
    this.d.claimEnd();
    this.lit = 1;
    this.g.sfx('qing', 4);
    this.g.fx.fracture(this.x, this.cy, p?.f);
  }

  onHit() {
    return false;
  }

  // The anchor is a lamp for targeting, but moves with its owner. Its
  // initial position may be beyond the normal foe update radius forever.
  update() {}

  follow(dt) {
    this.t += dt;
    this.lit = Math.max(0, this.lit - dt * 0.7);
    if (this.aim) {
      // The cord swings independently of the head. Once paid out it does
      // not track the player or jump between hoops if one breaks.
      const w = this.d.window;
      this.x = w.x + Math.sin(this.t * 3.6) * 12;
      this.y = w.y + Math.sin(this.t * 4.5) * 8 - this.h / 2;
      return;
    }
    const s = this.on;
    if (!s) return;
    const x = s.x + Math.sin(this.t * 2.3) * 5,
      [l, r] = this.d.lock;
    this.x = this.d.st === 'intro' ? x : clamp(x, l + 60, r - 60);
    // near the top of the picture the string is shorter: what has to be cut must never be out of sight
    const c = this.g.cam;
    this.y = s.cy + clamp(c.y + N.sight / c.zoom - s.cy, -110, N.knot) - this.h / 2;
  }

  draw() {}

  // in front of him, whichever way he winds
  overlay() {}

  show(b) {
    if (!this.aim) return;
    const x = this.x,
      y = this.cy,
      k = 1 + Math.sin(this.t * 5) * 0.07 + this.lit * 0.3;
    const w = this.d.window;
    // The two gold tips close around the actual clasp as the opportunity
    // runs out. Once caught the same knot stays on the line until the click.
    const squeeze = clamp(w.left / w.duration);
    const first = !w.caught && this.d.phase === 1 && !this.d.breachCount;
    const reveal = first ? clamp(1 - (w.duration - w.left) / 0.48) : 0;
    const size = 88 * (0.9 + 0.1 * k);
    // A fitted ink underprint separates the clasp from the pale sky.
    // It never changes the target bounds or keeps the clasp open.
    if (first) {
      mark(
        b,
        'knot',
        x,
        y - 1,
        size * 1.085,
        size * 1.18,
        Math.sin(this.t * 4.5) * 0.068,
        0.78,
        0,
        [0.2, 0.15, 0.19],
        0.508,
        0.585,
      );
      b.glow(x, y, 60 + 56 * reveal, GOLD, 0.42 * reveal);
    }
    if (!w.caught) {
      for (const f of [-1, 1]) {
        const r = size * 0.47 + 23 * squeeze + 42 * reveal ** 2;
        mark(b, 'ore', x + f * r, y, -f * (13 + 17 * squeeze), 13, f * 0.2, 0.97, 0.36);
      }
    }
    b.glow(x, y, 48, GOLD, w.caught ? 0.62 : 0.25);
    mark(
      b,
      'knot',
      x,
      y,
      size,
      size * 1.09,
      Math.sin(this.t * 4.5) * 0.068,
      1,
      0.11 + 0.17 * this.lit,
      null,
      0.508,
      0.585,
    );
    if (w.caught) mark(b, 'clang', x, y, 64, 30, 0, 0.95, 0.35, null, 0.5, 0.33);
  }
}

const WATCH = { big: '线结未露', k: ['避开连招，等它低飞'] },
  WATCH_STRINGS = { big: '弦未垂', k: ['先避红弦，再斜穿银弦'] },
  DOWN = { big: '线断了', k: ['空中按', ['S', 'J'], '落斩'] };
const SNIP = { k: [['L'], '归鞘断线'] },
  PLUCK = { k: [['L'], '归鞘断弦'] },
  STRIKE = { big: '线断了', k: ['靠近纸鸢，按', ['J'], '追击'] },
  MORE = {
    1: { big: '还差一根银弦', k: N.strings.tell.k },
    2: { big: '还差两根银弦', k: N.strings.tell.k },
  };

// A seam through the knot is heard when the blade goes home.
class Tether extends Rule {
  draw(b) {
    const cord = this.d?.cord;
    if (!this.g.combat.ultimate && cord?.k > 0 && cord.k < 0.23)
      castDown(b, ...this.d.mouth(), cord.x, 0, cord.k, 0.23, N.shun.w);
  }

  step(dt) {
    const d = this.d,
      g = this.g,
      p = g.player;
    if (!d || d !== g.bossFoe || d.over) return;
    // Give each phase its own first instruction, including a chapter replay.
    // Leave unrelated prompts alone, particularly the final pillar.
    if (this.phase !== d.phase || (d.phase === 3 && d.left > 0 && d.left < this.left)) {
      if (this.phase && g.hintNow === N.guard.tell) g.hintNow = null;
      this.read = 6;
    }
    this.phase = d.phase;
    this.left = d.left;
    const reminder = g.hintNow === d.G.tell && g.hintNow !== this.prompt;
    if (g.hintNow && g.hintNow !== this.prompt && !reminder) return;
    let h = null;
    if (p.ctl && !p.dead && !g.seq && !g.combat.ultimate && !g.talk.on) {
      if (d.open) {
        this.read = 0;
        h = p.y > 110 ? DOWN : STRIKE;
      } else if (d.st === 'fight' && d.left > 0) {
        const strings = d.phase === 3;
        const caught = strings ? !!d.harp.sheath(p.seams) : !!this.sheath(p.seams);
        if (caught) h = strings ? PLUCK : SNIP;
        else if (d.challengeWindow) h = strings ? MORE[d.left] || d.G.tell : d.G.tell;
        else if (this.read > 0 || reminder) {
          this.read -= dt;
          h = strings ? WATCH_STRINGS : WATCH;
        }
      }
    }
    if (h || this.prompt || reminder) g.hintNow = this.prompt = h;
  }

  sheath(S) {
    const d = this.d;
    return d && d.knot.aim && S.some((s) => s.hits.has(d.knot) && d.ownsEnd(s)) ? { d } : null;
  }

  click(seq, mine) {
    if (mine) mine.d.unstring();
  }
}

export class Dragon extends ExchangeKeeper {
  static is = {
    name: '纸鸢',
    ages: ['鲲', '鹏', '折翼'],
    turn: N.turn,
    moves: {
      dive: ['俯冲', '白'],
      claw: ['爪', '白'],
      coil: ['盘身', '红'],
      spit: ['剑羽', '弹'],
      sweep: ['贴地冲', '红'],
      shun: ['顺线', '红'],
      twice: ['连冲三次', '白', 2],
      fire: ['落火', '地', 2],
      bo: ['拨弦', '红', 3],
    },
  };

  constructor(g, o) {
    super(g, { name: '纸鸢', hp: N.hp, w: 62, h: 96, need: N.need, ...o }, N.guard);
    this.turns = N.turn;
    this.noShadow = true;
    this.zoom = 0.82;
    this.mid = (o.lock[0] + o.lock[1]) / 2;
    this.px = this.mid + 900;
    this.py = 640;
    this.ang = PI;
    this.spd = 0;
    this.hot = 0;
    this.jaw = 0;
    this.path = [];
    this.segs = [];
    this.season = 0;
    this.own = new Batch(8000);
    this.st = 'intro';
    this.fl = 0;
    this.side = -1;
    this.swing = 0;
    this.lx = this.ly = 0;
    for (let i = 0; i < 260; i++) this.path.push([this.px + i * 9, this.py + Math.sin(i * 0.05) * 60]);
    this.place();
    this.grow(N.hoops.first);
    this.furled = true;
    this.window = null;
    this.pursuit = this.exchange = 0;
    this.flights = new Set();
    this.wick = 1; // how bright his lamps burn
    this.repels = 0;
    this.doused = false;
    this.cord = null; // the string, let down across the place
    this.wound = 0; // so long her blade has had it
    this.haul = this.slip = null;
    this.snaps = [];
    this.knot = new Knot(g, { x: this.px, y: this.py, d: this });
    g.foes.push(this.knot);
    g.rule(Tether).d = this;
    this.harp = g.rule(Harp);
    this.harp.of(this);
    this.tie();
    this.run(this.enter());
  }

  get aside() {
    return (this.phase > 2 || this.knot?.aim) && !this.open && !this.over;
  }

  get cy() {
    return this.py;
  }

  tint(hot) {
    const g = this.phase > 1 ? 1 : 0,
      k = 0.5 + 0.5 * this.wick;
    return [
      (1 + g * 0.24 + hot * 0.45) * k,
      (1 + g * 0.02 - hot * 0.28) * k,
      (1 - g * 0.3 - hot * 0.4) * (0.62 + 0.38 * this.wick),
      1,
    ];
  }

  place() {
    this.x = this.px + Math.cos(this.ang) * 120;
    this.y = this.py + Math.sin(this.ang) * 120 - this.h / 2;
  }

  grow(n) {
    while (this.segs.length < n) {
      const i = this.segs.length,
        s = new Seg(this.g, { x: this.px, y: this.py, d: this, i, claw: i === 1 ? 1 : i === 6 ? 2 : 0 });
      this.segs.push(s);
      this.g.foes.push(s);
    }
    if (!this.segs.some((s) => s.claw === 1)) this.segs[Math.min(1, this.segs.length - 1)].claw = 1;
    this.follow(9);
  }

  lost(s) {
    this.segs = this.segs.filter((q) => q !== s);
    this.segs.forEach((q, i) => (q.i = i));
    this.squeal = 0.5;
    if (this.knot && this.knot.on === s) this.tie();
    // The paper body can be shredded without cutting its supporting
    // thread. Regrow it in flight instead of reporting a false break.
    if (!this.segs.length && !this.over && this.st === 'fight') this.mending = N.bare;
  }

  // the string is made fast to another hoop, somewhere in the middle of him
  tie() {
    const L = this.segs.filter((s) => s.i > 1 && s.i < 8 && s !== this.knot.on);
    this.knot.on = pick(L.length ? L : this.segs.length ? this.segs : [this]);
  }

  // A first rematch tests the same fight. Only repeated losses grant
  // the existing assistance, without repeating the entrance dialogue.
  get relief() {
    return this.g.tries >= 3 ? this.g.tries : 0;
  }

  get challengeWindow() {
    return !!this.window && this.window.left > 0 && this.st === 'fight' && !this.over;
  }

  get guardDisplay() {
    if (this.challengeWindow) return { time: this.window.left / this.window.duration };
  }

  get guardCue() {
    if (this.window?.caught) return '归鞘';
    if (this.challengeWindow) return this.phase === 3 ? '斜穿银弦' : '斜穿线结';
    if (this.floor) return '跳起或迎穿';
    if (this.sweepRun?.caught) return '跳开或穿出';
    if (this.cord && !this.cord.k) return '避开红线';
    if (this.g.combat.tells.get(this)?.melee) return '格开白光';
    if (this.volleying || this.g.shots.some((s) => s.from === this && !s.spent && !s.back)) return '单按 J 返剑羽';
    if (this.last === 'fire' && this.g.haz.some((h) => h.wait > h.t)) return '避开地火';
    return '先避连招';
  }

  get blocksUltimate() {
    return !this.open && !this.challengeWindow;
  }

  claimEnd() {
    const w = this.window;
    if (!w || w.caught) return;
    w.caught = true;
    // A crossing on the final frame must still allow time to press L.
    w.left = Math.max(0.9, w.left);
  }

  ownsEnd(s) {
    return this.challengeWindow && s.kiteRound === this.window;
  }

  onDashStep(p, x0, y0) {
    if (this.phase === 3 && this.challengeWindow) this.harp.track(p, x0, y0, this.window);
  }

  crossed(s) {
    super.crossed(s);
    if (!this.challengeWindow) return;
    if (!s.free && (s.hits.has(this.knot) || s.harp?.length)) {
      this.claimEnd();
      s.kiteRound = this.window;
    }
  }

  // Only the bank at the end of an exchange frees the cord.
  payOut() {
    if (!this.furled || this.phase > 2 || !this.challengeWindow) return;
    this.furled = false;
    this.knot.follow(0);
    this.knot.lit = 1;
    this.g.sfx('qing', 4);
    this.g.fx.fracture(this.knot.x, this.knot.cy, this.side);
  }

  unstring() {
    if (!this.knot.aim) return;
    const g = this.g,
      k = this.knot;
    g.sfx('snip');
    g.sfx('beng');
    this.slip = null;
    g.fx.petals(k.x, k.cy, 20, [RED, GOLD], 520, 0.6);
    g.popAt(k.x, k.cy + 80, '断线', { size: 8, color: '#ffe3ae', glow: '0 0 20px #d03a10', life: 800 });
    this.fell = { t: 0, x: k.x, y: k.cy };
    this.wear(1);
  }

  recover() {
    super.recover();
    this.repels = 0;
    this.doused = false;
    this.lastRepel = null;
    this.riposte = this.hp < this.beforeFall;
    this.beforeFall = undefined;
    this.furled = true;
    this.window = null;
    this.pursuit = 0;
    for (const s of this.segs) s.hp = s.maxHp;
    this.fell = this.haul = this.slip = null;
    this.wound = 0;
    this.snaps = [];
    for (const s of this.segs) s.droop = 0;
    if (this.phase > 2) this.harp.string();
    else this.tie();
  }

  // A single blade passing through several folded ribs has only one cutting
  // edge. Keep a small benefit for a long clean line, without multiplying
  // every mark, charge and stagger bonus by the number of overlapping ribs.
  ribDamage(amount, action) {
    if (!action || this.lastEdge !== action) {
      this.lastEdge = action;
      this.crossings = 0;
    }
    const scale = N.ribScale[this.crossings++] || 0;
    if (scale) this.bladeDamage(amount * scale, true, action);
  }

  portion(left) {
    if (!this.g.challenge && this.relief) return left;
    const limit = this.g.challenge ? (this.phase === 3 ? 0.16 : 0.2) : this.G.punishLimit;
    return left / Math.max(1, Math.ceil(left / (this.maxHp * limit) - 1e-7));
  }

  // Only the feather that actually hits him, a clean guard, or a dash
  // against a live red attack counts. A fan hitting together pays once.
  repel(part = this) {
    if (this.repels >= 2 || (this.lastRepel != null && this.t - this.lastRepel < 0.42)) return;
    if (!this.advance(this.maxHp * N.counter)) return;
    this.repels++;
    this.lastRepel = this.t;
    this.doused = true;
    part.fl = 0.11;
    this.squeal = 0.32;
    this.g.fx.add({ x: part.x, y: part.cy, stamp: 'sparks', size: 1.38, life: 0.19, r: this.ang });
    this.g.sfx('snag');
  }

  onFoiled() {
    this.repel();
  }

  // The severed cord draws the kite toward the cut instead of letting
  // the head slide out of the arena. The fall belongs to this same break.
  expose() {
    const g = this.g,
      p = g.player;
    super.expose();
    if (!this.open) return;
    const side = sign(this.px - p.x || 1);
    this.haul = {
      t: 0,
      x0: this.px,
      y0: this.py,
      x1: clamp(p.x + side * 180, this.lock[0] + 130, this.lock[1] - 130),
      line: this.phase < 3,
    };
    this.spd = 0;
    this.squeal = 0.5;
    g.sfx('wind');
    this.torn = 0;
    this.beforeFall = this.hp;
    this.lastBeat = false;
    this.lastEdge = null;
    this.stunT += N.haul;
    this.breakTime = this.stunT;
    // The crash sets up the follow-up. It never crosses a phase or wins
    // a battle if the player releases the controls after every pull.
    this.banked = Math.min(this.banked, this.bankLimit) + this.maxHp * N.crash;
  }

  // some of the nine have been cut through
  plucked(n) {
    if (this.phase < 3 || !this.challengeWindow) return;
    n = Math.min(n, this.window.limit - this.window.taken, this.left);
    if (n <= 0) return;
    this.poise += 1;
    // each of the three is made fast to a hoop of his. It gives, and that much of him hangs
    for (let j = 0; j < n && this.left - j > 0; j++) this.gives(Math.ceil(this.left - j) - 1);
    this.window.taken += n;
    this.advance(this.maxHp * N.stringCut * n);
    this.window.caught = false;
    if (this.window.taken >= this.window.limit) this.window.left = 0;
    this.wear(n);
  }

  // the hoops his last three strings are tied to
  held(j) {
    const L = this.segs;
    return L.length ? L[Math.min(L.length - 1, 1 + j * 3)] : null;
  }

  gives(j) {
    const s = this.held(j),
      g = this.g;
    if (!s) return;
    this.snaps.push({ x: s.x, y: s.cy, t: 0 });
    for (const q of this.segs)
      if (Math.abs(q.i - s.i) < 3) q.droop = Math.max(q.droop || 0, 1 - Math.abs(q.i - s.i) * 0.32);
    this.squeal = 0.6;
    g.fx.petals(s.x, s.cy, 14, [CREAM, GOLD], 380, 0.4);
    g.fx.dust(s.x, s.cy - 40, 5, 0);
    g.shake(6);
  }

  // all the strings there are, at one stroke
  onButterfly(power) {
    if (this.blocksUltimate) return false;
    if (!this.open) {
      if (this.phase > 2) this.harp.catchOne();
      else this.unstring();
      return true;
    }
    return super.onButterfly(power);
  }

  // steer: turn toward a point, never faster than `turn`
  fly(tx, ty, v, turn, dt) {
    const a = Math.atan2(ty - this.py, tx - this.px),
      d = wrap(a - this.ang);
    this.ang = wrap(this.ang + clamp(d, -turn * dt, turn * dt));
    this.spd = damp(this.spd, v, 4, dt);
  }

  *enter() {
    const g = this.g;
    g.player.ctl = false;
    g.cam.look = [this.mid, 0.8];
    g.sfx('whale');
    const wide = (dt) =>
      this.fly(this.mid + Math.cos(this.t * 1.1) * 560, 380 + Math.sin(this.t * 2.2) * 150, 700, 3.2, dt);
    this.tick = wide;
    yield 1.0;
    if (!g.tries) {
      this.tick = (dt) =>
        this.fly(this.mid + 270 + Math.cos(this.t * 1.7) * 200, 350 + Math.sin(this.t * 1.7) * 130, 430, 3.4, dt);
      yield* this.talk(this.script.in);
      this.tick = wide;
    }
    g.ui.chapter('纸鸢', '', 2600);
    g.sfx('gong');
    yield 1.2;
    this.want = 0.3;
    this.squeal = 1;
    g.sfx('roar');
    g.shake(10);
    yield 1.0;
    this.want = 0;
    g.cam.look = null;
    g.player.ctl = true;
    this.st = 'fight';
    this.next(0.6);
  }

  next(w) {
    this.halt();
    this.st = 'fight';
    this.run(this.think(w));
  }

  // A parried move exits through recoil() instead of the end of think().
  // Count it when the actual wind-up starts, so turning a blade still
  // advances the exchange, without revealing the knot on the first parry.
  *think(w) {
    const g = this.g,
      set = this.by(g.challenge ? N.pursuit : N.flight),
      k = this.by(N.slow);
    // Crowding a grounded kite invites one rising claw. It is a real
    // white response, not one of the two moves that unlock the knot.
    const near = Math.abs(g.player.x - this.px) < 380 && g.player.y < 290;
    const rising =
      this.riposte || (this.exchange >= 2 && this.exchange - (this.lastRake ?? -2) >= 2 && this.last !== 'claw');
    this.riposte = false;
    if (rising && near && !this.force && !this.relief && !this.pursuit) {
      this.last = 'claw';
      this.lastRake = this.exchange;
      this.want = this.swing = 0;
      yield* this.claw(k, true);
      return this.next(0.09);
    }
    // Commit to the entire pair before the first cue. First two passes
    // teach the anchor flight. Read the player's position on later ones,
    // never change the second move on a parry or during a flash.
    if (!this.pursuit || !this.pair) {
      // Rotate all three approaches. Position breaks ties; a player
      // camping one edge cannot suppress the feathers or the oil run.
      if (!this.exchange || this.flights.size === set.length) this.flights.clear();
      const first = this.phase === 1 ? 2 : 1;
      // The story's first two rematches open from another angle. The
      // practice room keeps its opener reproducible for repeated drills.
      const offset = this.phase === 1 && !this.relief ? g.tries || 0 : 0;
      if (this.exchange < first || this.relief) this.pair = set[(this.exchange + offset) % set.length];
      else {
        const p = g.player,
          edge = Math.abs(p.x - this.mid) > 435;
        const options = set.filter((q) => q !== this.pair && !this.flights.has(q));
        const wanted = near ? 'claw' : edge ? 'spit' : p.y > 95 ? 'dive' : null;
        const pressure = options.find((q) => q.includes(wanted));
        this.pair = pressure && chance(0.64) ? pressure : pick(options);
      }
      this.flights.add(this.pair);
    }
    const attacks = !g.challenge && g.tries >= 3 ? [this.pair[1]] : this.pair;
    this.want = 0;
    this.swing = 0;
    if (this.pursuit < attacks.length) {
      this.tick = (dt) => this.fly(this.mid, 350, 530, 4.5, dt);
      yield Math.min(w, this.relief ? 0.34 : this.pursuit ? 0.1 : 0.21);
      if (g.player.dead) return;
      const m = this.force || attacks[this.pursuit];
      this.force = null;
      this.last2 = this.last;
      this.last = m;
      if (m === 'claw') this.lastRake = this.exchange;
      this.pursuit++;
      yield* this[m](k);
      if (this.pursuit < attacks.length) return this.next(0.16);
    }
    this.pursuit = 0;
    this.exchange++;
    yield* this.dip();
    this.next(0.12);
  }

  *dip() {
    const g = this.g,
      p = g.player,
      [l, r] = this.lock;
    // Let the first loose end lead back into the arena. Later banks
    // alternate shoulders when there is room. Commit before turning,
    // so following the line works and blindly going centre does not.
    const inside = p.x > this.mid ? -1 : 1;
    const reverse = this.phase < 3 && this.exchange % 2 === 0 && !this.relief && Math.abs(p.x - this.mid) < 335;
    const side = reverse ? -inside : inside;
    const x0 = this.px,
      y0 = this.py;
    const tx = clamp(p.x + side * 340, l + 115, r - 115);
    const span = clamp(hyp(x0 - tx, y0 - 145) / 1550, 0.36, 0.91);
    const facing = side > 0 ? PI + 0.1 : -0.1;
    const start = this.ang;
    let elapsed = 0;
    this.want = 0;
    this.spd = 0;
    this.tick = (dt) => {
      const u = clamp((elapsed += dt) / span),
        k = E.io(u);
      this.px = lerp(x0, tx, k);
      this.py = lerp(y0, 145, k) + 55 * Math.sin(PI * u);
      this.ang = wrap(start + wrap(facing - start) * k);
    };
    yield span;
    const duration = this.by(g.challenge ? N.slackTime : N.loose) + Math.min(3, this.relief) * 0.24;
    const w = (this.window = {
      x: tx - side * 118,
      y: 299,
      left: duration,
      duration,
      caught: false,
      taken: 0,
      limit: g.tries >= 3 ? 3 : 2,
    });
    this.spd = 0;
    this.px = tx;
    this.py = 145;
    this.ang = facing;
    if (this.phase < 3) this.payOut();
    else g.sfx('qing', 5);
    this.tick = (dt) => {
      if (!g.seq) w.left -= dt;
      const t = duration - w.left;
      this.px = tx - side * 34 * Math.sin(t * 1.8);
      this.py = 145 + 16 * Math.sin(t * 3.8);
      this.ang = wrap(facing + 0.09 * Math.sin(t * 3.3));
    };
    while (w.left > 0) yield 0.008;
    this.window = null;
    this.furled = true;
    this.knot.lit = 0;
    this.tick = null;
    g.sfx('silk');
  }

  *go(x, y, v, tmax) {
    this.tick = (dt) => this.fly(x, y, v, 5, dt);
    for (let t = 0; t < tmax && hyp(this.px - x, this.py - y) > 70; t += 0.05) yield 0.05;
  }

  // straight down the line of sight. The head can be knocked away
  *dive(k, quick) {
    const g = this.g,
      p = g.player,
      s = p.x > this.mid ? -1 : 1;
    if (!quick) yield* this.go(clamp(p.x + s * 640, this.lock[0] + 40, this.lock[1] - 40), 430, 1000, 1.1);
    const L = (this.line = { t: 0, T: (quick ? N.dive.wind.then : N.dive.wind.first) * k });
    this.want = 0.35;
    this.tick = (dt) => {
      L.t += dt;
      this.spd = damp(this.spd, -50, 9, dt);
      if (L.t < L.T - 0.18) L.a = Math.atan2(p.cy - this.py, p.x + p.vx * 0.1 - this.px);
      this.ang = wrap(this.ang + clamp(wrap(L.a - this.ang), -9 * dt, 9 * dt));
      this.jaw = 1;
    };
    const settle = Math.max(0, L.T - 0.49);
    if (settle) yield settle;
    yield* this.white(L.T - settle, this.early(), () => this.mouth());
    this.line = null;
    yield* this.plunge();
  }

  // A distant dive takes about 0.28 s to arrive. At head height that
  // travel can vanish. Sample the remaining approach before the outer
  // arc appears, and give a point-blank target the whole white cue.
  early() {
    const p = this.g.player,
      dx = this.px - p.x,
      dy = this.py - p.cy,
      dist = hyp(dx, dy),
      closing = clamp((p.vx * dx + p.vy * dy) / Math.max(1, dist), 0, 850),
      travel = Math.max(0, dist - 280 - closing * 0.45) / 1350;
    return p.y > 95 && dist < 620 ? 0.34 : clamp(0.34 - travel, 0.06, 0.34);
  }

  // head first the way he is pointing, up again before the ground
  *plunge() {
    const g = this.g;
    g.sfx('dash', 1);
    g.sfx('roar');
    g.shake(8);
    let flight = 0,
      turn = false;
    this.tick = (dt) => {
      flight += dt;
      this.jaw = 1;
      this.spd = damp(this.spd, N.dive.v, 16, dt);
      if (this.py < 74 && Math.sin(this.ang) < 0) {
        this.ang = wrap(this.ang + sign(Math.cos(this.ang)) * 9 * dt);
        g.shake(3);
        if (chance(dt * 40)) g.fx.dust(this.px, 0, 2, 0);
      }
      this.bite(N.dive.d, false);
      const dir = Math.cos(this.ang);
      turn = (dir < 0 && this.x < this.lock[0] + 12) || (dir > 0 && this.x > this.lock[1] - 12);
    };
    while (flight < 0.62 && !turn) yield 0.008;
    this.want = 0;
    this.tick = (dt) => this.fly(this.mid, 430, 950, turn ? 9 : 5.5, dt);
    yield 0.42;
  }

  // 顺线: the string comes down slack across the place, its end on the ground where she is. It lies still, and cracks tight; then he slides down it.
  // Under his chin, or out of its way, or through it and then a blade to his jaw
  *shun(k) {
    const g = this.g,
      p = g.player,
      B = N.shun,
      [l, r] = this.lock,
      s = p.x > this.mid ? -1 : 1;
    yield* this.go(clamp(p.x + s * B.from[0], l + 30, r - 30), B.from[1], 1250, 0.8);
    const T = B.wind * k,
      C = (this.cord = { t: 0, T, x: p.x, k: 0, s }),
      // he hangs where he is while it goes down: neither sinks nor drifts over her
      X = clamp(p.x + s * B.from[0], l + 30, r - 30),
      hang = (dt) => {
        this.spd = damp(this.spd, 0, 14, dt);
        this.px = damp(this.px, X, 3.2, dt);
        this.py = damp(this.py, B.from[1], 5, dt);
      };
    this.want = 0.4;
    g.sfx('silk');
    this.tick = (dt) => {
      C.t += dt;
      if (C.t < T - B.still) C.x = damp(C.x, clamp(p.x, l + 6, r - 6), 15, dt);
      hang(dt);
      const a = Math.atan2(10 - this.py, C.x - this.px);
      this.ang = wrap(this.ang + clamp(wrap(a - this.ang), -7 * dt, 7 * dt));
    };
    yield* this.lead(T, true);
    // tight, all at once
    C.k = 0.001;
    g.sfx('beng');
    g.sfx('shing');
    g.shake(9);
    g.fx.dust(C.x, 0, 9, 0);
    for (let i = 1; i < 6; i++) g.fx.petals(...this.along(i / 6), 3, [RED, GOLD], 420, 0.4);
    let met = 0;
    this.tick = (dt) => {
      C.k += dt;
      hang(dt);
      if (met || C.k > 0.12) return;
      // all of her that stands: it does not pass over her shoulder
      const [x0, y0] = this.mouth(),
        w = B.w;
      if (segBox(x0, y0, C.x, 0, p.x - w, p.y - 6, p.x + w, p.y + B.tall))
        met = p.hurt(B.d, sign(p.x - C.x || -s), this, true);
    };
    yield 0.14;
    this.want = 0.2;
    this.jaw = 1;
    const settle = Math.max(0, B.then * k - 0.14 - 0.49);
    if (settle) yield settle;
    yield* this.white(B.then * k - 0.14 - settle, this.early(), () => this.mouth());
    this.ang = Math.atan2(74 - this.py, C.x - this.px);
    yield* this.plunge();
    this.cord = null;
  }

  // a place on it, from his mouth (0) to the ground (1); slack it hangs through
  along(u) {
    const C = this.cord,
      [x, y] = this.mouth(),
      sag = C.k ? 0 : 1 - smooth(0.12, 0.98, C.t / C.T);
    return [lerp(x, C.x, u), lerp(y, 4, u) - Math.sin(PI * u) * 150 * sag * (1 - 0.35 * u)];
  }

  // 拨弦: three of the strings begin to shiver, and turn red; then they come all the way down
  *bo(k) {
    const g = this.g,
      p = g.player;
    const o = rnd(9);
    this.tick = (dt) =>
      this.fly(this.mid + Math.sin(this.t * 0.9 + o) * 380, 470 + Math.sin(this.t * 2 + o) * 50, 420, 3, dt);
    // Do not pluck a string before the player can see and cut it.
    while (this.harp.L.some((q) => !q.cut && q.k < 0.82)) yield 0.03;
    this.want = 0.5;
    this.harp.hum(p.x + p.vx * 0.15, N.bo.wind * k);
    yield* this.lead(N.bo.wind * k, true);
    this.want = 0;
    this.harp.strike(N.bo.d);
    yield 0.75;
  }

  *twice(k) {
    yield* this.dive(k);
    yield* this.dive(k, 1);
    yield* this.dive(k, 1);
  }

  // Bank toward her exposed side. The last third of a second belongs
  // to her: the head, attack direction and reach all commit together.
  *claw(k, rising = false) {
    const g = this.g,
      p = g.player,
      B = N.claw,
      n = rising ? 1 : this.by(B.n) - (this.relief ? 1 : 0);
    for (let i = 0; i < n; i++) {
      let s = sign(this.px - p.x || 1);
      if (p.x + s * 160 < this.lock[0] || p.x + s * 160 > this.lock[1]) s = -s;
      const fromX = this.px,
        fromY = this.py;
      const aimX = () => clamp(p.x + s * 202 + clamp(p.vx * 0.09, -52, 52), this.lock[0] + 38, this.lock[1] - 38);
      const aimY = () => clamp(p.y + 186, 186, 545);
      const approach = clamp(hyp(aimX() - fromX, aimY() - fromY) / 1670, 0.1, i ? 0.38 : 0.69);
      let t0 = 0;
      this.spd = 0;
      this.tick = (dt) => {
        const u = clamp((t0 += dt) / approach);
        this.px = lerp(fromX, aimX(), E.io(u));
        this.py = lerp(fromY, aimY(), E.io(u)) + Math.sin(PI * u) * (rising ? 26 : 48);
        const a = Math.atan2(p.cy - this.py, p.x - this.px);
        this.ang = wrap(this.ang + clamp(wrap(a - this.ang), -11 * dt, 11 * dt));
      };
      yield approach;
      const wind = Math.max(0.5, (i ? B.wind.then : B.wind.first) * k);
      let elapsed = 0;
      this.tick = (dt) => {
        elapsed += dt;
        this.swing = clamp(elapsed / wind);
        if (elapsed >= wind - 0.34) return;
        this.px = damp(this.px, aimX(), 15, dt);
        this.py = damp(this.py, aimY(), 13, dt);
        this.ang = Math.atan2(p.cy - this.py, p.x - this.px);
      };
      yield* this.white(wind, 0.34, () => this.mouth());
      const f = -s;
      this.swing = 1.6;
      g.sfx('swing', 4);
      let t = 0,
        done = 0;
      const cx = this.px + f * 150,
        cy = this.py - 90;
      for (let j = 0; j < 3; j++)
        g.fx.slash({
          x: this.px + f * (40 + j * 26),
          y: this.py - 40 - j * 22,
          a0: f > 0 ? 1.5 : PI - 1.5,
          a1: f > 0 ? -1.5 : PI + 1.5,
          sq: 0.9,
          brush: 'ore',
          rin: 130 + j * 34,
          rout: 158 + j * 40,
          c: [1, 0.78, 0.42, 1],
          life: 0.24,
        });
      g.shake(6);
      this.tick = (dt) => {
        t += dt;
        this.px += f * 520 * dt * (1 - clamp(t / 0.25));
        this.spd = 0;
        this.swing = 1.6;
        if (t < 0.15 && !done && Math.abs(p.x - cx) < 170 && Math.abs(p.cy - cy) < 170) {
          if (p.hurt(N.claw.d, f, this, false)) done = 1;
        }
      };
      yield this.relief ? 0.36 : 0.23;
      this.swing = 0;
    }
    this.tick = (dt) => this.fly(this.mid, 420, 900, 4, dt);
    yield rising ? 0.12 : 0.21;
  }

  // along the ground from one side to the other
  *sweep(k) {
    const g = this.g,
      s = g.player.x > this.mid ? -1 : 1,
      x0 = s > 0 ? this.lock[0] - 190 : this.lock[1] + 190;
    yield* this.go(x0, 140, 1250, 1.5);
    this.px = x0;
    this.py = 78;
    this.ang = s > 0 ? 0 : PI;
    this.spd = 0;
    const F = (this.floor = { t: 0, T: N.sweep.wind * k, from: s });
    this.want = 0.5;
    this.tick = (dt) => {
      F.t += dt;
      this.spd = 0;
    };
    yield* this.lead(F.T, true);
    this.floor = null;
    this.want = 1;
    g.sfx('wind');
    g.sfx('roar');
    // Only a hit by the head opens the trailing contacts. A clean jump
    // or crossing clears this entire pass, even if she lands on its tail.
    this.sweepRun = { dir: s, caught: false, hits: new Set(), age: 0, tail: 0 };
    this.tick = (dt) => {
      this.jaw = 1;
      this.spd = damp(this.spd, N.sweep.v, 8, dt);
      this.ang = s > 0 ? 0 : PI;
      this.py = 78 + Math.sin(this.px * 0.011) * 10;

      if (chance(dt * 60)) g.fx.dust(this.px, 0, 1, -s);
    };
    yield (this.lock[1] - this.lock[0] + 380) / N.sweep.v + 0.14;
    this.want = 0;
    this.tick = (dt) => this.fly(this.mid, 460, 950, 3.4, dt);
    yield 0.5;
    this.sweepRun = null;
  }

  *coil(k) {
    // round and round her, then tight
    const g = this.g,
      p = g.player;
    let cx = p.x,
      cy = 215,
      a = Math.atan2(this.py - cy, this.px - cx),
      R = 340;
    yield* this.go(cx + Math.cos(a) * R, cy + Math.sin(a) * 220, 1050, 0.9);
    let t = 0;
    const T = N.coil.time * k;
    this.tick = (dt) => {
      t += dt;
      if (t < T - 0.5) cx = damp(cx, clamp(p.x, this.lock[0] + 200, this.lock[1] - 200), 2, dt);
      const w = (t < T ? 3.5 : 7) / k;
      a += w * dt;
      R = t < T ? 330 : damp(R, 104, 7, dt);
      const sq = t < T ? 0.62 : 0.85,
        x = cx + Math.cos(a) * R,
        y = Math.max(60, cy - (t < T ? 0 : 60) + Math.sin(a) * R * sq);
      this.ang = Math.atan2(y - this.py, x - this.px);
      this.spd = hyp(x - this.px, y - this.py) / dt;
      this.want = t > T - 0.5 ? (t > T ? 1 : 0.5) : 0;
      if (t > T) this.touch(N.coil.d);
    };
    yield T - 0.5;
    this.eye = { x: cx, y: cy - 40, start: this.t };
    yield* this.lead(0.5, true);
    this.eye = null;
    g.sfx('silk');
    yield 0.62;
    this.want = 0;
    this.spd = 700;
    this.tick = (dt) => this.fly(this.mid, 450, 850, 4, dt);
    yield 0.4;
  }

  *spit(k) {
    const g = this.g,
      p = g.player,
      s = p.x > this.mid ? -1 : 1;
    yield* this.go(this.mid + s * 540, 370, 1100, this.furled ? 0.48 : 0.85);
    const n = this.relief ? this.by([5, 8, 5]) : this.by(N.spit.n) + (g.challenge ? 2 : 0);
    this.tick = (dt) => {
      this.spd = damp(this.spd, 40, 8, dt);
      const a = Math.atan2(p.cy - this.py, p.x - this.px);
      this.ang = wrap(this.ang + clamp(wrap(a - this.ang), -4 * dt, 4 * dt));
      this.py += Math.sin(this.t * 4) * 40 * dt;
      this.jaw = 1;
    };
    this.glintJaw(false);
    yield N.spit.wind * k;
    // A volley fans around a fixed aim. A step beats the whole group;
    // the next one takes a fresh bearing. The copper feathers carry oil.
    this.volleying = true;
    let angle, aimX, aimY;
    for (let i = 0; i < n; i++) {
      const q = this.mouth(),
        slot = i % 4;
      if (slot === 0) {
        aimX = p.x + clamp(p.vx * 0.17, -118, 118);
        aimY = p.cy - 10;
      }
      const oil = !this.relief && (slot === 1 || (slot === 3 && this.phase > 1));
      if (oil) {
        // Bracket her last position, even by a wall. A shallow shot
        // aimed over her head would fly out of the arena without igniting.
        const flank = clamp(aimX + s * (slot === 1 ? 96 : -86), this.lock[0] + 40, this.lock[1] - 40);
        angle = Math.atan2(-q[1], flank - q[0]);
      } else angle = Math.atan2(aimY - q[1], aimX - q[0]) + [0, -0.124, 0.115, -0.036][slot] * s;
      // Keep every feather and its advertised bearing. A counter extinguishes
      // the oil on the next copper feather, never a fire already on the floor.
      const quenched = oil && this.doused;
      if (quenched) this.doused = false;
      g.shoot(q[0], q[1], angle, N.spit.v, N.spit.d, this, oil && !quenched);
      g.sfx('bow');
      g.fx.add({ x: q[0], y: q[1], size: 0.88, c: quenched ? TEAL : GOLD, life: 0.135, stamp: 'sparks', r: angle });
      this.spd = -90;
      yield this.relief ? 0.21 * k : slot === 3 ? 0.245 : this.by(N.spit.step) * k;
    }
    this.volleying = false;
    yield 0.16;
  }

  // A reflected feather never ignites. Keep the marked tiles apart
  // and stop laying hazards before the knot is offered.
  kindle(x, y) {
    const g = this.g;
    if (this.st !== 'fight' || this.window || this.over || this.relief) return;
    if (g.haz.some((h) => h.wait && Math.abs(h.x - x) < 79)) return;
    g.burstUp(x, y, 11, 210, 46, 0.62);
  }

  // flies over and lets the lamp oil fall; the ground answers a moment later
  *fire(k) {
    const g = this.g,
      s = g.player.x > this.mid ? -1 : 1,
      x0 = s > 0 ? this.lock[0] - 100 : this.lock[1] + 100;
    yield* this.go(x0, 500, 1250, 1.3);
    this.px = x0;
    this.ang = s > 0 ? 0 : PI;
    this.glintJaw(true);
    this.want = 0.6;
    let next = x0 + s * 160;
    this.tick = (dt) => {
      this.jaw = 1;
      this.ang = s > 0 ? 0 : PI;
      this.spd = damp(this.spd, N.fire.v, 4, dt);
      this.py = damp(this.py, 500, 3, dt);
      if ((this.px - next) * s > 0) {
        const q = this.mouth();
        g.fx.petals(q[0], q[1], 5, HOT, 300, 0.6);
        g.burstUp(next, 0, N.fire.d, 250, 50, N.fire.wind);
        next += s * (this.relief ? 118 : N.fire.step - (g.challenge ? 9 : 0));
      }
    };
    yield (this.lock[1] - this.lock[0] + 200) / N.fire.v + 0.32;
    // As the leading flames die the oil caught under the tail catches
    // again. It warns where she stood, never under a retargeted location.
    if (!this.relief) {
      const centre = clamp(g.player.x, this.lock[0] + 150, this.lock[1] - 150);
      for (let i = -2; i <= 2; i++) g.burstUp(centre + i * s * 95, 0, 12, 218, 44, 0.76 + i * 0.055);
    }
    this.want = 0;
    this.tick = (dt) => this.fly(this.mid, 430, 800, 4, dt);
    yield 0.48;
  }

  glintJaw(red, lead) {
    this.g.combat.signal(this, red, lead, () => this.mouth());
    const q = this.mouth();
    this.g.sfx('glint');
    this.g.fx.glint(q[0], q[1], red ? VER : PALE, 1.8, true);
  }

  bite(dmg, red) {
    const p = this.g.player;
    if (this.bit > 0) return;
    if (Math.abs(p.x - this.x) < 96 && Math.abs(p.cy - this.cy) < 104) {
      const h = p.hurt(dmg, sign(Math.cos(this.ang)), this, red);
      if (h) this.bit = 0.5;
    }
  }

  // One wound, not a dozen new knockbacks. Each low hoop still passing
  // through her after she regains control can scrape once. A late escape
  // ends the run. Never cancel the player's invulnerability to other foes.
  sweepContact(dt) {
    const run = this.sweepRun,
      g = this.g,
      p = g.player;
    if (!run) return;
    if (!run.caught) {
      if ((p.x - this.x) * run.dir > 48) return;
      const hit = p.y < 78 && p.hurt(this.relief ? 15 : N.sweep.d, run.dir, this, true);
      if (hit !== 'hit' || p.dead || this.relief) this.sweepRun = null;
      else run.caught = true;
      return;
    }
    run.age += dt;
    if (p.dead || p.dashing || p.st === 'sheath' || g.seq || !p.ctl || p.y >= 78 || run.age > 1.08) {
      this.sweepRun = null;
      return;
    }
    for (const seg of this.segs) {
      if (seg.gone || seg.cy > 125 || seg.vx * run.dir < 220 || run.hits.has(seg) || Math.abs(p.x - seg.x) > 44)
        continue;
      run.hits.add(seg);
      if (run.age < 0.48 || p.st === 'hurt' || g.god) continue;
      const cost = N.sweep.graze + (g.challenge ? 1 : 0);
      p.graze(cost);
      g.fx.spark(p.x, p.cy, run.dir > 0 ? PI : 0, 5, GOLD, 430, 0.3);
      g.shake(2);
      if (++run.tail === 1) g.sfx('snag');
      if (p.dead || run.tail >= N.sweep.limit) {
        this.sweepRun = null;
        return;
      }
    }
  }

  touch(dmg) {
    const p = this.g.player;
    if (this.bit > 0) return;
    for (const q of [this, ...this.segs]) {
      const y = q === this ? this.py : q.cy;
      if (Math.abs(p.x - q.x) < 48 && Math.abs(p.cy - y) < 92) {
        const h = p.hurt(dmg, sign(Math.cos(this.ang)), this, true);
        if (h) this.bit = 0.5;
        return h;
      }
    }
  }

  onParry(p, fine) {
    if (this.over || this.st === 'stun') return;
    if (fine) this.repel();
    this.poise += fine ? 2 : 1;
    this.whole = true;
    this.bladeDamage(fine ? 26 : 12);
    this.whole = false;
    this.fl = 0.1;
    this.squeal = 0.5;
    if (this.over) return;
    this.poise = Math.min(this.poise, this.need * 0.98);
    const f = sign(this.px - p.x || 1);
    this.halt();
    this.onBreak();
    this.st = 'fight';
    this.run(this.recoil(f, fine));
  }

  *recoil(f, fine) {
    this.tick = (dt) => {
      this.spd = damp(this.spd, 0, 9, dt);
      this.px += f * 260 * dt;
      this.py = damp(this.py, fine ? 150 : 240, 3, dt);
      this.jaw = 1;
      const a = f > 0 ? PI - 0.5 : 0.5;
      this.ang = wrap(this.ang + clamp(wrap(a - this.ang), -7 * dt, 7 * dt));
    };
    yield this.g.challenge ? (fine ? 0.52 : 0.27) : fine ? 0.68 : 0.36;
    this.next(0.3);
  }

  onBreak() {
    this.volleying = false;
    this.sweepRun = null;
    this.window = null;
    this.furled = true;
    this.line = this.floor = this.eye = this.cord = null;
    this.want = 0;
    this.swing = 0;
    if (this.harp) this.harp.quiet();
  }

  finish() {
    if (this.over) return;
    const g = this.g;
    this.over = true;
    this.halt();
    this.onBreak();
    this.st = 'end';
    this.phase = 3;
    this.hp = 0;
    this.harp.off();
    for (const h of g.haz) h.gone = 1;
    g.haz = [];
    g.hintNow = null;
    g.slow = 1.4;
    g.stop(0.2);
    g.shake(20);
    g.sfx('gong');
    this.segs.slice().forEach((s, i) =>
      g.after(0.25 + i * 0.09, () => {
        if (!s.gone) s.snap([[s.x, s.cy, rnd(-1, 1)]], chance(0.5) ? 1 : -1, true);
      }),
    );
    const n = this.segs.length;
    this.run(this.fall_(n));
    const p = g.player;
    let sd = sign(this.px - p.x || 1);
    if (Math.abs(p.x + sd * 300 - this.mid) > 560) sd = -sd;
    this.tick = (dt) => {
      this.spd = damp(this.spd, 0, 3, dt);
      this.py = damp(this.py, 186, 1.5, dt);
      this.px = damp(this.px, p.x + sd * 300, 1.7, dt);
      const a = sd < 0 ? -0.12 : PI + 0.12;
      this.ang = wrap(this.ang + clamp(wrap(a - this.ang), -2.6 * dt, 2.6 * dt));
    };
  }

  // the head comes down and splits, and there is somebody in it: she hangs on the last string there is. Behind her, out of the clouds, the axle
  *fall_(n) {
    const g = this.g,
      p = g.player;
    yield 0.7 + n * 0.09;
    p.ctl = false;
    g.cam.look = [(this.x + p.x) / 2, 0.6];
    p.f = sign(this.x - p.x || 1);
    this.squeal = 0.7;
    yield 0.9;
    const L = [
      [this.x, this.py, 0.5],
      [this.x, this.py, -0.7],
    ];
    this.draw(new Batch(9000));
    g.slay(this, L, 1, 0.5, true);
    g.fx.petals(this.x, this.py, 70, [RED, GOLD, CREAM, TEAL], 700, 0.4);
    this.tick = null;
    const x = p.x < this.mid ? this.mid + 230 : this.mid - 230;
    this.axle = new Pillar(x, 24, 1500, { w: 118, art: ['sky', 'court.axle'], tint: [1, 0.96, 0.87, 1] });
    this.her = new Figure('sky', 'kite', { lamp: 0, hip: 78, first: 'glide', scale: 0.94 });
    this.her.clean = true;
    this.hangingSince = this.t;
    // The skein pays out from the rim on the player's side, so that a
    // person in front of the pale column never looks impaled by it.
    this.offset = sign(p.x - x || 1) * 128;
    Object.assign(this, { bare: 1, x, y: 300, w: 22, h: 156, f: sign(p.x - x || 1), vx: 0, vy: 0, hang: 1 });
    this.y0 = 300;
    yield 0.8;
    this.axle.up = 1;
    g.cam.look = [x, 0.7, 60];
    p.f = sign(x - p.x || 1);
    g.sfx('whale');
    yield 1.6;
    yield* this.part(
      180,
      [x, 0.35],
      (q) => {
        q.x = x;
        q.y = 82;
      },
      { k: [['K'], '穿过母轴上的金缝'] },
    );
  }

  // the axle stops. Ten thousand eight hundred strings let go at once; and there is a wind up here, and it lets them down
  *apart() {
    const g = this.g,
      p = g.player,
      X = this.x;
    p.ctl = false;
    this.broken();
    g.slow = 1.2;
    g.sfx('beng');
    g.sfx('slam');
    g.shake(24);
    this.axle.fall(g, 82);
    p.f = sign(X - p.x || 1);
    g.cam.look = [(X + p.x) / 2, 0.8, 90];
    yield 0.9;
    const F = g.rule(Freed);
    for (let i = 0; i < 9; i++)
      F.drop({
        x: clamp(this.mid + (i - 4) * 168 + rnd(-40, 40), this.lock[0] + 40, this.lock[1] - 40),
        y: 780 + rnd(0, 420),
        f: i & 1 ? 1 : -1,
        as: ['fan', 'bow', 'fan', 'spear'][i & 3],
      });
    g.sfx('silk');
    yield 1.1;
    g.sfx('wind');
    g.fx.ring(this.mid, 60, 900, [0.8, 0.94, 1, 1], 1.4, 1.2, 0.3);
    yield 2.6;
    this.tick = (dt) => (this.y0 = damp(this.y0, 74, 1.5, dt));
    yield 1.2;
    const T = this.script.out;
    yield* this.talk(T.slice(0, 5));
    yield 0.3;
    // and the last one
    g.sfx('snip');
    this.hang = 0;
    this.tick = (dt) => {
      if (this.y0 <= 0) return;
      this.vy -= 1700 * dt;
      this.y0 = Math.max(0, this.y0 + this.vy * dt);
      if (this.y0) return;
      g.sfx('land');
      g.fx.dust(this.x, 0, 8, 0);
      this.touched = this.t;
      this.her.squash(-4);
    };
    yield 1;
    g.cam.look = null;
    p.ctl = true;
    this.tick = null;
    g.stage.cleared('walk');
  }

  // the string goes up out of the picture. Nobody has seen the hand
  string(b) {
    if (this.furled && !this.over && !this.fell) return;
    if (this.cord && this.furled) return; // it is lying across the place just now
    const c = this.fell?.t,
      last = this.over,
      none = this.phase > 2 && !last,
      on = this.knot.on || this,
      hx = last ? this.px - Math.cos(this.ang) * 30 : on.x,
      hy = last ? this.py + 34 : on.cy,
      x0 = last ? hx : c === undefined ? this.knot.x : this.fell.x,
      y0 = last ? hy : c === undefined ? this.knot.cy : this.fell.y,
      P = [],
      x1 = this.mid - 220,
      y1 = 1500,
      up = c === undefined ? 0 : c * c * 2600;
    if (!last && c === undefined) {
      // The knot, not a straight chord across its corner, is the anchor.
      const attach = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        attach.push([lerp(hx, x0, u) + 6 * Math.sin(PI * u) * Math.sin(this.t * 4), lerp(hy, y0, u)]);
      }
      braid(b, attach, this.t, 10);
    }
    for (let i = 0; i <= 32; i++) {
      const u = i / 32,
        wv =
          c === undefined
            ? Math.sin(u * PI) * Math.sin(this.t * 2.5 + 8 * u) * 11
            : Math.sin(u * 14 + c * 20) * 60 * c * u;
      P.push([
        lerp(x0, x1, u * u * 0.6 + u * 0.4) + wv,
        lerp(y0 + up, y1 + up, u) - (last ? Math.sin(PI * u) * 60 : 0),
      ]);
    }
    if (!none && (c === undefined || c < 1.2)) braid(b, P, this.t, last ? 9 : 14, c ? 1 - smooth(0.25, 0.9, c) : 1);
  }

  strand(b, P, w, k = 1) {
    braid(b, P, this.t, w * 5.4, k);
  }

  // let down across the place; on her blade; slipping off it; and a silver one that has just let him go
  lines(b) {
    const t = this.t,
      p = this.g.player,
      hand = [p.x - p.f * 10, p.cy + 8],
      C = this.cord;
    if (C?.k) {
      if (C.k < 0.23) strikeRoot(b, C.x, 0, C.k, 0.23, N.shun.w);
    } else if (C) {
      const k = clamp(C.t / C.T),
        P = [],
        n = 16;
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          [x, y] = this.along(u),
          q = Math.sin(PI * u) * 5 * Math.sin(t * 5 + u * 9);
        P.push([x, Math.max(3, y + q)]);
      }
      const lies = C.t > C.T - N.shun.still;
      this.strand(b, P, lies ? 3.15 : 2.8);
      if (lies) flightPath(b, ...this.mouth(), C.x, 4, clamp(1 - (C.T - C.t) / N.shun.still), true);
      split(b, C.x, 0, 88, k, lies ? 1 : 0.62);
    }
    const taut = (x0, y0, x1, y1, bend, shake) => {
      const P = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        P.push([
          lerp(x0, x1, u) + Math.sin(t * 70 + u * 11) * shake * Math.sin(PI * u),
          lerp(y0, y1, u) - Math.sin(PI * u) * bend + Math.cos(t * 63 + u * 9) * shake * Math.sin(PI * u),
        ]);
      }
      return P;
    };
    if (this.haul?.line) this.strand(b, taut(this.px, this.py, ...hand, 0, 5), 3.6);
    else if (this.wound && !this.open && !this.slip) {
      const k = clamp(this.wound * 6);
      this.strand(b, taut(this.knot.x, this.knot.cy, ...hand, 70 * (1 - k), 3.5 * k), 3);
      b.glow(...hand, 46, GOLD, 0.35 + 0.15 * Math.sin(t * 20));
    }
    if (this.slip) {
      const u = clamp(this.slip.t / 0.5),
        x = lerp(this.slip.x, this.knot.x, u),
        y = lerp(this.slip.y, this.knot.cy, u) - Math.sin(PI * u) * 60;
      this.strand(b, taut(this.knot.x, this.knot.cy, x, y, 60 * (1 - u), 2), 2.6, 1 - u);
    }
    for (const q of this.snaps) {
      const k = 1 - clamp(q.t / 0.9);
      if (k > 0)
        this.silver(b, q.x + 60 * Math.sin(q.t * 16) * k, q.y + 60 + q.t * q.t * 2600, q.x, 1500 + q.t * 900, k);
    }
  }

  silver(b, x0, y0, x1, y1, k) {
    const P = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      P.push([lerp(x0, x1, u) + Math.sin(this.t * 3 + u * 7) * 5 * Math.sin(PI * u), lerp(y0, y1, u)]);
    }
    braid(b, P, this.t, 10, k, true);
  }

  // she herself, at the end of a string
  hangs(dt) {
    this.base(dt);
    this.drive(dt);
    this.axle.step(dt);
    const p = this.g.player,
      sw = this.hang ? Math.sin(this.t * 1.5) : 0;
    this.y = this.y0;
    if (this.axle.down) this.offset = damp(this.offset, 0, 1.15, dt);
    if (!this.parting) this.f = sign(p.x - this.x || 1);
    this.her.update(
      dt,
      this.x + this.offset + sw * 9,
      this.y,
      this.f,
      this.hang
        ? this.t - this.hangingSince < 1
          ? 'glide'
          : 'look'
        : this.y > 0
          ? 'hurt'
          : this.t - this.touched < 0.39
            ? 'land'
            : 'sleep',
      { r: sw * 0.08 },
      8,
    );
  }

  update(dt) {
    if (this.bare) return this.hangs(dt);
    this.knot.follow(dt);
    this.base(dt);
    this.bit = (this.bit || 0) - dt;
    this.squeal = (this.squeal || 0) - dt;
    this.hot = damp(this.hot, this.want || 0, 9, dt);
    this.jaw = damp(this.jaw, this.want > 0.8 || this.squeal > 0 ? 1 : 0, 8, dt);
    this.fl -= dt;
    if (this.mending > 0 && this.st === 'fight' && !this.over && (this.mending -= dt) <= 0) {
      this.grow(this.by(N.hoops.back));
      this.tie();
      this.g.sfx('open');
    }
    // his lamps: out when he lies on the ground, a third of them with every silver string
    const lamps = this.st === 'stun' && !this.haul ? 0.12 : this.phase > 2 && !this.over ? 0.4 + 0.2 * this.left : 1;
    const dim = this.lastRepel == null ? 0 : 0.34 * (1 - smooth(0.05, 0.48, this.t - this.lastRepel));
    this.wick = damp(this.wick, lamps * (1 - dim), dim || this.st === 'stun' ? 9 : 2.5, dt);
    this.wind_(dt);
    if (this.st === 'stun') {
      this.stunT -= dt;
      this.spd = damp(this.spd, 0, 6, dt);
      if (this.haul) {
        this.hauled(dt);
        // A fast mid-air follow-up may already have filled the damage
        // budget. Let him hit the floor before he can take off again.
        if (this.haul) this.stunT = Math.max(this.stunT, N.haul - this.haul.t + 0.12);
      } else {
        this.py = damp(this.py, 84, 5, dt);
        const a = Math.cos(this.ang) > 0 ? -0.18 : PI + 0.18;
        this.ang = wrap(this.ang + clamp(wrap(a - this.ang), -4 * dt, 4 * dt));
      }
      if (this.stunT <= 0 && !this.lastBeat && !this.over) {
        const margin = this.hp - (N.turn[this.phase - 1] || 0) * this.maxHp;
        if (margin >= 0 && margin <= this.maxHp * 0.01 && this.breakFloor < this.hp - 1e-6) {
          this.lastBeat = true;
          this.stunT = 0.32; // time for one more edge, never free damage
        }
      }
      if (this.stunT <= 0) {
        this.st = 'fight';
        this.mending = 0;
        if (this.segs.length < N.hoops.few) {
          this.grow(this.by(N.hoops.back));
          this.g.sfx('open');
        }
        this.recover();
        this.next(0.2);
      }
    } else this.drive(dt);
    // The last drive of fall_ can change from kite to person. Stop before
    // place() writes the old dragon head position over the new anchor.
    if (this.bare) {
      this.her.update(0, this.x + this.offset, this.y, this.f, 'glide');
      return;
    }
    if (this.phase === 1 && this.hp < this.maxHp * N.turn[0] && this.st === 'fight' && !this.over) {
      this.phase = 2;
      this.halt();
      this.onBreak();
      this.poise = 0;
      this.run(this.soar());
      this.bark(this.script.p2);
    }
    if (this.phase === 2 && this.hp < this.maxHp * N.turn[1] && this.st === 'fight' && !this.over) {
      this.phase = 3;
      this.halt();
      this.onBreak();
      this.poise = 0;
      this.run(this.fold());
    }
    const ox = this.px,
      oy = this.py;
    // Bank at the seals. Leave room for the sweep and the oil run
    // (which enter from just outside), never a whole screen of drift.
    let vx = Math.cos(this.ang) * this.spd;
    if (this.st === 'fight' && !this.over) {
      const [l, r] = this.lock;
      vx = clamp(vx, -Math.max(0, this.px - l + 220) * 10, Math.max(0, r + 220 - this.px) * 10);
    }
    this.px += vx * dt;
    this.py += Math.sin(this.ang) * this.spd * dt;
    this.py = clamp(this.py, 50, 800);
    this.place();
    this.vx = vx;
    this.lx = damp(this.lx, clamp((this.px - ox) / dt, -1600, 1600) * 0.024, 7, dt);
    this.ly = damp(this.ly, clamp((this.py - oy) / dt, -1600, 1600) * 0.024, 7, dt);
    const c = Math.cos(this.ang);
    if (Math.abs(c) > 0.12) this.side = c < 0 ? -1 : 1;
    const h = this.path[0];
    if (hyp(h[0] - this.px, h[1] - this.py) > 5) {
      this.path.unshift([this.px, this.py]);
      if (this.path.length > 460) this.path.pop();
    }
    this.follow(dt);
    this.sweepContact(dt);
  }

  // her blade has the string, or has let it slip
  wind_(dt) {
    if (this.fell) this.fell.t += dt;
    const g = this.g,
      p = g.player,
      on = this.phase < 3 && this.knot.aim && p.seams.some((s) => s.hits.has(this.knot) && this.ownsEnd(s));
    for (const q of this.snaps) q.t += dt;
    if (this.slip && (this.slip.t += dt) > 0.8) this.slip = null;
    if (on) {
      if (!this.wound) {
        g.sfx('beng');
        this.squeal = 0.45;
        g.shake(4);
      }
      this.wound += dt;
      this.loose = 0;
    } else if (this.wound && !g.seq && p.st !== 'sheath' && (this.loose = (this.loose || 0) + dt) > 0.1) {
      this.wound = 0;
      if (this.open || this.over || this.st !== 'fight') return;
      this.slip = { t: 0, x: p.x, y: p.cy };
      g.sfx('silk');
      g.popAt(p.x, p.y + 220, '线滑走了', { size: 6, color: '#ffe3ae', glow: '0 0 16px #5a1206', life: 700 });
    }
  }

  // 拽落: down along what her blade takes in. Faster and faster, and then the ground
  hauled(dt) {
    const g = this.g,
      H = this.haul,
      u = clamp((H.t += dt) / N.haul),
      x = lerp(H.x0, H.x1, E.io(u)),
      y = lerp(H.y0, 80, u * u) + 46 * Math.sin(PI * u) * (1 - u),
      flat = x < H.x0 || (x === H.x0 && Math.cos(this.ang) < 0) ? PI + 0.16 : -0.16,
      dive = Math.atan2(y - this.py, x - this.px),
      // nose down for the most of it, flat before the ground: his jaw does not go into the bridge
      a = u < 0.55 ? dive : flat;
    this.ang = wrap(this.ang + clamp(wrap(a - this.ang), -15 * dt, 15 * dt));
    this.px = x;
    this.py = y;
    this.spd = 0;
    this.jaw = 1;
    if (u < 1) return;
    this.haul = null;
    g.sfx('slam');
    g.sfx('break');
    g.stop(0.06);
    g.shake(17, 0, -12);
    g.fx.impact(this.px, 0, 260, 0, 170);
    for (const s of [-1, 1]) g.fx.dust(this.px + s * 70, 0, 9, s);
    for (let i = 0; i < 9; i++) g.fx.ink(this.px + rnd(-120, 120), rnd(8, 60), 2, 420);
    g.fx.petals(this.px, 70, 18, [RED, GOLD, CREAM], 620, 0.4);
    // and the rest of him after it, one hoop at a time
    this.segs.forEach((s, i) =>
      g.after(0.07 + i * 0.055, () => {
        if (s.gone || this.over || this.st !== 'stun') return;
        g.fx.dust(s.x, 0, 4, 0);
        g.shake(3);
        if (i % 2 === 0) g.sfx('land');
      }),
    );
  }

  follow(dt) {
    let i = 0,
      acc = 0,
      need = SP * 0.5;
    const P = this.path;
    let prev = [this.px, this.py];
    for (const s of this.segs) {
      while (i < P.length - 1) {
        const d = hyp(P[i][0] - prev[0], P[i][1] - prev[1]);
        if (acc + d >= need) break;
        acc += d;
        prev = P[i];
        i++;
      }
      const d = hyp(P[i][0] - prev[0], P[i][1] - prev[1]) || 1,
        u = clamp((need - acc) / d),
        x = lerp(prev[0], P[i][0], u),
        y0 = lerp(prev[1], P[i][1], u);
      s.sag = damp(s.sag || 0, this.st === 'stun' ? 1 : 0, 4, dt);
      s.hung = damp(s.hung || 0, this.open || this.over ? 0 : s.droop || 0, 9, dt); // on the ground there is nowhere to hang
      const y = lerp(y0, Math.min(y0, 52 + (s.i % 3) * 8), s.sag) - s.hung * (92 + 9 * Math.sin(this.t * 4 + s.i)),
        ox = s.x,
        k = dt > 1 ? 1 : 1 - Math.exp(-26 * dt);
      s.x = lerp(s.x, x, k);
      s.y = lerp(s.y, y - s.h / 2, k);
      s.a = Math.atan2(prev[1] - P[i][1], prev[0] - P[i][0] || 0.01);
      s.tail = s.i === this.segs.length - 1;
      s.vx = (s.x - ox) / Math.max(dt, 0.001);
      need += SP;
    }
    const S = this.segs,
      N = S.length,
      mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let j = 0; j < N; j++) {
      const s = S[j],
        c = [s.x, s.cy],
        a = j ? [S[j - 1].x, S[j - 1].cy] : null,
        z = j < N - 1 ? [S[j + 1].x, S[j + 1].cy] : null;
      s.p0 = a ? mid(a, c) : [this.px, this.py];
      s.p1 = z ? mid(c, z) : [2 * c[0] - s.p0[0], 2 * c[1] - s.p0[1]];
    }
  }

  *soar() {
    const g = this.g;
    this.recover();
    g.sfx('whale');
    g.sfx('roar');
    g.slow = 0.5;
    this.season = 1;
    this.furled = true;
    this.window = this.pair = null;
    this.exchange = 0;
    this.lastRake = undefined;
    this.st = 'soar';
    g.ui.chapter('鹏', '水击三千里，抟扶摇而上者九万里', 2600);
    this.tick = (dt) => this.fly(this.mid + Math.cos(this.t * 2) * 440, 430 + Math.sin(this.t * 4) * 130, 950, 5, dt);
    for (let i = 0; i < 12; i++) {
      g.shake(9);
      for (let k = 0; k < 4; k++)
        g.fx.petals(
          this.mid + rnd(-800, 800),
          40 + rnd(500),
          2,
          [
            [1, 0.6, 0.2, 1],
            [1, 0.9, 0.7, 1],
          ],
          900,
          0.4,
        );
      yield 0.13;
    }
    this.grow(N.hoops.soar);
    g.sfx('gong');
    yield 0.3;
    this.st = 'fight';
    this.next(0.3);
  }

  // one string was not enough. She lets down all she has
  *fold() {
    const g = this.g;
    this.G = N.strings;
    this.furled = true;
    this.exchange = 0;
    this.lastRake = undefined;
    this.left = this.kept = this.G.n;
    g.sfx('roar');
    g.slow = 0.5;
    this.st = 'soar';
    g.ui.chapter('折翼', '', 2200);
    this.tick = (dt) =>
      this.fly(this.mid + Math.cos(this.t * 1.6) * 300, 470 + Math.sin(this.t * 3.2) * 60, 620, 4, dt);
    this.bark(this.script.p3);
    yield 1.25;
    if (this.segs.length < N.hoops.back[2]) this.grow(N.hoops.back[2]);
    this.st = 'fight';
    this.recover();
    this.next(0.32);
  }

  hd(x, y, w = 0) {
    const q = frameOf('kite', 'head'),
      c = Math.cos(this.ang),
      s = Math.sin(this.ang),
      t = this.t * 4 - x * 0.012;
    let u = (x - q.o[0]) * HK,
      v = (q.o[1] - y) * HK * this.side,
      X = this.px + u * c - v * s,
      Y = this.py + u * s + v * c;
    if (w > 0.02) {
      X -= (this.lx - Math.sin(t) * 5) * w;
      Y -= (this.ly - Math.sin(t + 1.3) * 8) * w;
    }
    return [X, Y];
  }

  mouth() {
    return this.hd(860, 320);
  }

  onHit(a) {
    this.fl = 0.07;
    if (a.reflected) this.repel();
    return super.onHit(a);
  }

  draw(b) {
    const o = this.own;
    o.reset();
    if (this.bare) {
      this.axle.draw(b);
      if (this.hang) {
        const X = this.her.j.hip[0] - this.f * 12,
          shoulder = this.y + 120;
        if (!this.axle.down) {
          const joint = [this.x + this.offset * 0.91, 513],
            start = [this.axle.x + this.offset * 0.19, 538];
          b.tube([start, joint], [5, 3], [0.4, 0.21, 0.075, this.axle.k], M.BODY, 0.03);
          b.tube([start, joint], [1.9, 1], [1, 0.82, 0.44, this.axle.k], M.GLOW, 0.31);
          b.quad(...joint, 17, 17, 0, [1, 0.83, 0.49, this.axle.k], M.RING, 0.6, 0.36);
        }
        const hook = this.x + this.offset * 0.91;
        this.silver(b, X, shoulder, hook, 513, 0.95);
        this.silver(b, hook, 513, this.x + this.offset, 1500, 0.95);
      }
      this.her.draw(o);
      this.paint(b);
      return;
    }
    const roar = this.jaw > 0.5,
      tn = this.tint(this.hot);
    const flash = 0.19 * smooth(0, 0.1, this.fl);
    stamp(o, 'kite', roar ? 'roar' : 'head', (x, y, w) => this.hd(x, y, w), { tint: tn, e: flash });
    this.paint(b);
    const e = this.hd(735, roar ? 200 : 240),
      h = this.hot;
    b.glow(e[0], e[1], 60, h > 0.4 ? HOT : GOLD, (0.4 + h * 0.5) * this.wick);
    if (roar) {
      const m = this.mouth();
      b.glow(m[0], m[1], 42, [1, 0.45, 0.12, 1], 0.15 + h * 0.15);
    }
  }

  overlay(b) {
    if (this.bare) {
      const p = this.g.player;
      if (this.parting)
        this.axle.line(
          b,
          this.road,
          p.seams.some((s) => s.gap && s.gap.src === this),
          this.t,
          this.g.env ? this.g.env.ink : 0,
        );
      return;
    }
    this.string(b);
    this.lines(b);
    scars(b, this);
    this.knot.show(b);
    if (this.knot.aim) this.pips(b, this.knot.x, this.knot.cy + 56, 1);
    else if (this.phase > 2) this.pips(b, this.px, this.py + 118, 1);
    if (this.line && this.line.a !== undefined) {
      const k = clamp(this.line.t / this.line.T);
      const q = this.mouth();
      const dx = Math.cos(this.line.a),
        dy = Math.sin(this.line.a);
      const len = dy < -0.01 ? clamp(q[1] / -dy, 55, 1400) : 1400;
      flightPath(b, ...q, q[0] + dx * len, q[1] + dy * len, k);
    }
    if (this.floor) {
      // The head starts outside the seal. The running brush pressure
      // tells which side to watch well before it reaches the player.
      const k = clamp(this.floor.t / this.floor.T),
        dir = this.floor.from;
      const x = this.lock[dir > 0 ? 0 : 1] - dir * 60;
      const end = this.lock[dir > 0 ? 1 : 0] + dir * 60;
      flightPath(b, x, 78, end, 78, k, true);
      for (let i = 0; i < 3; i++) {
        const u = (i + 1.15 * k) / 3,
          x1 = lerp(x, end, u);
        const a = clamp(6 * u) * clamp(6 * (1 - u)) * (0.58 + 0.4 * k);
        mark(b, 'scarlet', x1, 78, dir * (163 + 35 * k), 32 + 6 * k, 0, a, 0.22, null, 0.98, 0.5);
      }
    }
    if (this.sweepRun?.caught) {
      const pass = this.sweepRun;
      for (const q of this.segs) {
        if (q.cy > 125 || pass.hits.has(q) || q.vx * pass.dir < 220) continue;
        mark(b, 'scarlet', q.x, Math.max(13, q.cy - 54), pass.dir * 101, 28, 0, 0.89, 0.28);
        if (q.i % 3 === 0) mark(b, 'sparks', q.x, 14, -pass.dir * 84, 55, 0, 0.76, 0.29, null, 0.16, 0.1);
      }
    }
    if (this.eye) {
      // The two sides of the closing coil signal an inward crush.
      const { x, y, start } = this.eye;
      const k = clamp((this.t - start) / 0.5);
      for (const f of [-1, 1]) {
        mark(b, 'brow', x + f * (171 - 67 * k), y, 237, 59, -f * PI * 0.5, 0.89, 0.14, [1.45, 0.31, 0.16]);
        mark(b, 'scarlet', x + f * (163 - 100 * k), y, -f * 73, 18, 0, 0.57 + k * 0.43, 0.21, null, 0.94, 0.5);
      }
    }
  }
}
