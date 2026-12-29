// 惠施: chancellor of 梁, who has quarrelled with 子休 all his life. The night the city fell he took hold of the blade and would not let it close. One hand has never let go of it since; he fights with the other.
// 破名: he goes by another man's name. The first white blade of his that she turns takes it off him; if she never turns one, they come to cross blades in the end all the same.
// Whatever she knows he can take, and he gives it back: without the name he goes through her and turns round (过身), his sword comes in behind his own writing and behind his own wave, and whoever keeps hacking at his guard finds him gone from there.
// 挑战 (g.challenge): the first blade turned only cracks the name; he goes through her and turns on her before he shows that sword again, and then it goes. He has a move of his own before the first picture as well, and no opening costs him more than a part of his life.
// 盛景: three old pictures come up on the paper, and he stands in each and does what belonged there. Whatever undid it then undoes it now. After each of them the two talk, and nobody strikes.
// 执念: the sword is broken and the pictures are gone. He stands before the brook with an empty hand. Nothing he does now can kill, nothing she does can hurt; it only takes time.
// He is not beaten. He kneels, his hand on the blade, and from there on dreams/paper has it (half.js).
import { clamp, damp, E, lerp, PI, pick, rnd, sign, segDist } from '../util.js';
import { HuiFigure, duelFrame } from '../dreams/paper/hands.js';
import { issue, returned, releaseOrder, city, drawOrder, stepDream } from '../dreams/paper/decree.js';
import { mark } from '../drawings/strikes.js';
import { relic, rupture } from '../drawings/relics.js';
import { STRIDE } from '../batch.js';
import { ALL } from '../save.js';
import { turn, gapOf } from '../gap.js';
import { river, oldRoads, fallingStrings, fallingMark } from '../dreams/paper/river.js';
import {
  shatter,
  looseSteel,
  palm,
  handImpact,
  stepSteel,
  contact,
  signature,
  paintName,
} from '../dreams/paper/steel.js';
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
  press: [0.54, 0.43, 0.64],
  moves: [
    ['zheng', 'tui', 'ming', 'lang', 'guo'],
    ['zheng', 'tui', 'ming', 'lang', 'guo'],
    ['lan', 'zhua'],
  ],
  zheng: { wind: { first: 0.7, then: 0.55 }, d: 13, reach: 260, v: 620 },
  tui: { wind: 0.9, d: 18, reach: 230, v: 760, push: 620 },
  ming: { wind: 0.95, d: 13, gap: 190, w: 50, v: 1500 },
  lang: { wind: 0.95, d: 15, v: 980 },
  juan: { wind: 1.04, wave: 0.46, reach: 690, h: 105, d: 16, show: 1.46, caught: 1.05, open: 1.95 },
  // Leave something for each answer, including the pursuit after the
  // name cracks. These are fractions of actual HP, not additional lives.
  mask: 0.88,
  afterName: 0.76,
  pictures: [0.6, 0.51, 0.41],
  // Shares of the 110 points for a picture. One sleeve, two roads or
  // a live string can pay part of it early. A replay cannot pay twice.
  nick: { tai: 55, deng: 32, yun: 55 },
  // Health fractions. A counter earns its own cut, so an ordinary hit
  // loses leverage near a scene change, especially during the last reel.
  inkGuard: { lead: 0.021, tail: 0.06, min: 0.12, stagger: 0.52, share: 0.32, edge: 0.0008 },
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
    order: ['zheng', 'guo', 'zheng'],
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
const FOLD_DRAW = { big: '卷地', k: ['跳过墨浪，或迎着', ['红光', ''], ['K'], '穿过去'] };
const FOLD_SEAM = { k: [['K'], '穿过掌下金缝', ['L'], '归鞘'] };
const FOLD_CUT = { k: [['L'], '归鞘'] };
const WATCH = { big: '云霞', k: ['先避红弦，等它变银'] };
const AGAIN = { big: '戏台', k: [['guard'], '格开第二袖'] };
const SCENES = ['tai', 'deng', 'yun'],
  BY = { tai: ['yu', 'sha'], deng: ['sha', 'cheng'], yun: ['cheng', 'yu'] }, // what goes by before it
  TELL = {
    tai: { k: [['白光', ''], ['guard'], '格开，袖子就裂'], big: '你见过这一幕' },
    deng: { k: ['等红路连稳，', ['W', 'K'], '从交点往上穿'], big: '你见过这一幕' },
    yun: { k: [['K'], '穿过银弦', ['L'], '归鞘'], big: '你见过这一幕' },
  },
  OWN = ['zheng', 'tui'], // his own sword, and nothing else about it
  LAWS = '视听食息',
  GOLD = [0.49, 0.22, 0.042],
  STEEL = [0.7, 0.74, 0.82, 1];
const over = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};

// The player can cross near either end of a road. Pin the wash and
// snapped strings to the intersection, even when the line was extended.
function crossing(s, q) {
  const x = s.b[0] - s.a[0],
    y = s.b[1] - s.a[1],
    u = q.b[0] - q.a[0],
    v = q.b[1] - q.a[1];
  const det = x * v - y * u;
  if (Math.abs(det) < 1e-6) return q.a;
  const k = clamp(((q.a[0] - s.a[0]) * y - (q.a[1] - s.a[1]) * x) / det);
  return [q.a[0] + k * u, q.a[1] + k * v];
}

// 铭文: one character of the law, in gold. The ground says where it will come down
class Law {
  constructor(from, x, ch, rank) {
    Object.assign(this, {
      from,
      x,
      ch,
      rank,
      t: 0,
      wait: N.ming.wind + (from.g.tries >= N.spare ? 0 : 0.096 * rank),
      y: 282 + 26 * (rank % 2),
    });
  }

  step(dt, g) {
    this.t += dt;
    if (!this.w) {
      this.w = g.words.write(this.ch, this.x, { p: 1, size: 88, top: this.y + 111, col: GOLD, pace: 0.3, quiet: true });
    }
    if (this.t < this.wait) return;
    const p = g.player,
      was = this.y;
    this.y = Math.max(0, this.y - N.ming.v * dt);
    this.w.top = this.y + 111;
    if (!this.done && Math.abs(p.x - this.x) < N.ming.w && p.y < was + 90 && p.y + 150 > this.y) {
      if (p.hurt(N.ming.d, sign(p.x - this.x) || 1, this.from, true, false, 'ming')) this.done = 1;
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
    if (!this.down) {
      fallingMark(b, this.x, this.y, N.ming.w, this.t, this.wait);
      const k = clamp(this.t / this.wait);
      relic(b, 'ink', this.x, this.y + 54, 129, 148, 0.28 * k - 0.19, 0.33 * k);
      relic(b, 'slips', this.x, this.y + 119, 91, 49, 0.24 - 0.22 * k, 0.91 * k, 0.07);
    } else {
      rupture(b, this.x, 12, 158, this.down / 0.3, this.rank % 2 ? 1 : -1);
    }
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
      juan: ['卷地', '红'],
      yin: ['覆印 · 归鹤', '红', 2],
      tai: ['戏台 · 连袖', '白', 2],
      deng: ['莲灯 · 红路', '红', 2],
      yun: ['云霞 · 拨弦', '红', 2],
      lan: ['伸手拦', '白', 3],
      zhua: ['抓刃', '白', 3],
    },
  };

  constructor(g, o) {
    super(g, { w: 28, h: 176, ...o }, N);
    this.quickSilver = true;
    this.lines = g.dream.words.said || {};
    this.named = !!g.save.told('paper.named'); // once is enough: afterwards he goes by his own
    this.say = Hui.names[this.named ? 1 : 0];
    if (!o.done && !this.named) g.words.todo.push('子', '休', '惠施');
    this.rig = new HuiFigure('last', 'hui', { hip: 88, first: 'kneel', names: ARMED });
    this.broken = new Set(); // the pictures that have run off the paper
    this.fails = { tai: 0, deng: 0, yun: 0 };
    this.nicks = { tai: 0, deng: 0, yun: 0 };
    this.scene = null;
    this.next_ = 0;
    this.revealing = false;
    this.owedFold = this.named && g.tries < N.spare;
    this.foldAfter = this.named ? (g.challenge ? 3 : 1) : 0;
    this.reeling = false;
    this.fold = null;
    this.folds = 0;
    this.foldMisses = 0;
    this.replied = 0;
    this.foldWins = 0;
    this.answerAt = null;
    this.strings = null;
    this.aims = null;
    this.hand = { x: o.x - 40, y: 88 };
    this.met_ = 0;
    this.metT = 0;
    this.blows = this.blowT = 0; // on his guard, one after the other
    this.gait = 0;
    this.hard = !!g.challenge;
    this.paintedBreak = true;
    this.rig.clean = true;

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

  // During the lamp tableau the red roads are the target. Pulling a
  // horizontal K up towards his chest would steal a diagonal cut, especially
  // where a wall clips most of the horizontal part of the dash.
  get aside() {
    return this.aims || this.roads?.length ? 2 : 0;
  }

  get lotus() {
    if (this.scene !== 'deng' || !this.fails.deng || this.roads.length < 2) return null;
    return crossing(this.roads[0], this.roads[1]);
  }

  get dimMarks() {
    return !!(
      this.bind ||
      this.fold?.shown ||
      this.fold?.held ||
      this.order ||
      this.revealing ||
      this.reeling ||
      this.aims ||
      this.phase === 3
    );
  }

  // 挑战, and she has not lost to him so often yet that he gives way
  get strict() {
    return this.hard && this.g.tries < N.hard.mild;
  }

  // 挑战: the name hangs by a thread and that sword is on its way; or he stands in a picture
  get challengeWindow() {
    if (!this.hard || this.st !== 'fight') return false;
    if (this.fold) return !!(this.fold.held || this.fold.shown);
    return this.phase === 1 ? OWN.includes(this.last) && this.proofs === N.hard.proofs - 1 : !!this.scene;
  }

  // The name and pictures are gates with their own count. In the last
  // exchange the health strip itself goes away, alongside the weapon.
  get duelStatus() {
    if (this.over || this.st === 'intro') return null;
    if (this.phase === 3) return { quiet: true, name: '', cue: '' };
    if (this.open) return { name: '破刃', cue: this.payoff && this.g.combat.hasHeavy ? '蓄力追击' : '追击' };
    if (this.order) {
      const o = this.order;
      if (o.stage === 'lift') return { name: '覆印', cue: '离开朱印', ratio: clamp(1 - o.t / 1.08) };
      const crane = o.crane;
      if (!crane) return { name: '归鹤', cue: '等鹤近身' };
      if (crane.back) return { name: '归鹤', cue: '还印' };
      const dx = this.g.player.x - crane.x;
      if (crane.spent || dx * crane.vx < 0) return { name: '归鹤', cue: '等追剑' };
      const eta = Math.abs(dx / crane.vx);
      return { name: '归鹤', cue: eta > 0.45 ? '等鹤近身' : '单按 J 返鹤', ratio: clamp(eta / 0.61) };
    }
    if (this.fold) {
      const f = this.fold;
      return {
        name: '卷地',
        cue: f.held ? '归鞘' : f.shown ? '穿金缝' : '跃起或迎穿',
        ratio: f.shown || f.held ? clamp(f.left / f.life) : 0,
      };
    }
    // The immediate cue wins over the objective. A new player following
    // the name plate must never be asked to parry an incoming red move.
    const tell = this.g.combat.tells.get(this);
    const answer = this.bind
      ? '架剑'
      : this.returning
        ? '回身格剑'
        : tell?.melee
          ? '格开白光'
          : this.action === 'guo' || (tell?.red && this.last === 'guo')
            ? '迎红穿'
            : this.action === 'lang' || (tell?.red && this.last === 'lang')
              ? '迎浪穿'
              : this.action === 'ming'
                ? '避开落字'
                : '';
    if (!this.named) {
      const n = this.strict ? 2 : 1;
      return {
        name: this.proofs ? '借名已裂' : '借名',
        cue: answer || (this.proofs ? '再格正剑' : '格开白光'),
        parts: n,
        ratio: (n - this.proofs) / n,
      };
    }
    if (this.phase === 2 && this.broken.size < 3) {
      const name = { tai: '戏台', deng: '莲灯', yun: '云霞' }[this.scene] || '旧景';
      const s = this.strings;
      let cue = answer;
      if (this.scene === 'tai') {
        const again = this.strict && this.fails.tai < 2;
        cue = again && !this.firstSleeve && !this.sleeve?.i ? '连格两袖' : again ? '格第二袖' : '格袖';
      } else if (this.scene === 'deng') {
        cue = this.torn >= 2 ? '' : this.roads.length ? '穿过交点' : this.aims ? '避开红路' : '等红路连稳';
      } else if (this.scene === 'yun') {
        cue = !s ? '等弦落下' : !s.armed ? '先避红弦' : s.L.some((q) => q.cut) ? '归鞘' : '穿弦归鞘';
      }
      return {
        name,
        cue,
        parts: 3,
        ratio: (3 - this.broken.size) / 3,
        motifs: ['水袖', '莲灯', '银弦'],
        values: SCENES.map((scene) => (this.broken.has(scene) ? 0 : this.nicks[scene] ? 0.5 : 1)),
        active: SCENES.indexOf(this.scene),
      };
    }
    return { name: '', cue: answer };
  }

  frameDuel(g) {
    return duelFrame(this, g);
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

  // A sword, a reflected blow, a finisher and the extra heavy hit all
  // respect the current picture. Raw story damage can set the phase floor,
  // but cannot move him into the next age without the appropriate answers.
  bladeDamage(d) {
    this.hurtBy(d, true);
  }

  hurtBy(d, weapon = this.whole || this.open) {
    if (this.over || this.phase > 2 || this.order) return;
    const lo = N.turn[this.phase - 1] * this.maxHp,
      k = (this.whole ? 1 : this.share) * (this.st === 'stun' ? 1.35 : 1),
      once = this.hard && this.open;
    const floor = weapon || !this.named ? this.stopAt : lo;
    // The opening for one painting used to spend the NEXT painting's
    // entire life. Ease out its last few cuts and save room for his reply.
    // Returning the crane and actually cutting a picture still pay in full.
    const picture = this.phase === 2 && this.broken.size < 3 && this.g.tries < N.spare;
    const borrowed = this.phase === 1 && !this.named && this.strict;
    if ((picture || borrowed) && weapon && !this.g.combat.ultimate) {
      const rule = N.inkGuard;
      const room = Math.max(0, this.hp - floor);
      const lead = picture && !this.scene ? rule.lead * this.maxHp : 0;
      const strength = lerp(rule.min, 1, clamp((room - lead) / (rule.tail * this.maxHp)));
      d *= strength * (this.open ? rule.stagger : 1);
      // Even a six-pillar sheath should leave room to fight him as
      // the next scene forms. The last few HP can still be taken.
      if (picture) d = Math.min(d, (room * rule.share + this.maxHp * rule.edge) / k);
    }
    super.hurtBy(
      Math.min(d, Math.max(0, (this.hp - floor) / k), once ? Math.max(0, (this.hp - this.costs) / k) : Infinity),
    );
    if (this.hp < lo + 1) this.hp = lo - 0.01;
    if (picture && this.st === 'stun' && this.hp <= floor + 0.022 * this.maxHp)
      this.stunT = Math.min(this.stunT, 0.21);
    if (this.open && (this.hp <= floor + 0.01 || (once && this.hp <= this.costs + 1)))
      this.stunT = Math.min(this.stunT, 0.12);
  }

  get stopAt() {
    let f = N.turn[this.phase - 1] || 0;
    if (this.phase === 1 && !this.named) f = N.mask;
    else if (this.owedFold) f = N.afterName;
    else if (this.phase === 2 && this.broken.size < 3) f = N.pictures[this.broken.size];
    return f * this.maxHp;
  }

  // A real counter may still wound the seal when her weapon has already
  // reached its limit. The phase boundary and challenge cap still apply.
  pictureDamage(d) {
    const saved = this.whole;
    this.whole = true;
    this.hurtBy(d / (this.st === 'stun' ? 1.35 : 1), false);
    this.whole = saved;
  }

  nick(k, count = 1) {
    if (this.phase !== 2 || this.scene !== k || this.broken.has(k) || this.over || this.g.tries >= N.spare) return;
    const more = count - this.nicks[k];
    if (more <= 0) return;
    this.nicks[k] = count;
    this.pictureDamage(N.nick[k] * more);
  }

  // worn out he may be; his name and his pictures are something else. While he stands in one he does not reel: it has to be undone the way it once was
  stagger(t) {
    // 挑战: hacking at him does not make him reel either
    if (
      this.scene ||
      this.order ||
      this.revealing ||
      this.reeling ||
      this.bind ||
      this.speaking ||
      (t === undefined && (this.strict || this.fold || this.owes_))
    ) {
      this.poise = Math.min(this.poise, this.need * 0.9);
      return;
    }
    if (this.owedFold && this.hp <= this.stopAt + 1) {
      // No false "破" or U prompt over a protected threshold. A good
      // counter earns the very next chance to catch the raised page.
      this.foldAfter = this.turn_n;
      this.poise = 0;
      return;
    }
    this.costs = this.hp - N.hard.cut * this.maxHp;
    if (t !== undefined) this.g.fx.fracture(this.x, this.cy, -this.f);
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
    if (
      this.phase > 2 ||
      this.over ||
      this.revealing ||
      this.reeling ||
      this.bind ||
      this.fold ||
      this.due(turn_) <= this.phase
    )
      return 0;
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
    this.owedFold = false;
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
      page = this.page;
    g.haz = [];
    this.vx = 0;
    this.f = sign(g.player.x - this.x || 1);
    this.disarming = true;

    this.sweep = null;
    // Separate on his own feet before the break. Don't move her, lock
    // the controls or teleport through an ongoing sheath.
    // Settle after a cross or an ink page. A single short hold avoids
    // choosing the side she is about to land on, without waiting for
    // a player who keeps chaining attacks.
    yield 0.14;
    for (let i = 0; i < 14 && (g.player.dashing || g.seq); i++) yield 0.02;
    if (Math.abs(g.player.x - this.x) < 208) {
      const p = g.player,
        side = sign(this.x - p.x || -this.f);
      const room = side > 0 ? this.lock[1] - p.x : p.x - this.lock[0];
      const to = p.x + (room < 298 ? -side : side) * 263;
      yield* this.goes(to, 0.295);
    }
    this.rig.names = ARMED;
    this.rig.play('break', [
      [0.15, 'stand', { x: -6, r: 0.045 }, { x: -9, r: 0.055 }],
      [0.14, 'wind', { x: -11, r: -0.12 }, { x: 10, r: 0.018 }],
      [0.1, 'wind', { x: 10 }, { x: 8 }],
    ]);
    // She can cross during his retreat. A second weight shift, only
    // if she caught up, keeps the break clear of her finishing slash.
    const p = g.player;
    this.tick = (dt) => {
      const side = sign(this.x - p.x || -this.f);
      const reach = 216 - Math.abs(this.x - p.x);
      if (reach > 0 && !p.dashing) {
        this.x = clamp(this.x + side * Math.min(reach, dt * 770), this.lock[0] + 63, this.lock[1] - 63);
      }
      this.f = sign(p.x - this.x || this.f);
    };
    g.sfx('shing');
    yield 0.32;
    for (let i = 0; i < 8 && Math.abs(this.x - p.x) < 180; i++) yield 0.02;
    this.tick = null;
    // The crack begins on the steel, not at his feet. Respect the same
    // promise as the player's sheath: arrest, fracture, only then release.
    shatter(this);
    g.stop(0.14);
    g.shake(11, this.f * 6, -4);
    g.sfx('shard');
    this.broke_ = 1;
    this.rig.names = BARE;
    this.rig.play('spent', [
      [0.18, 'turn', { x: 11, r: 0.053 }, { x: -13, r: 0.09 }],
      [0.34, 'hurt', { x: -9, r: 0.07 }, { x: -11, r: -0.034 }],
      [0.63, 'empty', { x: -10, r: -0.02 }, {}],
    ]);
    this.fr = 'empty';
    if (page) {
      page.show(null);
      page.shake = 1;
    }
    yield 1.06;
    this.disarming = false;
    this.age3 = this.t;
    this.metT = -1e9;
    this.next(0.25);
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
    // Never pace idly along a locked health threshold. Put the answer in play.
    if (
      this.owes_ ||
      (this.owedFold && this.turn_n >= this.foldAfter) ||
      (this.phase === 2 && this.hp <= this.stopAt + this.maxHp * 0.025)
    )
      w = Math.min(w, 0.25);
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
    const reply = this.reply;
    const firstSeal = this.phase === 2 && !this.used.yin && !this.broken.size && g.tries < N.spare;
    const m =
      this.force ||
      (firstSeal ? 'yin' : null) ||
      reply ||
      (this.due_ || this.owes_ || this.owedFold ? null : left) ||
      this.choose();
    if (reply && m === reply) this.replied = this.broken.size;
    this.force = null;
    this.last2 = this.last;
    this.last = m;
    this.action = m;
    this.scene = SCENES.includes(m) ? m : null;
    this.firstSleeve = null;
    this.answerAt = null;
    this.used[m] = (this.used[m] || 0) + 1;
    this.turn_n++;
    // The blade bind and the last unopposed picture can hand control
    // to bared/reels before this coroutine returns. Don't erase that handoff.
    const action = this.co;
    yield* this[m](1);
    if (this.co !== action) return;
    this.action = null;
    if (this.scene) this.missed(m);
    if (this.co === action && this.st === 'fight') this.next(this.by(g.tries >= N.spare ? N.rest : N.press));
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
      if (i && !this.fold) this.f = sign(this.g.player.x - this.x || 1); // she may have gone through him meanwhile
      if (red && this.fold) this.fold.red = true;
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
    this.action = 'return';
    yield* this.close(230);
    yield* this.blow(N.turned.wind, 'strike', N.turned);
    yield 0.3;
  }

  // A lost painting changes the next exchange. Once the wind-up has
  // started, interruption is a valid counter: do not force a replay.
  get reply() {
    const count = this.broken.size;
    if (this.phase !== 2 || this.g.tries >= N.spare || this.replied >= count || count >= 3) return null;
    if (!this.strict) return count === 1 ? 'ming' : 'lang';
    // Refute a similar answer with a different distance. Never change
    // the chosen reply once the tell starts.
    const p = this.g.player;
    if (count === 1) return Math.abs(this.x - p.x) < 120 && p.ground ? 'tui' : 'ming';
    return p.y > 130 ? 'guo' : 'juan';
  }

  choose() {
    const L = this.by(N.moves);
    if (this.phase === 3) return this.last === 'lan' ? 'zhua' : 'lan';
    if (this.owes_ && (!this.strict || this.turn_n >= (this.bindAgain || 3))) return 'jia';
    if (this.owedFold && this.turn_n >= this.foldAfter) return 'juan';
    if (this.phase === 1 && this.owedFold && this.foldMisses > 0)
      return Math.abs(this.x - this.g.player.x) < 240 ? 'tui' : 'ming';
    if (this.phase === 1 && this.strict) {
      // Let her see the two chances at the name and the crossing between.
      // Later, punish habitual spacing without changing a single tell.
      if (this.turn_n < 3) return N.hard.order[this.turn_n];
      const d = Math.abs(this.g.player.x - this.x);
      if (this.proofs && !OWN.includes(this.last)) return d < 210 ? 'tui' : 'zheng';
      const moves = d > 330 ? ['lang', 'guo', 'zheng'] : ['tui', 'ming', 'guo'];
      return this.least(moves);
    }
    if (!this.begun) {
      this.begun = 1;
      // A returned crane already stopped the pursuit. Reward it with
      // the first picture immediately, before the extra crossing sword.
      if (!(this.phase === 2 && this.answers)) return this.g.tries < N.spare ? 'guo' : 'zheng';
    }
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
    if (this.phase !== 2 || this.broken.size >= 3) return false;
    if (!SCENES.includes(this.last)) return true;
    // If the margin is less than one small cut, let the next picture
    // come forward rather than inserting a whole invulnerable exchange.
    const margin = this.g.tries < N.spare ? this.maxHp * 0.01 : 1;
    if (this.hp > this.stopAt + margin) return false;
    // Give a second look at a missed picture straight away. If it is
    // the only one left, break up consecutive pairs with a real reply.
    // The eighth miss and the assistance after three defeats still stand.
    const misses = this.fails[this.last];
    return !(
      this.broken.size === 2 &&
      this.g.tries < N.spare &&
      !this.broken.has(this.last) &&
      misses > 0 &&
      misses % 2 === 0
    );
  }

  // she has never turned a blade of his, and has cut him so far all the same
  get owes_() {
    const close = this.strict && this.proofs && this.turn_n >= 3 ? 0.026 : 0;
    return this.phase === 1 && !this.named && this.hp <= (N.mask + close) * this.maxHp + 0.01;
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
    // The saved identity changes now, but the next act must wait for
    // both the name reveal and the counterattack, even at the HP floor.
    this.owedFold = this.g.tries < 3;
    g.save.tell('paper.named', ALL);
    this.halt();
    this.onBreak();
    this.st = 'fight';
    this.stunT = 0;
    this.revealing = true;
    this.run(this.bared());
  }

  *bared() {
    const g = this.g,
      p = g.player;
    g.sfx('break');
    g.stop(0.14);
    g.shake(9);
    this.say = Hui.names[1];
    signature(this, false);
    g.fx.petals(this.scriptName.x, 242, 11, [[0.083, 0.07, 0.065, 1]], 265, 0);
    this.fr = 'hurt';
    const step = sign(this.x - p.x || -this.f);
    const room = step > 0 ? this.lock[1] - this.x : this.x - this.lock[0];
    this.vx = room > 145 ? step * 190 : 0;
    yield 0.45;
    this.vx = 0;
    this.toSay = 'name';
    yield* this.speak();
    this.toSay = 'first';
    this.revealing = false;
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
    if (!this.named) signature(this, true);
    g.fx.petals(this.x, this.y + 208, 7, [[0.03, 0.03, 0.04, 1]], 280, 0);
    if (this.named) this.refuse('裂', this.h + 90, 0.4);
    return false;
  }

  // they have come to cross blades: she need not have wanted it. It costs nothing, and it cannot be lost
  *jia() {
    const g = this.g,
      p = g.player;
    yield* this.close(118);
    const ready = () => p.ground && !g.seq && !p.dashing && p.st !== 'hurt';
    // Leave a natural opening for a jump or a real answer. Air slashes
    // and repeated sheaths can otherwise keep restarting the hang time.
    for (let i = 0; i < 60 && !ready() && !p.dead && !this.named; i++) yield 0.03;
    if (p.dead || this.named) return;
    this.approaching = true;
    p.ctl = false;
    p.buf = {};
    p.freshAttack = p.holdT = 0;
    // Finish a dash or cut already in flight and let gravity bring her
    // down. No teleport, no forced hit and no new jump in the middle.
    for (let i = 0; i < 60 && !ready() && !p.dead && !this.named; i++) {
      if (!g.seq && !p.dashing) p.hang = 0;
      yield 0.03;
    }
    if (p.dead || this.named || !ready()) {
      this.approaching = false;
      p.ctl = !p.dead;
      return;
    }
    this.f = sign(p.x - this.x || 1);
    p.vx = 0;
    p.f = -this.f;
    p.inv = 9;
    p.atk = null;
    p.to('idle');
    const dist = Math.abs(p.x - this.x);
    if (dist < 100 || dist > 145) {
      let side = -this.f;
      if (p.x + side * 122 < this.lock[0] + 60 || p.x + side * 122 > this.lock[1] - 60) side = -side;
      yield* this.goes(p.x + side * 122, clamp(Math.abs(p.x + side * 122 - this.x) / 1420, 0.12, 0.37));
      this.f = sign(p.x - this.x);
      p.f = -this.f;
    }
    this.approaching = false;
    p.rig.play('bind', [
      [0.085, 'guard', { x: 10, r: -0.073 }, { x: 5, y: -4, r: -0.03 }],
      [60, 'guard', { x: 5, y: -4, r: -0.03 }, { x: 6, y: 1, r: -0.056 }],
    ]);
    p.rig.perform(p, 0);
    this.rig.against = p.rig;
    this.rig.play('bind', [[60, 'strike', {}, {}]]);
    this.rig.update(0, this.x, this.y, this.f);
    g.sfx('clang');
    g.shake(6);
    const B = (this.bind = { t0: g.t, go: 0 });
    g.fx.spark(...this.rig.cross, PI / 2, 16, STEEL, 700, 1.4);
    g.cam.look = [(p.x + this.x) / 2, 0.9];
    while (!B.go && g.t - B.t0 < N.bind && g.t >= B.t0) {
      g.slow = 0.08;
      g.hintNow = g.t - B.t0 > 0.35 ? { k: [['guard']] } : null;
      g.cam.tz = 1.14;
      yield 0.008;
    }
    this.bind = this.rig.against = null;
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
    if (this.strict && !B.go) {
      // A missed clash releases both hands safely. Return to the duel
      // with another legible pair before offering the bind again.
      this.bindAgain = this.turn_n + 3;
      this.vx = -this.f * 250;
      yield 0.38;
      return;
    }
    this.unname();
  }

  key(k) {
    if (this.approaching) return true;
    if (this.bind) {
      const parry = this.g.input.device === 'pad' && this.g.input.ps5 ? 'guard' : 'atk';
      if (k === parry && this.g.t - this.bind.t0 > 0.25) this.bind.go = 1;
      return true;
    }
    if ((this.over || this.phase > 2) && k === 'ult') return true;
    return false;
  }

  onParry(p, fine) {
    if (this.over) return;
    if (this.phase > 2) return this.worn('meet');
    const k = this.scene;
    if (k === 'tai' && this.sleeve) {
      const X = this.x + this.sleeve.f * this.sleeve.reach;
      this.answerAt = [clamp(p.x + p.f * 24, Math.min(this.x, X), Math.max(this.x, X)), this.sleeve.y];
      // The stage has an encore in challenge. Meeting the first sleeve
      // stops the cloth right at the blade, but does not skip the second.
      if (this.strict && this.fails.tai < 2 && this.sleeve.i === 0) {
        this.sleeve.reach = Math.abs(this.answerAt[0] - this.x);
        this.firstSleeve = { x: this.answerAt[0], y: this.answerAt[1], t: 0 };
        this.nick('tai');
        if (!this.quiet) this.g.hintNow = AGAIN;
        this.answerAt = null;
        return;
      }
    }
    const crossedBack = this.returning && this.outflanked;
    super.onParry(p, fine);
    if (this.over) return;
    if (this.phase === 1) {
      if (this.named && this.last === 'guo' && crossedBack) {
        this.stagger(1.52);
        return;
      }
      if (!this.proven()) return;
      if (this.strict && this.named) this.stagger(N.hard.open);
      else this.unname();
    } else if (k === 'tai') this.lost(k);
  }

  onPass(p, a) {
    if (this.phase > 2) return this.worn('pass');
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
    if (this.disarming || this.t - this.metT < N.each) return false;
    this.worn('hit');
    return true;
  }

  // Once he kneels, a last strike can only disturb the ink.
  ink(dir = 1) {
    const g = this.g;
    g.sfx('wipe');
    g.fx.ink(this.x + this.f * 40, this.y + 118, 5, 220);
    g.fx.petals(this.x + this.f * 40, this.y + 118, 6, [[0.05, 0.05, 0.07, 1]], 260 * Math.abs(dir), 0);
  }

  get blocksUltimate() {
    return (
      !!this.order ||
      this.phase > 2 ||
      (this.strict && !this.open) ||
      this.hp <= this.stopAt + 1 ||
      (this.hard && this.open && this.hp <= this.costs + 1)
    );
  }

  onButterfly(power) {
    if (this.phase > 2 || this.blocksUltimate) return false;
    // A finisher can cash an opening. It cannot perform a tableau for her.
    return super.onButterfly(power);
  }

  // his pictures are undone by going through (K). What the last cut of a chain leaves in the air is no way through anything
  crossed(s) {
    if (s.free && !s.gap) return;
    if (
      this.fold &&
      ((this.fold.shown && s.gap === this.fold.gap) || (this.fold.hits && this.fold.hits === s.hits && s.gold))
    )
      this.tieFold(this.fold, s);
    const before = this.roads;
    super.crossed(s);
    if (this.roads.length < before.length) {
      const cut = before.filter((q) => !this.roads.includes(q));
      this.answerAt = crossing(s, cut[0]);
      this.nick('deng', Math.min(2, this.torn));
      this.cutLamps = { t: 0, ends: cut.flatMap((q) => [q.a, q.b]) };
    }
    if (this.scene === 'deng' && this.torn >= 2 && this.g.hintNow === TELL.deng) this.g.hintNow = null;
    const S = this.strings;
    if (!S || this.over || S.armed === false) return;
    const a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
    for (const q of S.L) {
      if (q.cut || !over(s.a, s.b, q.a, q.b)) continue;
      if (turn(a, Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0])) < N.slant) continue;
      q.cut = 1;
      this.nick('yun');
      s.str = S;
      q.cutAt = S.t;
      q.pin = this.answerAt = crossing(s, q);
      s.hits.add(this);
      this.g.sfx('snag');
      this.g.fx.spark(...q.pin, PI / 2, 10, [0.88, 0.94, 1, 1], 700, 1);
    }
  }

  onCut(n, lines, ins, gold, L = []) {
    if (this.phase > 2) {
      this.worn('cut');
      return false;
    }
    if (this.fold?.held && L.some((s) => s.fold === this.fold)) {
      const b = this.fold;
      this.foldWins++;
      this.owedFold = false;
      this.cutFold = { x: this.x, y: this.y + 90, dir: b.dir, t: 0 };
      this.stagger(N.juan.open);
      this.whole = true;
      this.hurtBy((this.maxHp * 0.042) / 1.35);
      this.whole = false;
      this.g.sfx('snip');
    }
    const str = this.strings && L.some((s) => s.str === this.strings),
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
    if (g.hintNow === TELL[k] || g.hintNow === AGAIN || g.hintNow === WATCH) g.hintNow = null;
    if (this.broken.has(k) || this.over) return;
    if (++this.fails[k] >= this.given(N.mercy)) this.lost(k);
  }

  lost(k) {
    if (this.phase !== 2 || this.over || this.broken.has(k)) return;
    const g = this.g,
      page = this.page;
    if (this.answerAt) this.partingEcho = { x: this.answerAt[0], y: this.answerAt[1], t: 0, key: k };
    this.broken.add(k);
    this.left = 3 - this.broken.size;
    this.shown = 1;
    this.scene = null;
    if (g.hintNow === TELL[k]) g.hintNow = null;
    if (page) page.wipe(k, ...(this.answerAt || []));
    this.pictureDamage(N.broke - N.nick[k] * this.nicks[k]);
    this.halt();
    this.onBreak();
    this.st = 'fight';
    g.sfx('break');
    g.stop(0.1);
    g.shake(10);
    // A torn picture opens outwards. Keep the actor's hands visible.
    const start = g.fx.p.length;
    g.fx.ink(this.x, this.cy, 19, 430);
    for (let i = start; i < g.fx.p.length; i++) {
      const f = g.fx.p[i];
      f.x += f.vx * 0.092;
      f.y += f.vy * 0.12;
      f.size *= 0.37;
      f.g = 335;
      f.c = [0.055, 0.06, 0.085, 0.72];
    }
    this.toSay = SCENES[this.broken.size - 1]; // the first part comes first, whichever picture it was
    this.reeling = true;
    this.run(this.reels());
  }

  *reels() {
    this.vx = -this.f * 120;
    this.fr = 'hurt';
    yield 0.7;
    this.vx = 0;
    yield* this.speak();
    this.reeling = false;
    if (this.broken.size > 2) {
      this.stagger(this.hard ? N.hard.open : N.guard.open);
      return;
    }
    // Each picture offers its own short reply, before the next exchange.
    if (this.fails[this.last] < this.given(N.mercy) && this.hp > this.stopAt + 1) this.stagger(1.22);
    else this.next(0.4);
  }

  *shows(k) {
    const page = this.page;
    const { tai, deng, yun } = this.fails;
    if ((this.fails[k] || tai + deng + yun >= this.given(N.tell)) && !this.quiet)
      this.g.hintNow = k === 'yun' && this.g.tries < N.spare ? WATCH : TELL[k];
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

  *yin() {
    yield* issue(this);
  }

  gotBack(q) {
    returned(this, q);
  }

  *tai() {
    yield* this.shows('tai');
    if (this.strict && this.fails.tai < 2 && !this.quiet) this.g.hintNow = AGAIN;
    const k = this.slow_('tai'),
      W = N.tai.wind;
    yield* sleeves(this, { ...N.tai, wind: { first: W.first * k, then: W.then * k } });
  }

  // 万盏莲灯: three red roads from lamp to lamp, and then his blade goes home on them
  *deng() {
    const g = this.g,
      p = g.player,
      B = N.deng;
    this.torn = 0;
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
        armed: g.tries >= N.spare,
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
      S.voiceAt = S.t;
      S.voice = (i ? B.again : B.wind) * k;
      yield* this.lead(S.voice, true);
      S.lit = 0;
      S.hum = 1;
      if (!S.armed) {
        S.armed = true;
        if (!this.quiet && (!g.hintNow || g.hintNow === TELL.yun || g.hintNow === WATCH)) g.hintNow = TELL.yun;
      }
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

  // 卷地. He braces the tear with his rear hand. The red stroke is low
  // enough to clear with a jump. Passing through its leading edge earns a
  // live thread immediately; otherwise cross the gold under his hand.
  get gap() {
    const fold = this.fold;
    return fold?.shown && !fold.held ? fold.gap : null;
  }

  holdFold(fold) {
    if (fold.held) return;
    fold.held = true;
    fold.left = Math.max(fold.left, N.juan.caught);
    this.g.sfx('snag');
    this.g.sfx('qing', 3);
    this.tellFold(FOLD_CUT);
  }

  tellFold(hint) {
    const g = this.g;
    if (g.hintNow === FOLD_CUT || g.hintNow === FOLD_SEAM || g.hintNow === FOLD_DRAW) g.hintNow = null;
    if (hint && !this.quiet && !g.hintNow) g.hintNow = hint;
  }

  onThread(p, q) {
    if (!this.fold?.shown || this.fold.gap !== q) return false;
    this.holdFold(this.fold);
    return true;
  }

  onFoiled() {
    const f = this.fold,
      p = this.g.player;
    if (!f || (!f.red && !f.rolling)) return;
    // The perfect pass may have ended in the update immediately before
    // the wave met her, when crossed() has already run for that K.
    f.hits = p.passed;
    const s = p.recentLine;
    if (!p.dashing && s?.gold && s.hits === p.passed) this.tieFold(f, s);
  }

  tieFold(fold, s) {
    s.fold = fold;
    s.hits.add(this);
    this.holdFold(fold);
  }

  closeFold() {
    if (!this.fold) return;
    this.fold = null;
    this.tellFold(null);
  }

  *juan() {
    const g = this.g,
      p = g.player,
      B = N.juan;
    this.folds++;
    yield* this.close(260);
    const [l, r] = this.lock;
    if (this.x < l + 170 || this.x > r - 170 || Math.abs(this.x - p.x) < 112) {
      const room = p.x < this.mid ? 1 : -1;
      yield* this.goes(clamp(p.x + room * 250, l + 184, r - 184), 0.28);
    }
    const dir = (this.f = sign(p.x - this.x || 1));
    this.vx = 0;
    const x = this.x;
    const fold = (this.fold = {
      x,
      dir,
      t: 0,
      lead: B.wind,
      advance: 0,
      length: Math.min(B.reach, dir > 0 ? r - x : x - l),
      gap: gapOf(this, x, 90, 0, 146),
      left: B.show + (g.tries ? 0.2 : 0) + Math.min(this.foldMisses, 3) * 0.25,
    });
    fold.life = fold.left;
    this.rig.play('brace', [
      [0.2, 'stand', {}, { x: -5, sy: 0.97 }],
      [0.34, 'draw', { x: -7, sy: 0.96 }, { x: -18, r: 0.035 }],
      [2, 'draw', { x: -18, r: 0.035 }, { x: -32, r: 0.073 }],
    ]);
    g.sfx('brush', 3);
    this.tellFold(FOLD_DRAW);
    this.tick = (dt) => {
      fold.t += dt;
      if (this.page) this.page.shake = 0.2 + 0.32 * clamp(fold.t / B.wind);
    };
    yield* this.lead(B.wind, true);
    fold.red = false;
    fold.rolling = true;
    this.rig.play('turn-river', [
      [0.095, 'strike', { x: 9, sy: 1.015 }, { x: 24 }],
      [0.19, 'slam', { x: 24 }, { x: 14, sy: 0.97 }],
      [1, 'slam', { x: 14, sy: 0.97 }, { x: 8, sy: 0.93 }],
    ]);
    g.sfx('slam');
    g.shake(8, dir * 4, -4);
    g.fx.impact(x + dir * 120, 0, 260, dir);
    this.tick = (dt) => {
      const old = fold.advance;
      fold.advance = Math.min(1, old + dt / B.wave);
      const near = (p.x - x) * dir;
      if (!fold.met && near >= old * fold.length - 46 && near <= fold.advance * fold.length + 46 && p.y < B.h) {
        const h = p.hurt(B.d, dir, this, true);
        if (h) fold.met = h;
      }
    };
    // A perfectly deflected wave never turns and strikes her again.
    yield B.wave;
    fold.rolling = false;
    this.tick = null;
    if (fold.met !== 'hit') {
      fold.shown = true;
      if (!fold.held) {
        this.tellFold(FOLD_SEAM);
        g.sfx('shing');
      }
      this.tick = (dt) => {
        if (!g.seq && p.path?.q !== fold.gap) fold.left -= dt;
      };
      while (fold.left > 0 && !p.dead) yield 0.008;
    }
    if (this.strict && this.phase === 1 && this.owedFold) {
      // Step away and try again after one reply. A successful jump
      // spares her HP. Only a live crossing closed by L takes the sheet.
      this.foldMisses++;
      this.foldAfter = this.turn_n + 1;
    } else this.owedFold = false;
    this.closeFold();
    this.tick = null;
    if (!p.dead && this.goesOn) yield* this.turned();
    else yield 0.42;
  }

  // ---- his own, a sword as straight as he is
  *blow(wind, fr, B, o = {}) {
    const g = this.g,
      p = g.player;
    this.f = sign(p.x - this.x || 1);
    this.vx = 0;
    const bare = o.bare,
      cock = bare ? (fr === 'catch' ? 'empty' : 'turn') : fr === 'thrust' ? 'wind' : 'draw';
    this.rig.play('w', [
      [0.16, bare ? 'empty' : fr === 'thrust' ? 'stand' : 'wind', {}, { x: -6, r: 0.025 }],
      [Math.max(0.5, wind - 0.14), cock, { x: -8, r: 0.032 }, { x: -16, r: o.heavy ? 0.114 : 0.066 }],
    ]);
    yield* this.white(wind);
    this.rig.play('h', [
      [0.084, fr, { x: 0, r: fr === 'strike' ? -0.078 : 0.019 }, { x: bare ? 12 : 17 }],
      [0.29, fr, { x: bare ? 12 : 17 }, { x: 6 }],
      [0.26, bare ? 'turn' : 'wind', { x: 4 }, {}],
    ]);
    g.sfx(bare ? 'wipe' : 'swing', o.heavy ? 3 : 1);
    this.vx = this.f * B.v;
    if (!bare) this.sweep = { kind: fr, x: this.x, y: this.y, f: this.f, t: 0, r: B.reach, seed: this.turn_n % 13 };
    else {
      // Sample the outstretched hand, not the preceding wind-up.
      this.rig.update(0, this.x, this.y, this.f);
      palm(this);
    }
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
      if (r && this.sweep && !bare && r !== 'pass') {
        const s = this.sweep;
        s.reach = clamp((p.x - s.x) * this.f + 6, 0, B.reach + Math.abs(this.x - s.x) + 14);
      }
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
    [-1, 0, 1, 2].forEach((i, n) => g.haz.push(new Law(this, x + s * i * N.ming.gap, LAWS[n], n)));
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
    this.turnInk = { x: x0, dir: f, t: 0 };
    this.sweep = { kind: 'cross', x: x0, y: this.y, r: Math.abs(x1 - x0), t: 0, f, seed: 3 };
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
    this.outflanked = p.x * f < x0 * f && (p.seams.some((s) => s.hits?.has(this)) || p.dashing);
    this.f = sign(p.x - this.x || 1);
    if (this.goesOn || (this.turn_n === 1 && this.g.tries < N.spare)) {
      this.returning = true;
      yield* this.turned();
      this.returning = false;
    } else yield 0.45;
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
    // Late in the exchange every lunge costs him another half step.
    const tired = Math.min(1, this.met_ / 4);
    yield* this.blow(N.lan.wind + 0.22 * tired, 'block', { ...N.lan, v: 160 - 56 * tired }, { bare: 1 });
    yield 0.4;
  }

  *zhua() {
    const p = this.g.player;
    // He puts himself between her and the open cut. Show his face,
    // plant his feet, and only then give the white cue.
    const to = clamp(p.x + sign(this.mid - p.x || 1) * 128, this.lock[0] + 64, this.lock[1] - 64);
    if (Math.abs(this.x - to) > 160) yield* this.goes(to, 0.39);
    yield* this.close(130);
    const tired = Math.min(1, this.met_ / 4);
    yield* this.blow(N.zhua.wind + 0.26 * tired, 'catch', { ...N.zhua, v: 260 - 87 * tired }, { bare: 1 });
    yield 0.4;
  }

  get holdsPalm() {
    return this.phase === 3 && !!this.handPrint;
  }

  paintImpact() {
    if (!this.holdsPalm) return false;
    handImpact(this);
    return true;
  }

  // it cannot kill any more
  strike(box, d, red) {
    if (this.phase > 2) d = Math.min(d, Math.max(0, this.g.player.hp - 2));
    return super.strike(box, d, red);
  }

  worn(kind) {
    if (this.over || this.disarming || this.t - this.metT < N.each) return;
    this.metT = this.t;
    palm(this, kind === 'meet');
    this.ember = { x: this.handPrint.x, y: this.handPrint.y, lamp: this.met_, t: 0 };
    this.halt();
    this.rig.stop();
    this.vx = sign(this.x - this.g.player.x || -this.f) * (kind === 'pass' ? 88 : kind === 'meet' ? 196 : 385);
    this.run(this.falter(kind));
    this.met_++;
  }

  *falter(kind) {
    const held = kind === 'meet',
      last = this.met_ >= N.worn;
    if (held) this.g.stop(0.095);
    this.rig.play('waver', [
      [held ? 0.28 : 0.16, held ? 'catch' : 'turn', { x: 3, r: 0.018 }, { x: -8, r: 0.07 }],
      [last ? 0.45 : 0.22, 'hurt', { r: 0.062 }, { r: -0.043, x: -4 }],
      [0.55, 'empty', { r: -0.064, x: -4 }, {}],
    ]);
    this.tick = (dt) => (this.vx = damp(this.vx, 0, held ? 6 : 3.5, dt));
    yield held ? 0.47 : 0.32;
    this.vx = 0;
    this.tick = null;
    if (last) {
      yield 0.26;
      this.finish();
      return;
    }
    this.next(0.12 + 0.032 * this.met_);
  }

  onBreak() {
    super.onBreak();
    this.revealing = this.reeling = false;
    this.action = null;
    this.returning = this.outflanked = false;
    this.sweep = null;
    releaseOrder(this);
    this.closeFold();
    if (this.strings) this.strings = null;
    this.aims = this.sleeve = null;
    if (this.g.hintNow === AGAIN || this.g.hintNow === WATCH) this.g.hintNow = null;
    this.bind = null;
    this.approaching = false;
    this.rig.against = null;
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
    this.rig.names = (this.phase === 3 && !this.disarming) || this.broke_ || this.sleeve ? BARE : ARMED;
    stepSteel(this, dt);
    stepDream(this, dt);
    super.update(dt);
    if ((this.blowT -= dt) < 0) this.blows = 0;
    if (this.g.seq) this.inked = true;
    if (this.cutFold && (this.cutFold.t += dt) > 0.54) this.cutFold = null;
    if (this.phase === 3 && !this.over && !this.disarming && this.t - this.age3 > N.last) this.finish();
    // the hand that never lets go
    if (this.free) return;
    const h = this.hand,
      j = this.rig.j;
    const grip = this.kneels || this.fr === 'kneel' ? j.tip : j.grip || j.hF;
    h.x = grip[0];
    h.y = grip[1];
    if (this.page) this.page.hold(h.x, h.y);
  }

  ring(b) {
    // A combat mark drawn a second time on his robe would sit on top
    // of both swords and the lifted gold seam. Keep its collision intact.
    if (this.dimMarks) return;
    // A stamp held over the pale robe used to become a hard black bar.
    // Keep the exact cut orientation and the horizontal player marks,
    // but let them take pigment from his sleeve.
    for (const c of this.cracks) {
      const k = clamp(c.t * 12) * clamp((5 - c.t) * 2);
      mark(b, 'ore', this.x + c.x, this.cy + c.y, 84 * k, 13, c.a, k * 0.82, 0.18, [0.82, 0.61, 0.35]);
    }
    for (const m of this.marks) {
      const k = clamp(m.t * 14);
      mark(b, 'foam', this.x + m.x, this.cy + m.y, 167 * k, 19, m.a, k * 0.91, 0.24, [0.45, 0.88, 0.97]);
    }
  }

  pips(b) {
    // The three remaining pictures now sit beside his name. No markers
    // across a raised sword or one of the hanging lamps.
  }

  draw(b) {
    const o = this.own;
    if (this.gone_) return;
    o.reset();
    if (!this.over) {
      looseSteel(b, this);
      drawOrder(b, this);
      fallingStrings(b, this);
    }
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

  backdrop(r) {
    city(r, this);
    paintName(r, this);
  }

  overlay(b) {
    if (this.over || this.g.talk.on) return;
    contact(b, this);
    if (this.phase > 2) return;
    super.overlay(b);
    river(b, this);
    oldRoads(b, this);
  }
}
