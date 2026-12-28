// 学步: six short lessons on one road. A lesson ends when it has been done, never by reading. After them the one at the bridge (bosses/ge.js):
// he is met like anybody else, only that he cannot kill her.
// A figure of light shows the move first; for 格 and 无厚 the world stops a hair before the blade lands and waits for the right key.
import { clamp, lerp, damp, sign, rnd, PI } from '../../util.js';
import { M } from '../../batch.js';
import { TUNE } from '../../combat/tuning.js';
import { Figure } from '../../figure.js';
import { FOES } from '../../foes/index.js';
import { SWORD } from './place.js';
import { labels } from '../../controller.js';

const GO = { k: [['D'], '往前走'] },
  LIGHT = [0.35, 0.9, 1, 1],
  SHADE = [0.05, 0.3, 0.38, 0], // the same figure where the world is as bright as she is: a shadow, it gives no light
  LEAST = 34, // more than the hardest blow at the bridge
  BACK = 0.9, // seconds until those who fell lie there again
  SAY = ['', '一', '两', '三'];
// show: [seconds, painting, x0, y0, x1, y1, which key lights up, seam it leaves, turn]
const dummy = (Kind) =>
  class extends Kind {
    // sound asleep. Only a sheathed blade can part him
    constructor(g, o) {
      super(g, o);
      this.ht = 0;
    }
    see() {}
    wake() {}
    onHit(a) {
      const g = this.g;
      this.ht = 0.3;
      this.crack(a.heavy ? 2 : 1);
      this.rig.flash = 0.07;
      this.rig.squash(3);
      g.sfx(a.heavy ? 'hitBig' : 'hit');
      g.fx.spark(this.x - a.dir * 8, this.cy + rnd(-20, 26), a.dir > 0 ? 0.3 : PI - 0.3, 10);
      g.fx.burst(this.x, this.cy, 84, [1, 0.62, 0.3, 1], 0.9, 0.11);
      return true;
    }
    onCut(n, lines, ins, gold) {
      if (this.ringOnly && !ins) {
        this.ht = 0.4;
        this.marks.length = 0;
        this.rig.squash(-3);
        this.g.fx.spark(this.x, this.cy, 1, 10);
        return false;
      }
      return super.onCut(n, lines, ins, gold);
    }
    update(dt) {
      this.ht -= dt;
      if (this.ht > 0) {
        this.base(dt);
        this.rig.update(dt, this.x, this.y, this.f, 'hurt', { r: Math.sin(this.t * 30) * 0.05 }, 40);
      } else super.update(dt);
    }
  };
const teacher = (Kind) =>
  class extends Kind {
    // does one thing, over and over, and does not mind being hit
    constructor(g, o) {
      super(g, o);
      this.awake = true;
      this.st = 'fight';
      this.cool = 1.2;
      this.dmg = 1;
    }
    onHit(a) {
      if (this.free) return super.onHit(a);
      const g = this.g;
      g.sfx('clang');
      g.fx.spark(this.x + this.f * 30, this.cy + 20, a.dir > 0 ? PI : 0, 8);
      this.rig.squash(1);
      return true;
    }
    onPass(p, a) {
      const s = this.st,
        t = this.t;
      super.onPass(p, a);
      if (!this.free) {
        this.st = s;
        this.t = t;
      }
      return true;
    }
    onCut(n, lines, ins, gold) {
      if (this.free) {
        this.hp = 1;
        return super.onCut(n, lines, ins, gold);
      }
      this.marks.length = 0;
      this.rig.flash = 0.1;
      return false;
    }
    begin() {
      this.lastMove = this.lesson;
      this[this.lastMove]();
      this.act.rest = 0.7;
    }
  };
// where: [start line, left wall, right wall]
const LESSONS = [
  {
    at: 130, // past the tree
    name: '跳',
    keys: [['W'], '空中再按', ['W'], '按住滑翔'],
    line: 'A D 走，W 或空格跳。跳两次，第二下按住不放，张翅滑过去',
    pad: (pad) => ({ line: '左摇杆走，' + pad.Space + ' 跳。跳两次，第二下按住不放，张翅滑过去' }),
    goal: (L) => L.g.player.x > 1210 && L.g.player.ground,
    show: [
      [0.8, 'run', 180, 0, 500, 0, -1],
      [0.34, 'jump', 500, 0, 660, 200, 0],
      [0.32, 'jump', 660, 200, 800, 370, 2],
      [1.0, 'glide', 800, 370, 1200, 130, 3],
      [0.22, 'fall', 1200, 130, 1250, 0, -1],
      [0.7, 'land', 1250, 0, 1250, 0, -1],
    ],
  },
  {
    at: 1500,
    lock: [1430, 2560],
    name: '斩',
    keys: [['J'], '连按四下，按住也行', ['L'], '归鞘'],
    line: '每一刀留一道金色裂口，归鞘时一起崩开',
    foes: [
      ['spear', 2010, -1],
      ['fan', 2130, -1],
    ],
    goal: (L) => L.cut >= 1,
    show: [
      [0.2, 'cut1', 1830, 0, 1850, 0, 0],
      [0.2, 'cut2', 1850, 0, 1870, 0, 0],
      [0.24, 'spin', 1870, 0, 1890, 0, 0],
      [0.4, 'heavy', 1890, 0, 1910, 0, 0, [1840, 190, 2170, 26]],
      [0.5, 'sh1', 1910, 0, 1910, 0, 2],
      [0.7, 'sh2', 1910, 0, 1910, 0, 2],
    ],
  },
  {
    at: 2720,
    lock: [2650, 3900],
    name: '穿',
    keys: [['K'], '穿过去', ['L'], '归鞘'],
    line: '穿一次耗一格气，满气连穿四次。收鞘不回气',
    foes: [
      ['spear', 3180, 1],
      ['bow', 3300, 1],
      ['spear', 3420, 1],
    ],
    least: 2, // of them at one stroke
    fell: '断了',
    goal: (L) => L.cut >= 2,
    show: [
      [0.4, 'idle', 3000, 0, 3000, 0, -1],
      [0.16, 'dash', 3000, 0, 3560, 0, 0, [3000, 82, 3560, 82]],
      [0.3, 'skid', 3560, 0, 3600, 0, 0],
      [0.45, 'sh1', 3600, 0, 3600, 0, 2],
      [0.7, 'sh2', 3600, 0, 3600, 0, 2],
    ],
  },
  {
    at: 4060,
    lock: [3990, 5380],
    name: '界',
    keys: [['W', 'D', 'K'], '', ['S', 'D', 'K'], '', ['L'], '归鞘'],
    pad: (pad) => ({ keys: [['↗', pad.K], '', ['↘', pad.K], '', [pad.L], '归鞘'] }),
    line: '两道刀痕，加上你站的地方，圈成一个界。一次圈断三个',
    ring: 1,
    least: 3,
    fell: '圈住',
    foes: [
      ['spear', 4600, 1],
      ['fan', 4690, 1],
      ['spear', 4780, 1],
      ['bow', 4870, 1],
    ],
    goal: (L) => L.ringed >= 3,
    show: [
      [0.4, 'idle', 4440, 0, 4440, 0, -1],
      [0.18, 'dash', 4440, 0, 4740, 300, 0, [4440, 82, 4740, 382], 0.78],
      [0.3, 'apex', 4740, 300, 4750, 300, 0],
      [0.18, 'dash', 4750, 300, 5040, 0, 2, [4750, 382, 5040, 82], -0.78],
      [0.45, 'sh1', 5040, 0, 5040, 0, 4],
      [0.7, 'sh2', 5040, 0, 5040, 0, 4],
    ],
  },
  {
    at: 5540,
    lock: [5470, 6720],
    name: '格',
    keys: [['J'], '白锋亮起，银弧收拢时按斩'],
    line: '面向来刀。格挡回气，空心圈里的箭可以斩回去',
    pad: (pad) =>
      pad.guard && {
        keys: [[pad.guard], '银弧收拢，白锋亮起时格挡'],
        line: '面向来刀，按一下就松开。格挡回气，也能把空心圈里的箭弹回去',
      },
    want: 'parry',
    teacher: ['spear', 6260, 'thrust'],
    need: 2,
    goal: (L) => L.n >= 2,
  },
  {
    at: 6880,
    lock: [6810, 8120],
    name: '无厚',
    keys: [['K'], '红光一闪就穿'],
    line: '红光格不住。迎着穿过，退回一格气，留下金痕',
    want: 'pass',
    teacher: ['brute', 7640, 'slam'],
    need: 2,
    goal: (L) => L.n >= 2,
  },
];

export class Learn {
  constructor(g, hold) {
    this.g = g;
    this.i = -1;
    this.fig = Object.assign(new Figure('hero', '', { first: 'idle' }), { still: true, clean: true, air: true });
    this.shown = 1;
    this.busy = 0;
    this.st = 0;
    this.k = 0;
    this.frozen = null;
    this.end = g.level.end;
    if (!hold) {
      this.next();
      // A checkpoint inside a later lesson must not erect a wall behind her
      // and pull her back to its far end. The opening still owns lesson one.
      while (this.L && g.player.x > (this.L.lock?.[1] ?? LESSONS[this.i + 1]?.at ?? Infinity)) this.next();
    }
  }

  get L() {
    return LESSONS[this.i];
  }

  next() {
    this.i++;
    this.on_ = false;
    this.cut = this.ringed = this.n = this.miss = 0;
    this.few = this.backT = 0;
    this.retryLine = this.advice = '';
    this.lastRetry = -Infinity;
    this.done = false;
    this.st = 0;
    this.k = 0;
    this.busy = 0;
  }

  enter() {
    const L = this.L,
      g = this.g;
    g.player.mp = g.player.maxMp;
    this.on_ = true;
    for (const e of g.foes)
      if (!e.gone) {
        e.gone = true;
        g.fx.ink(e.x, e.y + 80, 8, 240);
      }
    this.sign();
    if (L.lock) {
      g.arena = { lock: L.lock, t: 0 };
      g.sfx('hull');
    }
    this.people();
  }

  // what is written over the road, with the keys of whatever she is played with
  sign() {
    const L = this.L,
      g = this.g;
    const pad = (this.device = labels(g.input));
    // W is jump here. The diagonal demonstration supplies the directions separately.
    const keys = pad && L.keys.map((q) => (Array.isArray(q) ? q.map((k) => (k === 'W' ? pad.Space : pad[k] || k)) : q));
    const cue = pad ? { ...L, keys, ...L.pad?.(pad) } : L;
    g.ui.lesson(this.advice ? { ...cue, line: this.advice } : cue, this.i, LESSONS.length);
    if (this.n) g.ui.lessonDots(this.n);
  }

  // the one key the world is waiting for
  ask(k) {
    const { ui, input } = this.g;
    ui.press(k); // red for K, whatever that key is called on a pad
    const pad = labels(input);
    if (pad) ui.prs.querySelector('kbd').textContent = k === 'J' && pad.guard ? pad.guard : pad[k];
  }

  // whoever is still asleep stays where he is
  people() {
    const L = this.L,
      g = this.g,
      here = this.foes || [];
    this.foes = (L.foes || []).map(([k, x, f], i) => {
      if (here[i] && !here[i].gone) return here[i];
      const e = new (dummy(FOES[k]))(g, { kind: k, x, y: 0, f });
      e.ringOnly = L.ring;
      g.foes.push(e);
      g.fx.ink(x, 80, 5, 160);
      return e;
    });
    if (L.teacher) {
      const e = (this.master = new (teacher(FOES[L.teacher[0]]))(g, {
        kind: L.teacher[0],
        lesson: L.teacher[2],
        x: L.teacher[1],
        y: 0,
        f: -1,
      }));
      g.foes.push(e);
      g.fx.ink(e.x, 90, 6, 180);
    }
  }

  finish() {
    // this lesson is learnt
    if (this.done) return;
    this.done = true;
    this.g.cam.look = null;
    this.doneT = 0;
    const g = this.g;
    g.sfx('perfect');
    g.ui.lesson(null);
    if (g.arena) {
      g.arena = null;
      g.sfx('open');
    }
    g.popAt(g.player.x, g.player.cy + 170, '会了', { size: 9, color: '#f6f1e4', glow: '0 0 20px #000c', life: 900 });
    g.player.mp = g.player.maxMp;
    for (const e of this.foes)
      if (!e.gone && e.st !== 'dead') {
        e.gone = true;
        g.fx.ink(e.x, e.y + 80, 8, 240);
      }
    if (this.master) {
      this.master.free = true;
      this.master.hp = 30;
      this.master = null;
    }
  }

  skip() {
    if (!this.on_ || this.done) return;
    this.frozen = null;
    this.g.ui.press(null);
    this.finish();
  }

  // what the game tells us
  on(ev, d) {
    if (!this.on_ || this.done) return;
    this.busy = 2.6;
    if (ev === 'sheath') {
      this.cut = Math.max(this.cut, d.kills);
      if (d.hull) this.ringed = Math.max(this.ringed, d.kills);
      this.few = d.kills < this.L.least ? d.kills : 0;
      // A miss and a partial success need different advice. Test the
      // actual polygon, never whether she happened to be in the air.
      this.retryLine = '';
      if (this.L.ring && !d.hull) {
        this.retryLine = d.lines < 2 ? '只留了一道，连穿两次再收刀' : '两道痕没张开，先斜上，再斜下';
      } else if (this.L.ring && d.kills === 0) {
        this.retryLine = '没圈到人，换个起点';
      } else if (this.L.least === 2 && d.kills === 0) {
        this.retryLine = '没穿到人，靠近些';
      }
    } else if (ev === 'emptySheath' && this.L.ring && !this.few && !this.retryLine) {
      this.retryLine = '先穿两次，再收刀';
    }
    if (ev === this.L.want) {
      this.n++;
      this.g.ui.lessonDots(this.n);
    }
  }

  // a blow is about to land. true = nothing happens to her
  hold(src, red) {
    if (this.g.bossFoe) return false;
    if (!this.on_ || this.done || !this.L.want) return true;
    if (src !== this.master) return true;
    const p = this.g.player,
      w = red ? 'pass' : 'parry';
    if (w !== this.L.want) return true;
    if (this.n > 0 && this.miss === 0) {
      this.miss++;
      return false;
    }
    if (!this.frozen) {
      this.frozen = w;
      p.f = sign(src.x - p.x) || p.f;
      p.to('idle');
      p.buf.guard = p.buf.heavy = p.buf.atk = p.buf.dash = 0;
      p.lastGuard = 9;
      if (w === 'pass') p.mp = Math.max(p.mp, TUNE.dash);
      this.g.sfx('glint');
      // This frame can be held for a long time. Keep the weapon itself legible.
      this.g.v.ab = 0;
      if (w === 'parry') this.g.ui.lessonKey(0);
      this.ask(w === 'parry' ? 'J' : 'K');
    }
    return true;
  }

  key(k, w) {
    // on a pad that button is also the jump
    if (k === 'ok') {
      if (w !== 'pad') this.skip();
      return true;
    }
    if (!this.frozen) return false;
    const parry = labels(this.g.input)?.guard ? 'guard' : 'atk';
    if (k !== (this.frozen === 'parry' ? parry : 'dash')) return true;
    this.frozen = null;
    this.miss = 0;
    this.g.ts = 1;
    this.g.ui.press(null);
    return false;
  }

  scale() {
    const e = this.master;
    if (this.frozen) {
      // With combat time stopped there may never be another step until
      // the right button is pressed. Refresh the paused keycap here too.
      if (this.device !== labels(this.g.input)) {
        this.sign();
        this.ask(this.frozen === 'parry' ? 'J' : 'K');
        if (this.frozen === 'parry') this.g.ui.lessonKey(0);
      }
      return 0;
    }
    return e && this.n > 0 && this.miss === 0 && e.st === 'wind' && e.t > e.act.wind - 0.36 ? 0.45 : 1;
  }

  step(dt) {
    const g = this.g,
      p = g.player,
      L = this.L;
    g.scn.force = 0;
    if (g.bossFoe) {
      p.hp = Math.max(p.hp, LEAST);
      return;
    }
    p.hp = p.maxHp;
    if (!L) {
      g.hintNow = GO;
      if (p.x > this.end && !this.out) {
        this.out = true;
        g.flow.learnt();
      }
      return;
    }
    if (!this.on_) {
      if (!this.i) g.hintNow = p.x < SWORD + 200 ? GO : null;
      if (p.x > L.at) this.enter();
      return;
    }
    if (this.done) {
      this.doneT += dt;
      if (this.doneT > 1) this.next();
      return;
    }
    if (p.atk || p.st === 'dash' || p.seams.length || p.st === 'sheath') this.busy = 2.2;
    this.busy -= dt;
    if (!g.seq && L.goal(this)) {
      this.finish();
      return;
    }
    // Keep the correction under the demonstrated keys. It must outlast
    // the ink flash and leave the water and the next attempt unobstructed.
    const previous = this.advice;
    if (this.advice && (p.seams.length || g.seq || g.t - this.lastRetry >= 3.2)) this.advice = '';
    if ((this.few || this.retryLine) && !g.seq) {
      const feedback = this.retryLine || `${L.fell}${SAY[this.few]}个，一次要${SAY[L.least]}个`;
      if (g.t - this.lastRetry >= 1.75) g.sfx('empty');
      this.advice = feedback;
      this.lastRetry = g.t;
      this.retryLine = '';
      this.few = 0;
    }
    if (previous !== this.advice || (!g.seq && this.device !== labels(g.input))) this.sign();
    // too few of them left to do it with: the others lie down again
    if (L.foes && !g.seq && this.foes.filter((e) => !e.gone).length < (L.least || 1)) {
      this.backT += dt;
      if (this.backT > BACK) {
        this.backT = 0;
        this.people();
      }
    }
    if (L.want === 'parry') {
      const cue = g.combat.tells.get(this.master);
      const ready = !!this.frozen || (cue?.melee && !cue.red && !cue.preparing && cue.left <= TUNE.guardWindow);
      g.ui.lessonKey(ready ? 0 : -1);
    }
    if (L.show) {
      this.shown = damp(this.shown, this.busy > 0 ? 0 : 1, 6, dt);
      this.st += dt;
      if (this.st > L.show[this.k][0]) {
        this.st = 0;
        this.k = (this.k + 1) % L.show.length;
      }
      g.ui.lessonKey(this.shown > 0.4 ? L.show[this.k][6] : -1);
    }
    const a = L.show && L.show[0][2],
      z = L.show && L.show[L.show.length - 1][4];
    g.cam.look = L.show && this.shown > 0.4 ? [(a + z) / 2, 0.55] : null;
  }

  draw(b) {
    // the figure of light, and the roads it lays
    const L = this.L;
    if (!L || !this.on_ || this.done || !L.show || this.shown < 0.03) return;
    const q = L.show[this.k],
      u = clamp(this.st / q[0]),
      w = this.fig,
      a = this.shown * (this.g.dream.look.pale ? 0.78 : 0.55),
      run = q[1] === 'run',
      C = this.g.dream.look.pale ? SHADE : LIGHT;
    w.x = lerp(q[2], q[4], u);
    w.y = lerp(q[3], q[5], q[1] === 'fall' ? u * u : u);
    w.f = 1;
    w.t = this.g.t;
    w.m = { x: 0, y: 0, r: q[8] || 0, sx: 1, sy: 1, k: 0 };
    for (let i = 0; i < this.k + 1; i++) {
      const s = L.show[i][7];
      if (!s || (i === this.k && u < 0.9)) continue;
      b.seam(s[0], s[1], s[2], s[3], 6, [...C.slice(0, 3), a], M.SEAM, C[3] * 0.2, 1, i);
    }
    w.sheet(b, run ? 'run' + (Math.floor(this.g.t * 13) % 8) : q[1], w.m, a, C);
    if (C === LIGHT) b.glow(w.x, w.y + 82, 130, C, 0.14 * this.shown);
  }
}
