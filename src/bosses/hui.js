// 惠施: chancellor of 梁, who has quarrelled with 子休 all his life. The night the city fell he took hold of the blade and would not let it close. One hand has never let go of it since; he fights with the other.
// 破名: he goes by another man's name. The first white blade of his that she turns takes it off him; if she never turns one, they come to cross blades in the end all the same.
// Whatever she knows he can take, and he gives it back: without the name he goes through her and turns round (过身), his sword comes in behind his own writing and behind his own wave, and whoever keeps hacking at his guard finds him gone from there.
// 挑战 (g.challenge): the first blade turned only cracks the name; he goes through her and turns on her before he shows that sword again, and then it goes. He has a move of his own before the first picture as well, and no opening costs him more than a part of his life.
// 盛景: three old pictures come up on the paper, and he stands in each and does what belonged there. Whatever undid it then undoes it now. After each of them the two talk, and nobody strikes.
// 执念: the sword is broken and the pictures are gone. He stands before the brook with an empty hand. Nothing he does now can kill, nothing she does can hurt; it only takes time.
// He is not beaten. He kneels, his hand on the blade, and from there on dreams/paper has it (half.js).
import { clamp, damp, E, lerp, PI, pick, rnd, sign, segDist } from '../util.js';
import { Figure } from '../figure.js';
import { M, STRIDE } from '../batch.js';
import { ALL } from '../save.js';
import { turn } from '../gap.js';
import { Surge } from '../surge.js';
import { Self } from './self.js';
import { drawSleeve, sleeves } from './sleeve.js';

const LEAD = 0.34; // as for everybody else (boss.js)
const N = {
  hp: 6400,
  need: 24,
  turn: [2 / 3, 0.3],
  slow: [1, 1, 1],
  rest: [0.8, 0.7, 0.75],
  moves: [
    ['zheng', 'tui', 'ming', 'lang', 'guo'],
    ['zheng', 'tui', 'ming', 'lang', 'guo'],
    ['lan', 'zhua'],
  ],
  zheng: { wind: { first: 0.7, then: 0.55 }, d: 13, reach: 260, v: 620 },
  tui: { wind: 0.9, d: 18, reach: 230, v: 760, push: 620 },
  ming: { wind: 0.95, d: 13, gap: 190, w: 50, v: 1500 },
  lang: { wind: 0.95, d: 15, v: 980 },
  guo: { wind: 0.85, d: 13, near: 300, past: 230, far: 640, t: 0.17 }, // past: so far behind her he stops
  // ---- his feet. A list: the first time she stands before him, the second, and so on
  then: [1, 1, 0.5, 0], // how often the one thing leads to the next, once he goes by his own name
  turned: { d: 13, reach: 260, v: 620, wind: 0.62 }, // the blow that comes after
  gives: { blows: [3, 3, 5, 1e9], keep: 0.9, far: 330, t: 0.22 }, // so many blows on his guard, none of them longer than `keep` after the last, and he is no longer there
  stand: [
    [170, 220],
    [330, 420],
  ], // by turns: well within her reach, and out of it
  spare: 3, // for whoever has lost to him so often he no longer goes through her
  away: 330, // how far from her he stands in a picture. Her other side
  // ---- the three pictures. stay: how long the strings hang there
  tai: { wind: { first: 0.7, then: 0.6 }, d: 12, reach: 760 },
  deng: { wind: 1.0, d: 13 },
  yun: { wind: 0.9, d: 13, again: 1.5, stay: 3.4 },
  pass: { home: [1.05, 1.05, 1.05], click: 19 },
  broke: 110, // what it takes out of him to lose a picture
  // A picture may go by for nothing so often. A list: the first time she stands before him, the second, and so on
  tell: [2, 1, 1], // all three taken together: then each of them comes up with the way it once was undone. One that has gone by does so anyway
  ease: [3, 2, 1], // and he takes his time over it
  slower: 1.3,
  mercy: [8, 6, 4, 3], // and it runs off the paper by itself
  // ---- with an empty hand
  lan: { wind: 1.0, d: 6, reach: 150 },
  zhua: { wind: 1.1, d: 6, reach: 170 },
  worn: 5, // so often he can be met, passed or struck
  each: 1.1, // and no more than once in this time
  last: 25, // or so long
  bind: 1.5, // the crossed blades wait for her so long, in real time
  named: 3, // how long he stands there without his name
  guard: { n: 3, through: 0.4, open: 4.6, worth: 1.5 },
  slant: 0.5, // straight at him is not across: his roads lie flatter than that, his strings stand upright
  reach: 44,
  stall: 0.3,
  red: 0,
  // ---- 挑战. order: how he comes at her in his first age; proofs: so many of his own blades to be turned, each in another move; open: how long he reels; cut: and how much of his life that may cost him; mild: from so many defeats on it is as it always was
  hard: {
    order: ['zheng', 'guo', 'zheng', 'lang', 'tui', 'ming'],
    proofs: 2,
    open: 2.3,
    cut: 0.22,
    mild: 3,
  },
};
// The steel is part of each armed pose. Empty hands are a separate set,
// including for hit reactions and the papers copied from the earlier scenes.
const ARMED = {
  run: 'stand',
  hover: 'wind',
  down: 'hurt',
  sh1: 'wind',
  sh2: 'stand',
  tidy: 'wind',
  dash: 'strike',
  spin: 'strike',
  veil: 'wind',
  cut: 'strike',
};
const BARE = {
  stand: 'empty',
  run: 'turn',
  wind: 'turn',
  draw: 'turn',
  hover: 'turn',
  down: 'hurt',
  thrust: 'catch',
  strike: 'block',
  slam: 'block',
  spin: 'turn',
  veil: 'empty',
};
// the same numbers, with his blade as slow to go home as the rest of it
const LATE = { ...N, pass: { ...N.pass, home: N.pass.home.map((v) => v * N.slower) } };
const SCENES = ['tai', 'deng', 'yun'],
  BY = { tai: ['yu', 'sha'], deng: ['sha', 'cheng'], yun: ['cheng', 'yu'] }, // what goes by before it
  TELL = {
    tai: { k: [['白光', ''], ['J'], '格开，袖子就裂'], big: '你见过这一幕' },
    deng: { k: [['W', 'K'], '斜穿他的红路，再归鞘'], big: '你见过这一幕' },
    yun: { k: [['K'], '斜着穿过去', ['L'], '归鞘'], big: '你见过这一幕' },
  },
  OWN = ['zheng', 'tui'], // his own sword, and nothing else about it
  LAWS = '视听食息',
  RED = [1, 0.12, 0.05, 1],
  GOLD = [0.62, 0.4, 0.06],
  STEEL = [0.7, 0.74, 0.82, 1];
const over = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};

// 铭文: one character of the law, in gold. The ground says where it will come down
class Law {
  constructor(from, x, ch) {
    Object.assign(this, { from, x, ch, t: 0, wait: N.ming.wind, y: 372 });
  }

  step(dt, g) {
    this.t += dt;
    if (!this.w) {
      this.w = g.words.write(this.ch, this.x, { p: 1, size: 96, top: this.y + 96, col: GOLD, pace: 0.3, quiet: true });
    }
    if (this.t < this.wait) return;
    const p = g.player,
      was = this.y;
    this.y = Math.max(0, this.y - N.ming.v * dt);
    this.w.top = this.y + 118;
    if (!this.done && Math.abs(p.x - this.x) < N.ming.w && p.y < was + 90 && p.y + 150 > this.y) {
      if (p.hurt(N.ming.d, sign(p.x - this.x) || 1, this.from, true)) this.done = 1;
    }
    if (this.y > 0) return;
    if (!this.down) {
      this.down = 0.001;
      g.sfx('slam');
      g.shake(7, 0, -6);
      g.fx.ink(this.x, 30, 7, 240);
      g.fx.dust(this.x, 0, 6, 0);
      this.w.out = 1;
    }
    return (this.down += dt) < 0.3;
  }

  draw(b) {
    const u = clamp(this.t / this.wait);
    if (this.down) return;
    b.quad(this.x, 5, N.ming.w * 2.3, 22, 0, [RED[0], RED[1], RED[2], 0.35 + 0.65 * u], M.RING, 1.5, 0.4);
    b.quad(this.x, 5, N.ming.w * 2 * u, 14, 0, [0.7, 0.42, 0.05, 0.5], M.DISC, 0.4);
  }
}

export class Hui extends Self {
  static names = ['梦主 · 子休', '梁相 · 惠施']; // what stands over his bar, before the first white blade and after
  static is = {
    name: '惠施',
    ages: ['破名立真', '盛景回响', '凡人执念'],
    turn: N.turn,
    moves: {
      zheng: ['正剑', '白'],
      tui: ['推山', '白'],
      ming: ['铭文', '地'],
      lang: ['山水浪', '红'],
      guo: ['过身', '红'],
      tai: ['戏台 · 连袖', '白', 2],
      deng: ['莲灯 · 红路', '红', 2],
      yun: ['云霞 · 拨弦', '红', 2],
      lan: ['伸手拦', '白', 3],
      zhua: ['抓刃', '白', 3],
    },
  };

  constructor(g, o) {
    super(g, { w: 28, h: 176, ...o }, N);
    this.lines = g.dream.words.said || {};
    this.named = !!g.save.told('paper.named'); // once is enough: afterwards he goes by his own
    this.say = Hui.names[this.named ? 1 : 0];
    this.rig = new Figure('last', 'hui', { hip: 88, first: 'kneel', names: ARMED });
    this.broken = new Set(); // the pictures that have run off the paper
    this.fails = { tai: 0, deng: 0, yun: 0 };
    this.scene = null;
    this.next_ = 0;
    this.strings = null;
    this.aims = null;
    this.hand = { x: o.x - 40, y: 88 };
    this.met_ = 0;
    this.metT = 0;
    this.blows = this.blowT = 0; // on his guard, one after the other
    this.gait = 0;
    this.hard = !!g.challenge;
    this.turn_n = 0; // how many moves he has made in his first age
    this.proofs = 0; // how many of his own blades have been turned
    this.proofAt = -1; // and in which of them last
    this.used = { tui: 1 }; // the push can wait: first the ones that make her move
    this.fr = 'kneel';
    this.f = -1;
    this.x = o.x;
    this.rig.update(0.001, this.x, this.y, -1, 'kneel');
    if (o.done) this.settle();
  }

  // 挑战, and she has not lost to him so often yet that he gives way
  get strict() {
    return this.hard && this.g.tries < N.hard.mild;
  }

  // 挑战: the name hangs by a thread and that sword is on its way; or he stands in a picture
  get challengeWindow() {
    if (!this.hard || this.st !== 'fight') return false;
    return this.phase === 1 ? OWN.includes(this.last) && this.proofs === N.hard.proofs - 1 : !!this.scene;
  }

  get page() {
    return this.g.rules.find((r) => r.crack);
  }

  // ---- he sits by the brook, hears three steps, and looks up
  *enter() {
    const g = this.g,
      p = g.player,
      page = this.page;
    p.ctl = false;
    p.vx = 0;
    g.cam.look = [this.mid - 60, 0.7];
    this.fr = 'kneel';
    yield g.tries ? 0.3 : 1.2;
    this.fr = 'hear';
    if (!g.tries) {
      const L = this.lines.meet || [];
      yield* this.talk(L.slice(0, 3));
      this.rise_();
      yield 0.9;
      yield* this.talk(L.slice(3));
    } else this.rise_();
    yield 0.6;
    if (page) page.shake = 0.15;
    g.sfx('gong');
    g.cam.look = null;
    p.ctl = true;
    this.st = 'fight';
    this.next(0.4);
  }

  rise_() {
    this.fr = null;
    this.g.sfx('shing');
    this.rig.play('up', [
      [0.35, 'hear', { sy: 0.9 }, {}],
      [0.3, 'tidy', {}, {}],
    ]);
  }

  // ---- how much of a blow gets in, and how far down
  get share() {
    if (this.open) return N.guard.worth;
    if (this.st === 'stun') return 1;
    const shut = this.phase === 1 ? !this.named || this.strict : this.phase === 2 && this.broken.size < 3;
    return shut ? (this.plain ? Math.max(0.62, this.through) : this.through) : 1;
  }

  hurtBy(d) {
    if (this.over || this.phase > 2) return;
    const lo = N.turn[this.phase - 1] * this.maxHp,
      k = (this.whole ? 1 : this.share) * (this.st === 'stun' ? 1.35 : 1),
      once = this.hard && this.open;
    super.hurtBy(
      Math.min(d, Math.max(0, (this.hp - lo) / k), once ? Math.max(0, (this.hp - this.costs) / k) : Infinity),
    );
    if (this.hp < lo + 1) this.hp = lo - 0.01;
    else if (once && this.hp <= this.costs + 1) this.stunT = Math.min(this.stunT, 0.12);
  }

  // worn out he may be; his name and his pictures are something else. While he stands in one he does not reel: it has to be undone the way it once was
  stagger(t) {
    // 挑战: hacking at him does not make him reel either
    if (this.scene || (this.strict && t === undefined)) {
      this.poise = Math.min(this.poise, this.need * 0.9);
      return;
    }
    this.costs = this.hp - N.hard.cut * this.maxHp;
    super.stagger(t ?? 2.3);
  }

  // the number for one who has lost to him so often
  given(L) {
    return L[Math.min(this.g.tries || 0, L.length - 1)];
  }

  // how long he takes over this picture
  slow_(k) {
    return this.fails[k] >= this.given(N.ease) ? N.slower : 1;
  }

  recover() {}
  spent() {}

  get answer() {
    return null;
  }

  // he changes when his life says so, and not before what belongs to this age is gone
  rise(turn_) {
    if (this.phase > 2 || this.over || this.due(turn_) <= this.phase) return 0;
    // the sandbox wants him older at once
    if (this.since < -1e8) {
      this.since = this.t;
      this.named = true;
      this.say = Hui.names[1];
      this.toSay = null;
      if (this.phase > 1) SCENES.forEach((k) => this.broken.add(k));
    }
    if (this.phase === 1 ? !this.named || this.toSay : this.broken.size < 3 || this.toSay) return 0;
    if (this.st !== 'fight' || this.speaking) return 0;
    return this.phase + 1;
  }

  ages(ph) {
    this.phase = ph;
    this.halt();
    this.onBreak();
    this.force = null;
    this.run(ph === 2 ? this.second() : this.third());
  }

  *second() {
    const g = this.g,
      page = this.page;
    this.kept = 0;
    this.left = 3;
    if (this.hard) this.last = 'tai'; // first a move of his own
    this.vx = 0;
    g.sfx('wipe');
    this.rig.play('v', [
      [0.3, 'veil', { sy: 0.96 }, {}],
      [2, 'veil', {}, {}],
    ]);
    if (page) page.shake = 0.6;
    yield 0.8;
    this.next(0.2);
  }

  *third() {
    const g = this.g,
      page = this.page,
      [x, y] = this.rig.j.tip;
    g.haz = [];
    this.broke_ = 1;
    this.rig.names = BARE;
    g.sfx('shard');
    g.sfx('break');
    g.stop(0.12);
    g.shake(12);
    g.fx.spark(x, y, PI / 2, 22, STEEL, 900, 1.6);
    g.fx.ink(x, y, 9, 300);
    this.fr = 'hurt';
    this.vx = 0;
    this.age3 = this.t;
    if (page) {
      page.show(null);
      page.shake = 1;
    }
    yield 1.3;
    this.next(0.3);
  }

  get cells() {
    return 0;
  }

  // ---- what comes next
  *think(w) {
    const g = this.g,
      p = g.player,
      bare = this.phase > 2;
    this.rig.stop();
    this.fr = null;
    if (this.toSay) yield* this.speak();
    const want = bare ? 130 : rnd(...N.stand[(this.gait ^= 1)]);
    this.tick = (dt) => {
      const dx = p.x - this.x,
        d = Math.abs(dx);
      this.f = sign(dx || 1);
      const v = d > want + 40 ? this.f : d < want - 50 && !bare ? -this.f : 0;
      this.vx = damp(this.vx, v * (bare ? 420 : 330), 7, dt);
    };
    let left = null;
    for (let t = 0; t < w; t += 0.03) {
      yield 0.03;
      if (bare || this.blows < this.given(N.gives.blows) || this.force) continue;
      yield* this.gives();
      left =
        this.phase === 1 && this.strict ? null : this.named ? this.least(['zheng', 'guo', 'lang', 'ming']) : 'zheng';
      break;
    }
    this.tick = null;
    if (p.dead) return void this.next(1);
    const m = this.force || (this.due_ || this.owes_ ? null : left) || this.choose();
    this.force = null;
    this.last2 = this.last;
    this.last = m;
    this.scene = SCENES.includes(m) ? m : null;
    this.used[m] = (this.used[m] || 0) + 1;
    this.turn_n++;
    yield* this[m](1);
    if (this.scene) this.missed(m);
    this.next(this.by(N.rest));
  }

  // he does not stand there to be cut at. Back, if there is paper behind him; if not, past her
  *gives() {
    const g = this.g,
      p = g.player,
      B = N.gives,
      [l, r] = this.lock,
      d = -sign(p.x - this.x || 1),
      room = d > 0 ? r - this.x : this.x - l;
    this.blows = 0;
    g.sfx('wipe');
    g.fx.ink(this.x, this.y + 70, 7, 260);
    yield* this.goes(room > B.far + 40 ? this.x + d * B.far : p.x - d * B.far * 0.75, B.t);
    yield 0.12;
  }

  // on his feet from here to there, sword down; there is nothing in it that hurts
  *goes(x, sec) {
    const g = this.g,
      p = g.player,
      x0 = this.x,
      x1 = clamp(x, this.lock[0] + 60, this.lock[1] - 60);
    let t = 0;
    this.vx = 0;
    this.rig.play('v', [[sec + 0.2, 'veil', { sy: 0.94, sx: 1.05 }, { sy: 0.98 }]]);
    this.tick = (dt) => {
      t += dt;
      this.x = lerp(x0, x1, E.io(clamp(t / sec)));
      this.vx = 0;
      this.f = sign(p.x - this.x || 1);
      if ((this.gt = (this.gt || 0) - dt) <= 0 && t < sec) {
        this.gt = 0.03;
        this.snapG = 1;
      }
    };
    yield sec;
    this.tick = null;
    this.rig.stop();
  }

  // Whoever sheathes over a light of his has not seen it: the ink covers everything. So it comes once more before he does; only once, or she could keep him standing there
  *lead(T, red, L = LEAD) {
    const cue = this.preFlash; // what white() has just announced: a blade she can turn
    yield Math.max(0.02, T - L);
    for (let i = 0; i < 2; i++) {
      this.inked = !!this.g.seq;
      if (i) this.f = sign(this.g.player.x - this.x || 1); // she may have gone through him meanwhile
      this.flashTip(red, L);
      yield L;
      if (!this.inked || i) return;
      while (this.g.seq) yield 0.02;
      this.preFlash = cue; // announced again as well, or it would be drawn as a thrown thing's
      yield 0.16;
    }
  }

  // one thing leads to the next: for whoever has taken the name off him, and less so for one he has beaten
  get goesOn() {
    return (this.named || this.hard) && rnd() < this.given(N.then);
  }

  // the blow that comes after something else: he walks up, and it has its light like any other
  *turned() {
    yield* this.close(230);
    yield* this.blow(N.turned.wind, 'strike', N.turned);
    yield 0.3;
  }

  choose() {
    const L = this.by(N.moves);
    if (this.phase === 3) return this.last === 'lan' ? 'zhua' : 'lan';
    if (this.phase === 1 && this.strict && !this.owes_) return N.hard.order[this.turn_n % N.hard.order.length];
    if (!this.begun) {
      this.begun = 1;
      return 'zheng';
    }
    if (this.owes_) return 'jia';
    if (this.due_) {
      for (let i = 0; i < 3; i++) {
        const k = SCENES[(this.next_ + i) % 3];
        if (this.broken.has(k)) continue;
        this.next_ = SCENES.indexOf(k) + 1;
        return k;
      }
    }
    // as long as he goes by the other name his sword is what he shows most
    if (!this.named && this.last !== 'zheng' && rnd() < 0.5) return 'zheng';
    return this.least(L);
  }

  // what she has seen least of
  least(L) {
    const set = L.filter((m) => m !== this.last && (m !== 'guo' || (this.g.tries || 0) < N.spare)),
      n = Math.min(...set.map((m) => this.used[m] || 0));
    return pick(set.filter((m) => (this.used[m] || 0) === n));
  }

  // is it time for one of the pictures
  get due_() {
    return this.phase === 2 && this.broken.size < 3 && !SCENES.includes(this.last);
  }

  // she has never turned a blade of his, and has cut him so far all the same
  get owes_() {
    return this.phase === 1 && !this.named && this.hp <= N.turn[0] * this.maxHp;
  }

  // ---- 对谈: nobody strikes, and what was once said on the bridge comes down on the paper
  *speak() {
    const g = this.g,
      p = g.player,
      id = this.toSay,
      L = this.lines[id],
      Q = (g.dream.words.quotes || {})[id] || {};
    this.toSay = null;
    if (!L || g.save.told(`paper.${id}`)) return;
    g.save.tell(`paper.${id}`, ALL);
    if (this.quiet || (g.fast && !g.slowTalk)) return;
    this.speaking = 1;
    g.haz = [];
    g.waves = [];
    p.ctl = false;
    this.vx = 0;
    this.fr = 'stand';
    this.f = sign(p.x - this.x || 1);
    for (let i = 0; i < 80 && (!p.ground || g.seq || p.st === 'dash'); i++) yield 0.03;
    p.vx = 0;
    p.f = -this.f;
    yield 0.35;
    let last = -1;
    g.talk.start(L, this);
    while (g.talk.on) {
      if (last !== g.talk.i) {
        last = g.talk.i;
        if (Q[last]) {
          for (const q of g.words.list) q.out = 1;
          g.words.write(Q[last], (p.x + this.x) / 2, {
            p: 0.9,
            size: 44,
            top: 446,
            pace: 0.1,
            col: [0.01, 0.01, 0.015],
          });
        }
      }
      yield 0.03;
    }
    yield 0.5;
    for (const q of g.words.list) q.out = 1;
    this.speaking = 0;
    p.ctl = true;
  }

  // ---- 破名
  unname() {
    const g = this.g;
    if (this.named) return;
    this.named = true;
    g.save.tell('paper.named', ALL);
    this.halt();
    this.onBreak();
    this.st = 'fight';
    this.stunT = 0;
    this.run(this.bared());
  }

  *bared() {
    const g = this.g,
      p = g.player;
    g.sfx('break');
    g.stop(0.14);
    g.shake(9);
    this.say = Hui.names[1];
    const x = this.x,
      y = this.y + 250;
    g.fx.ink(x, y, 24, 420);
    g.fx.petals(x, y, 14, [[0.03, 0.03, 0.04, 1]], 420, 0);
    this.fr = 'hurt';
    this.vx = -this.f * 160;
    yield 0.45;
    this.vx = 0;
    this.toSay = 'name';
    yield* this.speak();
    this.toSay = 'first';
    if (p.dead) return void this.next(1);
    this.stagger(this.hard ? N.hard.open : N.named);
  }

  // 挑战: is this the blade that takes it off him. The two strokes of one move are one
  proven() {
    if (!this.strict) return true;
    if (!OWN.includes(this.last) || this.proofAt === this.turn_n) return false;
    this.proofAt = this.turn_n;
    if (++this.proofs < N.hard.proofs) return this.fray();
    this.proofs = 0;
    return true;
  }

  // it has cracked, and still holds. -> false
  fray() {
    const g = this.g;
    g.sfx('snag');
    g.fx.ink(this.x, this.y + 250, 9, 300);
    g.fx.petals(this.x, this.y + 250, 7, [[0.03, 0.03, 0.04, 1]], 380, 0);
    this.refuse('裂', this.h + 90, 0.4);
    return false;
  }

  // they have come to cross blades: she need not have wanted it. It costs nothing, and it cannot be lost
  *jia() {
    const g = this.g,
      p = g.player;
    yield* this.close(118);
    for (let i = 0; i < 60 && (!p.ground || g.seq || p.st === 'dash' || p.st === 'hurt'); i++) yield 0.03;
    if (p.dead || this.named) return;
    this.f = sign(p.x - this.x || 1);
    p.ctl = false;
    p.vx = 0;
    p.f = -this.f;
    p.inv = 9;
    p.atk = null;
    p.to('idle');
    p.rig.play('bind', [[60, 'guard', { x: 8 }, {}]]);
    this.rig.play('bind', [[60, 'strike', { x: -40 }, { x: -44 }]]);
    g.sfx('clang');
    g.shake(6);
    const B = (this.bind = { t0: g.t, go: 0 });
    g.fx.spark((p.x + this.x) / 2, 120, PI / 2, 16, STEEL, 700, 1.4);
    g.cam.look = [(p.x + this.x) / 2, 0.9];
    while (!B.go && g.t - B.t0 < N.bind && g.t >= B.t0) {
      g.slow = 0.08;
      g.hintNow = g.t - B.t0 > 0.35 ? { k: [['J']] } : null;
      g.cam.tz = 1.14;
      yield 0.008;
    }
    this.bind = null;
    g.slow = 0;
    g.hintNow = null;
    g.cam.look = null;
    g.cam.tz = 1;
    p.rig.stop();
    p.inv = 0.8;
    p.ctl = true;
    g.sfx('clang');
    g.v.flash = 0.4;
    p.rig.play('up', [
      [0.16, 'up', { sx: 1.1 }, {}],
      [0.2, 'idle', {}, {}],
    ]);
    this.unname();
  }

  key(k) {
    if (this.bind) {
      if (k === 'atk' && this.g.t - this.bind.t0 > 0.25) this.bind.go = 1;
      return true;
    }
    if (this.over || this.phase > 2) {
      const h = this.g.rules.find((r) => r.halfway);
      if (h) return h.key(k);
      if (k === 'ult') return true;
    }
    return false;
  }

  onParry(p, fine) {
    if (this.over) return;
    if (this.phase > 2) return this.worn();
    const k = this.scene;
    super.onParry(p, fine);
    if (this.over) return;
    if (this.phase === 1) {
      if (!this.proven()) return;
      if (this.strict && this.named) this.stagger(N.hard.open);
      else this.unname();
    } else if (k === 'tai') this.lost(k);
  }

  onPass(p, a) {
    if (this.phase > 2) return this.worn();
    super.onPass(p, a);
  }

  onHit(a) {
    if (this.phase < 3) {
      if (this.st === 'fight') {
        this.blows += a.heavy ? 2 : 1;
        this.blowT = N.gives.keep;
      }
      return super.onHit(a);
    }
    this.ink(a.dir);
    this.worn();
    return true;
  }

  // on his arm it is only ink
  ink(dir = 1) {
    const g = this.g;
    g.sfx('wipe');
    g.fx.ink(this.x + this.f * 40, this.y + 118, 5, 220);
    g.fx.petals(this.x + this.f * 40, this.y + 118, 6, [[0.05, 0.05, 0.07, 1]], 260 * Math.abs(dir), 0);
  }

  onButterfly(power) {
    if (this.phase > 2) return false;
    const r = super.onButterfly(power);
    if (r && this.phase === 2 && this.scene) this.lost(this.scene);
    return r;
  }

  // his pictures are undone by going through (K). What the last cut of a chain leaves in the air is no way through anything
  crossed(s) {
    if (s.free && !s.gap) return;
    super.crossed(s);
    const S = this.strings;
    if (!S || this.over) return;
    const a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
    for (const q of S.L) {
      if (q.cut || !over(s.a, s.b, q.a, q.b)) continue;
      if (turn(a, Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0])) < N.slant) continue;
      q.cut = 1;
      s.str = 1;
      s.hits.add(this);
      const x = (s.a[0] + s.b[0]) / 2;
      this.g.sfx('snag');
      this.g.fx.spark(x, s.a[1], PI / 2, 10, [0.88, 0.94, 1, 1], 700, 1);
    }
  }

  onCut(n, lines, ins, gold, L = []) {
    if (this.phase > 2) {
      this.ink();
      this.worn();
      return false;
    }
    const str = this.strings && L.some((s) => s.str),
      r = super.onCut(n, lines, ins, gold, L);
    if (str && !this.over && this.phase === 2) this.lost('yun');
    return r;
  }

  // Self's empty scabbard: here it is a picture that goes
  fizzle() {
    const g = this.g;
    this.home = null;
    this.tick = null;
    this.float = false;
    g.popAt(this.x, this.y + 230, '空鞘', { size: 9, color: '#0b0a0c', life: 900 });
    this.lost('deng');
    if (this.st === 'fight' && this.home === null && !this.co) this.next(0.3);
  }

  // ---- the pictures
  missed(k) {
    const g = this.g;
    this.scene = null;
    if (g.hintNow === TELL[k]) g.hintNow = null;
    if (this.broken.has(k) || this.over) return;
    if (++this.fails[k] >= this.given(N.mercy)) this.lost(k);
  }

  lost(k) {
    if (this.phase !== 2 || this.over || this.broken.has(k)) return;
    const g = this.g,
      page = this.page;
    this.broken.add(k);
    this.left = 3 - this.broken.size;
    this.shown = 1;
    this.scene = null;
    if (g.hintNow === TELL[k]) g.hintNow = null;
    if (page) page.wipe(k);
    this.whole = true;
    this.hurtBy(N.broke);
    this.whole = false;
    this.halt();
    this.onBreak();
    this.st = 'fight';
    g.sfx('break');
    g.stop(0.1);
    g.shake(10);
    g.fx.ink(this.x, this.cy, 24, 460);
    this.toSay = SCENES[this.broken.size - 1]; // the first part comes first, whichever picture it was
    this.run(this.reels());
  }

  *reels() {
    this.vx = -this.f * 120;
    this.fr = 'hurt';
    yield 0.7;
    this.vx = 0;
    yield* this.speak();
    if (this.broken.size > 2) {
      this.stagger(this.hard ? N.hard.open : N.guard.open);
      return;
    }
    this.next(0.5);
  }

  *shows(k) {
    const page = this.page;
    const { tai, deng, yun } = this.fails;
    if ((this.fails[k] || tai + deng + yun >= this.given(N.tell)) && !this.quiet) this.g.hintNow = TELL[k];
    if (!page) return;
    this.rig.play('v', [
      [0.24, 'veil', { sy: 0.96 }, {}],
      [3, 'veil', {}, {}],
    ]);
    this.vx = 0;
    // he goes into the picture on the side she is not looking at
    const p = this.g.player,
      d = sign(p.x - this.x || 1),
      [l, r] = this.lock,
      room = d > 0 ? r - p.x : p.x - l;
    this.blows = 0;
    yield* this.goes(p.x + (room > N.away + 60 ? d : -d) * N.away, 0.42);
    this.rig.play('v', [[3, 'veil', { sy: 0.98 }, {}]]);
    if (!this.quiet) yield* page.pass(BY[k], this.fails[k] ? 0.2 : 0.5);
    page.show(k);
    yield 0.45;
    this.rig.stop();
  }

  *tai() {
    yield* this.shows('tai');
    const k = this.slow_('tai'),
      W = N.tai.wind;
    yield* sleeves(this, { ...N.tai, wind: { first: W.first * k, then: W.then * k } });
  }

  // 万盏莲灯: three red roads from lamp to lamp, and then his blade goes home on them
  *deng() {
    const g = this.g,
      p = g.player,
      B = N.deng;
    yield* this.shows('deng');
    const k = this.slow_('deng'),
      wind = B.wind * k,
      [l, r] = this.lock,
      x0 = clamp(p.x, l + 380, r - 380),
      A = (this.aims = { t: 0, T: wind, x: x0, L: [] }),
      put = (x) =>
        (A.L = [
          [
            [x - 330, 36],
            [x + 330, 330],
          ],
          [
            [x + 330, 36],
            [x - 330, 330],
          ],
          [
            [x - 380, 196],
            [x + 380, 232],
          ],
        ]);
    put(x0);
    this.f = sign(p.x - this.x || 1);
    this.rig.play('w', [[2, 'draw', { x: 0 }, { x: -10 }]]);
    this.tick = (dt) => {
      A.t += dt;
      if (A.t < wind - 0.4) put((A.x = damp(A.x, clamp(p.x, l + 380, r - 380), 8, dt)));
    };
    yield* this.lead(wind, true);
    this.tick = null;
    const L = A.L;
    this.aims = null;
    this.torn = 0;
    this.rig.play('h', [[0.6, 'thrust', { sx: 1.1, x: 14 }, {}]]);
    g.sfx('dash', 2);
    g.shake(6);
    if (L.some(([a, b]) => segDist(p.x, p.cy, a[0], a[1], b[0], b[1]) < 40))
      p.hurt(B.d, sign(p.x - this.x) || 1, this, true);
    for (const [a, b] of L) this.roads.push({ a, b, t: 0, sd: rnd(9) });
    g.sfx('seam', 3);
    yield 0.12;
    this.N = k > 1 ? LATE : N;
    yield* this.shut(3, 1);
  }

  // 云霞飞仙: silver strings across the clouds. He plucks them, and they come down
  *yun() {
    const g = this.g,
      p = g.player,
      B = N.yun;
    yield* this.shows('yun');
    const k = this.slow_('yun'),
      x = clamp(p.x, this.lock[0] + 260, this.lock[1] - 260),
      S = (this.strings = {
        t: 0,
        hum: 0,
        out: 0,
        L: [-170, 0, 170].map((d) => ({ a: [x + d * 1.7, 760], b: [x + d, 4], cut: 0, sd: rnd(9) })),
      });
    this.f = sign(p.x - this.x || 1);
    this.tick = (dt) => {
      S.t += dt;
      S.hum = Math.max(0, S.hum - dt * 4);
    };
    for (let i = 0; i < 2; i++) {
      this.rig.play('w', [[2, 'wind', { x: 0 }, { x: -12 }]]);
      S.lit = 1;
      yield* this.lead((i ? B.again : B.wind) * k, true);
      S.lit = 0;
      S.hum = 1;
      this.rig.play('h', [[0.5, 'spin', { sx: 1.1 }, {}]]);
      g.sfx('qin', { k: 2 + i, v: 1 });
      g.sfx('snag');
      for (const q of S.L) {
        const at = lerp(q.b[0], q.a[0], clamp((p.cy - q.b[1]) / (q.a[1] - q.b[1])));
        if (!q.cut && Math.abs(p.x - at) < 34 && p.hurt(B.d, sign(p.x - this.x) || 1, this, true)) break;
      }
      yield 0.5;
    }
    yield Math.max(0.1, B.stay - B.wind - B.again);
    this.strings = null;
    this.tick = null;
  }

  // ---- his own, a sword as straight as he is
  *blow(wind, fr, B, o = {}) {
    const g = this.g,
      p = g.player;
    this.f = sign(p.x - this.x || 1);
    this.vx = 0;
    this.rig.play('w', [
      [0.2, 'wind', { x: 0 }, { x: -14, r: 0.04 }],
      [2, 'wind', { x: -14, r: 0.04 }, { x: -24, r: 0.08 }],
    ]);
    yield* this.white(wind);
    this.rig.play('h', [
      [0.1, fr, { sx: 1.16, x: 24 }, { x: 10 }],
      [0.6, fr, { x: 10 }, {}],
    ]);
    g.sfx('swing', o.heavy ? 3 : 1);
    this.vx = this.f * B.v;
    if (!o.bare)
      this.arc(20, 104, 110, B.reach, { a0: 1.5, a1: -0.9, sq: o.heavy ? 0.7 : 0.42, c: [0.5, 0.46, 0.62, 1] });
    let t = 0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      this.vx = damp(this.vx, 0, 9, dt);
      if (t > 0.13 || done) return;
      const r = this.strike(
        [this.x + this.f * B.reach * 0.5, this.y + 100, B.reach * 0.5, o.heavy ? 70 : 46],
        B.d,
        false,
      );
      if (r) done = 1;
      if (r === 'hit' && B.push) p.vx = this.f * B.push;
    };
    yield 0.3;
    this.tick = null;
  }

  *zheng() {
    yield* this.close(210);
    yield* this.blow(N.zheng.wind.first, 'thrust', N.zheng);
    yield 0.06;
    yield* this.blow(N.zheng.wind.then, 'strike', N.zheng);
    yield 0.3;
  }

  *tui() {
    yield* this.close(190);
    yield* this.blow(N.tui.wind, 'slam', N.tui, { heavy: 1 });
    this.g.shake(9, this.f * 8, 0);
    this.g.fx.dust(this.x + this.f * 120, 0, 9, this.f);
    yield 0.45;
  }

  *ming() {
    const g = this.g,
      p = g.player,
      s = pick([1, -1]);
    this.f = sign(p.x - this.x || 1);
    this.vx = 0;
    this.rig.play('w', [[3, 'veil', { sy: 0.97 }, {}]]);
    g.sfx('brush', 4);
    const x = p.x;
    [-1, 0, 1, 2].forEach((i, n) => g.haz.push(new Law(this, x + s * i * N.ming.gap, LAWS[n])));
    if (!this.goesOn) {
      yield N.ming.wind + 0.45;
      yield 0.3;
      return;
    }
    // while they still hang there he walks round to the side with fewer of them
    this.tick = (dt) => {
      const to = clamp(x - s * 330, this.lock[0] + 60, this.lock[1] - 60) - this.x;
      this.vx = damp(this.vx, clamp(to * 5, -430, 430), 8, dt);
      this.f = sign(p.x - this.x || 1);
    };
    yield N.ming.wind + 0.3;
    this.tick = null;
    yield* this.turned();
  }

  // 过身: her own way through, given back. Red: against it, or out of it. Then he is behind her
  *guo() {
    const g = this.g,
      p = g.player,
      B = N.guo;
    yield* this.close(B.near);
    this.f = sign(p.x - this.x || 1);
    this.vx = 0;
    this.rig.play('w', [
      [0.24, 'draw', { sy: 0.97 }, { x: -12, r: 0.04 }],
      [2, 'draw', { x: -12, r: 0.04 }, { x: -28, r: 0.09 }],
    ]);
    yield* this.lead(B.wind, true);
    const f = this.f, // as he stood when the light came: whoever is behind him by now is through already
      x0 = this.x,
      x1 = clamp(x0 + f * clamp(Math.abs(p.x - x0) + B.past, 320, B.far), this.lock[0] + 60, this.lock[1] - 60);
    this.rig.play('h', [
      [0.08, 'thrust', { sx: 1.24, sy: 0.92, x: 26 }, { x: 10 }],
      [0.5, 'thrust', { x: 10 }, {}],
    ]);
    g.sfx('dash', 2);
    g.shake(5, f * 6);
    let t = 0,
      was = x0,
      done = 0;
    this.tick = (dt) => {
      t += dt;
      this.x = lerp(x0, x1, E.out(clamp(t / B.t)));
      this.vx = 0;
      if (t < B.t + 0.03) this.snapG = 1;
      const near = (p.x - was) * f,
        far = (p.x - this.x) * f;
      was = this.x;
      if (t < B.t && !done && near > 0 && far < 34 && p.y < 140) done = p.hurt(B.d, f, this, true);
    };
    yield B.t + 0.14;
    this.tick = null;
    g.fx.ink(x0, 60, 6, 240);
    this.f = sign(p.x - this.x || 1);
    if (this.goesOn) yield* this.turned();
    else yield 0.45;
  }

  *lang() {
    const g = this.g,
      p = g.player;
    this.f = sign(p.x - this.x || 1);
    this.vx = 0;
    this.rig.play('w', [[3, 'wind', { x: 0 }, { x: -20 }]]);
    const near = Math.abs(p.x - this.x) < 60 + N.lang.v * 0.34; // too near for the wave to show its own light
    g.haz.push(
      new Surge(this, this.x + this.f * 60, 0, this.f, {
        dmg: N.lang.d,
        v: N.lang.v,
        wait: N.lang.wind,
        lit: near,
        tint: [0.34, 0.36, 0.42, 1],
      }),
    );
    if (near) yield* this.lead(N.lang.wind, true);
    else yield N.lang.wind;
    this.rig.play('h', [[0.6, 'slam', { sx: 1.1, x: 14 }, {}]]);
    g.sfx('whale');
    if (!this.goesOn) return void (yield 0.8);
    // right behind it he comes himself
    yield 0.34;
    yield* this.turned();
  }

  // ---- with nothing in it
  *lan() {
    yield* this.close(110);
    yield* this.blow(N.lan.wind, 'block', { ...N.lan, v: 160 }, { bare: 1 });
    yield 0.4;
  }

  *zhua() {
    yield* this.close(130);
    yield* this.blow(N.zhua.wind, 'catch', { ...N.zhua, v: 260 }, { bare: 1 });
    yield 0.4;
  }

  // it cannot kill any more
  strike(box, d, red) {
    if (this.phase > 2) d = Math.min(d, Math.max(0, this.g.player.hp - 2));
    return super.strike(box, d, red);
  }

  worn() {
    if (this.over || this.t - this.metT < N.each) return;
    this.metT = this.t;
    this.rig.squash(1.2);
    if (++this.met_ >= N.worn) this.finish();
  }

  onBreak() {
    super.onBreak();
    if (this.strings) this.strings = null;
    this.aims = this.sleeve = null;
    this.bind = null;
    for (const h of this.g.haz) if (h instanceof Law && h.w) h.w.out = 1;
    this.g.haz = this.g.haz.filter((h) => !(h instanceof Law));
  }

  // ---- he is not beaten: his strength is gone. He goes down with his hand on the blade
  finish() {
    if (this.over) return;
    const g = this.g;
    this.over = true;
    this.halt();
    this.onBreak();
    this.phase = 3;
    this.broke_ = 1;
    this.rig.names = BARE;
    this.named = true;
    this.say = null;
    this.st = 'end';
    this.fr = 'hurt';
    g.haz = [];
    g.waves = [];
    g.shots = [];
    g.hintNow = null;
    g.slow = 0;
    g.cam.look = null;
    g.cam.tz = 1;
    g.player.ctl = false;
    if (this.page) this.page.show(null);
    g.after(0.4, () => g.beat('kneels', this));
  }

  // he has knelt already: she comes back to it from a white page, or from the title
  settle() {
    this.halt();
    this.over = true;
    this.phase = 3;
    this.broke_ = 1;
    this.rig.names = BARE;
    this.named = true;
    this.say = null;
    this.st = 'end';
    this.fr = 'kneel';
    this.f = -1;
    this.kneels = 1;
    this.rig.fresh = true;
    this.rig.update(0.001, this.x, this.y, -1, 'kneel');
  }

  update(dt) {
    this.rig.names = this.phase === 3 || this.broke_ || this.sleeve ? BARE : ARMED;
    super.update(dt);
    if ((this.blowT -= dt) < 0) this.blows = 0;
    if (this.g.seq) this.inked = true;
    if (this.phase === 3 && !this.over && this.t - this.age3 > N.last) this.finish();
    // the hand that never lets go
    const h = this.hand,
      kneel = this.kneels || this.fr === 'kneel',
      grip = this.rig.j.tip,
      x = kneel ? grip[0] : this.x - this.f * 44,
      y = kneel ? grip[1] : this.y + 92;
    if (this.free) return;
    h.x = damp(h.x, x, 14, dt);
    h.y = damp(h.y, Math.min(y, 210), 14, dt);
    if (this.page) this.page.hold(h.x, h.y);
  }

  pips(b) {
    if (this.phase === 2 && this.broken.size < 3) super.pips(b, this.x, this.y + this.h + 56, 1.5);
  }

  draw(b) {
    const o = this.own;
    if (this.gone_) return;
    o.reset();
    this.rig.draw(o);
    drawSleeve(o, this, [0.62, 0.62, 0.68, 1]);
    const n = o.n * STRIDE;
    if (b.n + o.n > b.max) return;
    b.d.set(o.d.subarray(0, n), b.n * STRIDE);
    b.n += o.n;
  }

  // nothing of him is left, not in the water either
  leaves() {
    this.gone_ = this.noShadow = true;
    this.mirror = () => {};
  }

  overlay(b) {
    if (this.over || this.phase > 2) {
      return;
    }
    super.overlay(b);
    const t = this.g.t;
    if (this.aims) {
      const A = this.aims,
        k = clamp(A.t / A.T);
      for (const [a, c] of A.L) {
        b.seam(a[0], a[1], c[0], c[1], lerp(2, 7, k), [1, 0.13, 0.05, 0.3 + 0.6 * k], M.SEAM, 0);
        for (const q of [a, c]) {
          b.glow(q[0], q[1], 40, [1, 0.5, 0.2, 1], 0.4);
          b.quad(q[0], q[1], 20, 20, 0, [1, 0.62, 0.3, 1], M.DISC, 1);
        }
      }
    }
    const S = this.strings;
    if (!S) return;
    const on = clamp(S.t * 4);
    for (const q of S.L) {
      if (q.cut) continue;
      const hot = S.lit || S.hum > 0.4,
        j = (S.lit ? 5 : 26 * S.hum) * Math.sin(t * 60 + q.sd),
        P = Array.from({ length: 14 }, (_, i) => {
          const u = i / 13;
          return [lerp(q.a[0], q.b[0], u) + j * Math.sin(u * PI), lerp(q.a[1], q.b[1], u)];
        });
      b.tube(P, Array(14).fill(hot ? 5 : 2.6), hot ? [0.86, 0.12, 0.06, on] : [0.3, 0.32, 0.4, on], M.PAPER, 0, 0);
      if (hot) b.tube(P, Array(14).fill(1.8), [0.42, 0.01, 0.01, on], M.PAPER, 0, 0);
    }
  }
}
