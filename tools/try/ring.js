// 试招场, the half of it without a picture: who there is to fight, and how to stand in front of them without walking there.
// Everybody comes in through enter(): the page (page.js), the hands that play by themselves (../duel.js, ../bouts.mjs), the measuring (../moves.mjs)
// and the picture taking (../bout.js, ../pose.js). None of it is ever part of the game: tests/try.test.mjs looks into the bundle.
//
// cast()   everybody, chapter by chapter, read out of the dreams and of the enemies' own files:
//          static is = { name, rank, moves: { method: [its name, its sign, from which age on] }, ages: [names], turn: [shares of life at which he changes] }
//          Nothing said: he is listed all the same, by the name he has in the code.
import { BEFORE, ORDER } from '../../src/dreams/index.js';
import { FOES } from '../../src/foes/index.js';
import { MIDS } from '../../src/bosses/mids.js';
import { flasks } from '../../src/ease.js';
import { Bottle } from '../../src/yao.js';
import { Lamp } from '../../src/foes/lamp.js';
import { T } from '../../src/player.js';

const CHAPTER = {
    learn: '序幕 · 濠梁苇岸',
    four: '第一章 · 四时坊',
    ding: '第二章 · 无厚谷',
    ze: '第三章 · 涸辙泽',
    jing: '第四章 · 罔两城',
    kun: '第五章 · 扶摇海',
    qiao: '第六章 · 七窍京',
    paper: '第七章 · 齐物纸',
  },
  dreams = [BEFORE, ...ORDER],
  own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// what a class says about itself; moves it only has from the one it is made of count as well
function about(K) {
  const is = K && own(K, 'is') ? K.is : {},
    up = Object.getPrototypeOf(K);
  return { ages: [], turn: [], ...is, moves: is.moves || (up && up.is && up.is.moves) || {} };
}

const kinds = (q) => [...(q.foes || []), ...(q.waves || []).flat()].map((o) => o.k);
let all = null;
export function cast() {
  if (all) return all;
  all = [];
  const add = (key, K, sort, D) => {
    if (!K || all.some((c) => c.key === key)) return;
    const is = about(K);
    all.push({
      key,
      K,
      sort, // foe, mid (on the way), boss (at the end of a dream)
      dream: D,
      chapter: D ? CHAPTER[D.id] || `旧梦 · ${D.name}` : '还没摆进关卡',
      name: is.name || key,
      rank: { foe: is.rank || '小兵', mid: '小首领', boss: '守柱' }[sort],
      ages: is.ages,
      turn: is.turn,
      moves: Object.entries(is.moves).map(([id, [name, sign, age = 1]]) => ({ id, name, sign, age })),
    });
  };
  for (const D of dreams) {
    const lv = D.level(),
      mine = D.foes || {};
    for (const k of [...lv.groups.flatMap(kinds), ...Object.keys(mine)]) add(k, mine[k] || FOES[k], 'foe', D);
    for (const q of lv.mids || []) add(q.k, MIDS[q.k], 'mid', D);
    add(D.id, D.boss, 'boss', D);
  }
  for (const k in FOES) add(k, FOES[k], 'foe', null);
  for (const k in MIDS) add(k, MIDS[k], 'mid', null);
  return all;
}
export const who = (key) => cast().find((c) => c.key === key);

// ---- what is asked for, and how it is written in an address: ?who=chan:2,wu&dist=300&move=chan.sleeves&god
export const BLANK = {
  who: [['chan', 1]], // [who, how many]. At most one who fills the road by himself, and as many others as one likes
  on: '', // on the ground of which dream; nothing: where the first of them lives
  dist: 300, // from her to the nearest of them
  phase: 1, // which of his ages he begins with
  move: {}, // { chan: 'sleeves' }: he does this and nothing else
  god: false, // she is hurt but does not die
  keep: false, // whoever falls is there again; a boss stays in his age
  calm: false, // nobody strikes
  show: false, // draw what reaches where, and count down to it
  speed: 1,
  tries: 0, // how often she has lost to him: he gets easier
  mute: false,
  challenge: false,
};
const FLAGS = ['god', 'keep', 'calm', 'show', 'mute', 'challenge'],
  NUMBERS = { dist: [80, 700], phase: [1, 9], speed: [0.05, 1], tries: [0, 9] };

export function parse(query) {
  const u = new URLSearchParams(query),
    s = { ...BLANK, move: {} };
  if (u.get('who')) {
    const L = u
      .get('who')
      .split(',')
      .map((q) => q.split(':'))
      .filter(([k]) => who(k))
      .map(([k, n]) => [k, Math.max(1, Math.min(6, +n || 1))]);
    if (L.length) s.who = L;
  }
  if (dreams.some((D) => D.id === u.get('on'))) s.on = u.get('on');
  for (const q of (u.get('move') || '').split(',')) {
    const [k, m] = q.split('.'),
      c = who(k);
    if (c && c.moves.some((v) => v.id === m)) s.move[k] = m;
  }
  for (const k in NUMBERS) if (u.get(k)) s[k] = Math.max(NUMBERS[k][0], Math.min(NUMBERS[k][1], +u.get(k) || BLANK[k]));
  for (const k of FLAGS) if (u.has(k)) s[k] = !['0', 'false', 'no'].includes(u.get(k));
  return tidy(s);
}

export function format(s) {
  const L = [`who=${s.who.map(([k, n]) => (n > 1 ? `${k}:${n}` : k)).join(',')}`],
    m = Object.entries(s.move).map(([k, v]) => `${k}.${v}`);
  if (s.on) L.push('on=' + s.on);
  if (m.length) L.push('move=' + m.join(','));
  for (const k in NUMBERS) if (s[k] !== BLANK[k]) L.push(`${k}=${s[k]}`);
  for (const k of FLAGS) if (s[k]) L.push(k + '=1');
  return '?' + L.join('&');
}

// what cannot be is put right: one boss at most, a move nobody here has, an age he does not have, or one in which he does not know that move yet
export function tidy(s) {
  const big = s.who.filter(([k]) => who(k).sort !== 'foe').slice(-1)[0];
  s.who = s.who.filter((q) => who(q[0]).sort === 'foe' || q === big);
  if (big) big[1] = 1;
  for (const k in s.move) if (!s.who.some((q) => q[0] === k)) delete s.move[k];
  const c = big && who(big[0]),
    m = c && c.moves.find((v) => v.id === s.move[c.key]);
  s.phase = Math.round(Math.max(m ? m.age : 1, Math.min(s.phase, c ? c.ages.length || 1 : 1)));
  return s;
}

// ---- in front of them
// where one of these is met: the arena of his first fight that has walls. Else the ground of whoever keeps this dream
function spot(D, key) {
  const lv = D.level(),
    has = (q) => kinds(q).includes(key),
    q = lv.groups.find((v) => v.lock && has(v)) || lv.groups.find((v) => v.lock),
    lock = (q || lv.boss || lv.mids.at(-1)).lock,
    y0 = (q && [...(q.foes || []), ...(q.waves || []).flat()][0].y) || 0;
  let x = (lock[0] + lock[1]) / 2,
    y = null;
  for (let i = 0; i < 30 && (y = lv.floorAt(x, y0 + 60)) === null; i++) x += (i & 1 ? -1 : 1) * i * 30;
  return { x, y: y || 0, lock };
}

// everything on this road that is not the fight asked for
function clear(g) {
  g.talk.clear();
  g.ui.lesson(null);
  g.ui.press(null);
  if (g.beats) g.rules = g.rules.filter((R) => R !== g.beats);
  g.beats = null;
  g.level.hints = [];
  g.exit = null;
  g.foes = g.foes.filter((e) => e.constructor === Lamp); // no old letters and no bottles either
  for (const q of g.groups) q.st = 'done';
}

// time goes by without a sound and without a word on the screen
function hurry(g, seconds, until) {
  const { ui } = g,
    was = [g.hush, g.god];
  g.hush = g.god = true;
  ui.chapter = ui.pop = () => {};
  let i = 0;
  for (; i < seconds * 60 && !until(i); i++) g.update(1 / 60);
  delete ui.chapter;
  delete ui.pop;
  [g.hush, g.god] = was;
  return i < seconds * 60;
}

export function enter(g, spec) {
  const s = tidy({ ...BLANK, ...spec, who: (spec.who || BLANK.who).map((q) => q.slice()), move: { ...spec.move } }),
    p = g.player,
    L = s.who.map(([k, n]) => [who(k), n]),
    big = (L.find(([c]) => c.sort !== 'foe') || [])[0],
    D = big
      ? big.dream || ORDER[0]
      : dreams.find((d) => d.id === s.on) || L[0][0].dream || dreams.find((d) => d !== BEFORE);
  g.menu.close();
  g.ui.title.innerHTML = '';
  g.ui.title.style.opacity = 0;
  g.mode = 'play';
  g.freeze = g.slow = 0;
  g.tried = null;
  g.tries = s.tries;
  g.challenge = s.challenge;
  const at = big ? null : s.at ? { x: s.at, y: 0, lock: s.lock || [s.at - 700, s.at + 700] } : spot(D, L[0][0].key);
  if (s.at) at.y = D.level().floorAt(s.at, 900) || 0;
  p.flaskMax = flasks(big ? s.tries : 0);
  g.combat.restore({ ...g.combat.record, heavy: true, butterfly: g.combat.record.butterfly || (D.chapter || 0) > 4 }); // whatever may be needed against him; nothing is written down here
  g.load(D.id, at && { x: at.x, y: at.y });
  g.stat.deaths = 0;
  p.ctl = true;
  g.ui.show(true);
  clear(g);
  // whoever is asked for may live in another dream
  g.stage.make = (o) => {
    const c = who(o.k);
    return new ((g.dream.foes || {})[o.k] || FOES[o.k] || c.K)(g, { ...o, kind: o.k, y: o.y || 0 });
  };
  const bout = new Bout(g, s, D, L, big);
  if (big) bout.meet(big);
  else {
    g.lesson = null;
    g.arena = { lock: at.lock.slice(), t: 0 };
    g.snd.music(D.music || 'calm');
  }
  bout.crowd();
  g.freeze = g.slow = 0;
  g.fx.clear();
  g.acc = 0;
  Object.assign(g.cam, { bx: undefined, by: undefined, look: null, view: null });
  return bout;
}

export class Bout {
  constructor(g, s, D, L, big) {
    Object.assign(this, { g, s, D, L, big, boss: null, over: false, t: 0, back: [], fallen: 0 });
  }

  // the one who fills the road: met where he is met in the game, his entrance and the ages before the one asked for left out
  meet(c) {
    const { g, s } = this,
      p = g.player,
      lv = g.level;
    let M = c.sort === 'boss' ? lv.boss : (lv.mids || []).find((q) => q.k === c.key);
    if (!M) {
      // he has no place of his own yet
      const { lock } = lv.boss;
      M = { k: c.key, at: lock[0] + 200, lock, x: (lock[0] + lock[1]) / 2 + 260 };
      lv.mids = [...(lv.mids || []), M];
    }
    for (const q of lv.mids || []) q.done = q !== M;
    if (g.lesson) Object.assign(g.lesson, { i: 99, on_: false });
    g.tried = c.sort === 'mid' ? `${g.dream.id}:${c.key}` : g.dream.id;
    g.tries = s.tries;
    p.reset(M.at + 30, M.py || 0);
    g.check = { x: M.at, y: M.py || 0 };
    const seen = () => {
      const b = g.bossFoe;
      if (b && !b.quiet) {
        b.quiet = true;
        b.talk = function* () {};
        b.cry = () => {};
      }
      return b && b.st === 'fight' && p.ctl;
    };
    if (!hurry(g, 20, seen)) throw new Error(`${c.name} 没有开打`);
    const b = (this.boss = g.bossFoe);
    for (let q = 2; q <= s.phase; q++) this.age(b, c, q);
    b.halt();
    b.onBreak && b.onBreak();
    for (const e of g.foes) if (e instanceof Bottle) e.gone = true;
    Object.assign(g, { haz: [], shots: [], waves: [], later: [], hintNow: null });
    p.ctl = true;
    if (s.life) b.hp = b.maxHp * s.life;
    const [l, r] = M.lock;
    p.reset(Math.max(l + 80, Math.min(r - 80, b.y > 60 ? b.mid - s.dist * 0.5 : b.x - s.dist)), M.py || 0);
    b.next(0.5);
    if (s.keep) this.hold(b, c);
    if (s.calm) rest(b);
    else if (s.move[c.key]) drill(b, s.move[c.key]);
  }

  // he is brought down to where he changes, and changes the way he always does
  age(b, c, q) {
    let n = 0;
    const next = b.next;
    b.next = function (w) {
      n++;
      return next.call(this, w);
    };
    b.since = -1e9;
    b.hp = b.maxHp * c.turn[q - 2] - 0.5;
    hurry(this.g, 9, (i) => (b.phase >= q ? n > 0 : i > 60 && b.phase === 1));
    delete b.next;
  }

  // he cannot fall: his life runs down as far as his next age and is full again
  hold(b, c) {
    const top = b.hp,
      low = b.maxHp * (c.turn[this.s.phase - 1] || 0),
      hurtBy = b.hurtBy;
    // Only phase-switch methods can be suppressed. Dun.rise is a height
    // used to project his seven nails, including the one that K must cross.
    if (typeof b.rise === 'function') b.rise = () => 0;
    b.hurtBy = function (...args) {
      hurtBy.apply(this, args);
      if (this.hp <= low + 1) this.hp = top;
    };
    b.finish = () => {
      b.hp = top;
      this.again = true; // some end by something else than their life: those have to begin anew
    };
  }

  // foes: [[who, how far from her, { y, f, asleep }]]; not said: by turns on either side of her
  crowd() {
    const { s, g } = this,
      x = g.player.x;
    let i = this.boss ? 1 : 0; // he stands where the first of them would
    const L =
      s.foes ||
      this.L.filter(([c]) => c.sort === 'foe').flatMap(([c, n]) =>
        Array.from({ length: n }, () => [c.key, (i & 1 ? -1 : 1) * (s.dist + (i++ >> 1) * 110)]),
      );
    for (const [k, dx, o] of L) this.call(who(k), { ...o, x: x + dx });
  }

  // one of them comes on
  call(c, o) {
    const { g, s } = this,
      [l, r] = g.bounds(),
      x = Math.max(l + 60, Math.min(r - 60, o.x)),
      y = o.y === undefined ? g.level.floorAt(x, g.player.y + 60) : o.y,
      { asleep, ...q } = o,
      e = g.stage.spawn(
        { f: Math.sign(g.player.x - x) || -1, ...q, k: c.key, x, y: y === null ? g.player.y : y },
        !asleep,
      );
    if (s.calm) rest(e);
    else if (s.move[c.key]) drill(e, s.move[c.key]);
    this.back.push({ c, e, side: Math.sign(x - g.player.x) || 1, t: 0 });
    return e;
  }

  // after every update of the game. dt: how long it was
  step(dt) {
    const { g, s } = this;
    if (this.over) return;
    this.t += dt;
    for (const q of this.back)
      if (q.e.gone && !q.down) {
        q.down = 1;
        this.fallen++;
      }
    if (s.keep)
      for (const q of this.back.slice())
        if (q.e.gone && (q.t += dt) > 0.7) {
          this.back.splice(this.back.indexOf(q), 1);
          this.call(q.c, { x: g.player.x + q.side * s.dist });
        }
    if (this.boss ? this.boss.over : !s.keep && this.back.every((q) => q.e.gone)) this.over = true;
  }
}

// ---- he does one thing, over and over
function drill(e, m) {
  if (e.boss) {
    Object.defineProperty(e, 'force', { get: () => m, set() {}, configurable: true });
    return;
  }
  e.begin = function (d) {
    this.lastMove = m;
    this[m](d);
  };
}

// ---- 木桩: he stands there and looks at her
function rest(e) {
  if (e.boss) {
    const think = e.think;
    e.think = function* (w) {
      think.call(this, w).next(); // his pose, and how he walks about
      const walk = this.tick;
      this.tick = (dt) => {
        // the kite has no feet: slow rounds in one place, low enough for her blade
        if (this.fly)
          return this.fly(this.mid + Math.cos(this.t * 0.7) * 210, 250 + Math.sin(this.t * 0.7) * 120, 180, 2.6, dt);
        const x = this.x;
        walk && walk(dt);
        this.vx = 0;
        this.x = x;
      };
      for (;;) yield 1;
    };
    e.next(0.1);
    return;
  }
  const stroll = e.stroll;
  e.begin = () => {};
  if (e.listen) e.listen = () => {};
  e.sp = 0.001;
  e.stroll = function (dt) {
    const v = this.vx;
    this.vx = 0;
    const r = stroll.call(this, dt);
    this.vx = v;
    return r;
  };
}
