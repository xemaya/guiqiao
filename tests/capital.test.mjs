// 第六章的路：雪停着，碑和葫芦边上有话；宵烛到青铜门为止；双剑撞一下就松；七窍魔答一招穿一钉，雪最后才落；没有庭院
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { dreamOf } from '../src/dreams/index.js';

const G = await boot({ also: RING }),
  { g, bot, store } = G,
  { ring } = globalThis,
  p = g.player,
  D = dreamOf('qiao'),
  W = D.words.said,
  L0 = D.level();
const go = (sec, each, stop) => {
  for (let i = 0; i < sec * 60; i++) {
    if (each) each(i);
    if (g.talk.reading) g.key('atk'); // 捡到旧信：放回去
    g.tick(1 / 60);
    if (stop && stop()) return true;
  }
  return false;
};
const render = g.render;
let frames = 0;
g.render = function (real) {
  if (frames++ % 12 === 0) render.call(this, real);
};
let said = [];
const line = g.talk.line;
g.talk.line = function (who, s, foe, soft) {
  said.push(s);
  return line.call(this, who, s, foe, soft);
};
const told = (id) => g.save.told('qiao.' + id) === -1,
  all = (...k) => k.flatMap((q) => W[q].map((l) => l[1])),
  of = (...k) => said.filter((s) => all(...k).includes(s)),
  rule = (k) => g.rules.find((r) => k in r);
const begin = (x) => {
  g.save.game = {};
  delete store['guiqiao.v1'];
  g.combat.restore({});
  bot.play(null, 'qiao');
  said = [];
  g.fast = false;
  g.god = false;
  g.tries = 0;
  g.load('qiao', { x, y: 0 });
  p.ctl = true;
  bot.set(0, 0);
  for (const q of g.groups) q.st = 'done';
};
const press = (i) => i % 20 === 0 && g.talk.on && g.talk.press('ok');
const key = (k, x = 0, sec = 0.4, y = 0) => {
  bot.set(x, y);
  p.press(k);
  go(sec);
  bot.set(0, 0);
};

test('城门：雪停着；她走进去，雪让开；谁也没有动', () => {
  begin(L0.start[0]);
  const still = rule('heaps');
  assert.ok(!still.down);
  bot.set(1, 0);
  assert.ok(go(40, null, () => told('still')));
  assert.deepEqual(of('still'), all('still'));
  go(2);
  assert.ok(p.ctl && !still.down, '雪已经落了');
});

test('石碑、葫芦：走到跟前才有话，话全，不拦人', () => {
  for (const [id, x] of [
    ['stele', L0.stele],
    ['gourd', L0.gourd[0]],
  ]) {
    begin(x - 420);
    bot.set(1, 0);
    assert.ok(
      go(60, null, () => told(id)),
      id,
    );
    assert.deepEqual(of(id), all(id));
    go(1);
    assert.ok(p.ctl && p.stroll === 1, id);
  }
});

test('青铜门：话没说完推不开；说完只放她一个人过去，灯芯在她衣襟里', () => {
  begin(L0.door - 700);
  const { zhu } = g.beats.who,
    door = rule('carries');
  zhu.follow(true);
  bot.set(1, 0);
  assert.ok(go(12, null, () => g.talk.on));
  assert.ok(!door.open && !door.carries && !g.level.inside);
  assert.ok(go(90, null, () => told('gate')));
  assert.deepEqual(of('gate'), all('gate'));
  assert.ok(door.open && door.carries);
  assert.ok(go(8, null, () => g.level.inside && p.ctl));
  bot.set(0, 0);
  assert.ok(p.x > g.level.inner && zhu.alpha === 0, '宵烛跟进来了');
  // 回不去
  bot.set(-1, 0);
  go(3);
  bot.set(0, 0);
  assert.ok(p.x > g.level.inner - 80, `${p.x}`);
  // 说过的话不说第二遍
  assert.ok(door.crack < 1);
});

test('双剑：撞一下绳子就松一阵；撞三下，两个都站不稳', () => {
  ring.enter(g, { who: [['shuang', 1]], on: 'qiao', dist: 300 });
  const b = g.bossFoe,
    hp = b.hp;
  g.god = true;
  for (let i = 0; i < 400 && b.st !== 'fight'; i++) g.update(1 / 60);
  assert.ok(b.big && !b.open);
  for (const last of [false, false, true]) {
    if (last) {
      assert.ok(b.knotted);
      b.clash();
      assert.equal(b.left, 1);
      assert.ok(!b.open);
      p.fine = false;
      b.onParry(p, false);
      assert.ok(!b.drawn);
      b.onParry(p, true);
      assert.ok(b.drawn);
    }
    b.clash();
    assert.equal(b.st, 'stun');
    assert.equal(b.open, last, '撞三下才算真的站不稳');
    b.clash(); // 刚撞过，绳子还松着
    if (!last) assert.ok(go(9, null, () => b.st === 'fight' && !b.loose));
  }
  go(0.3);
  const n = b.hp;
  b.onCut(2, [[b.x, b.cy, 0.2]], false, 0, []);
  assert.ok(n - b.hp > 0 && b.hp < hp);
  go(4);
  assert.ok(!b.open, '一直站不稳');
});

// 站到它面前，不许它自己出招
const meet = (o = {}) => {
  ring.enter(g, { who: [['qiao', 1]], dist: 500, ...o });
  g.god = false;
  g.fast = false;
  return g.bossFoe;
};
const thread = (b) => {
  const q = b.lit.gap;
  p.reset(q.x - 200, 0);
  p.y = Math.max(0, q.y - 82);
  p.ground = p.y === 0;
  p.wings = 6;
  key('dash', 1, 0.6);
};

test('七窍魔：砍身子不掉格子；答过的钉才有金缝，穿过去就少一格，以后不再出这一招', () => {
  const b = meet();
  g.god = true;
  assert.equal(b.cells, 7);
  b.onHit({ heavy: true });
  b.onHit({ heavy: true });
  assert.equal(b.marks_, 0);
  assert.equal(b.gap, null);
  const q = b.nails[0];
  b.move = 'huan';
  b.yes(q);
  assert.equal(b.gap, q.gap);
  thread(b);
  assert.equal(b.marks_, 1);
  assert.ok(q.done && !b.lit);
  const seen = new Set();
  go(40, () => b.move && seen.add(b.move));
  assert.ok(seen.size > 2 && !seen.has('huan'), [...seen].join());
});

test('七窍魔：金缝三秒就收；同一招没答上来，先说怎么答，再放慢，最后它自己把钉顶出来', () => {
  const b = meet({ move: { qiao: 'zhao' } });
  g.god = true;
  p.hurt = () => null;
  const said = new Set(),
    slow = new Set();
  assert.ok(
    go(
      60,
      () => {
        const q = b.nails[4];
        if (b.move && g.hintNow === q.ask) said.add(q.miss);
        if (b.move && b.k > 1) slow.add(q.miss);
      },
      () => b.lit,
    ),
  );
  assert.equal(b.lit.m, 'zhao');
  assert.equal(Math.min(...said), 2);
  assert.equal(Math.min(...slow), 3);
  assert.equal(b.lit.miss, 5, '头一回遇上，白送得太早');
  assert.ok(
    go(3.6, null, () => !b.lit),
    '金缝一直亮着',
  );
  assert.equal(b.marks_, 0);
  delete p.hurt;
});

test('七窍魔：金缝亮着，砍是砍不出来的，也不罚；提示换成顺着穿', () => {
  const b = meet();
  g.god = true;
  b.halt();
  b.move = 'huan';
  b.yes(b.nails[0]);
  for (let i = 0; i < 12; i++) b.onHit({ heavy: i % 2 === 0 });
  b.onCut(5, [], false, 0, []);
  assert.equal(b.marks_, 0);
  assert.ok(b.lit && !b.gush && b.sore === 0);
  assert.equal(g.hintNow.big, '敲不出来');
  thread(b);
  assert.equal(b.marks_, 1);
  assert.equal(g.hintNow, null);
});

test('七窍魔：砍几下，离刀最近的那个窍提前出招；它的光亮出来以前一直砍，剩下的一起喷，这一招不算白看', () => {
  const b = meet();
  g.god = true;
  b.next(9); // 离下一招还早
  const q = b.nails[5];
  p.reset(q.gap.x + 60, 0);
  p.f = -1;
  for (let i = 0; i < 3; i++) b.onHit({ heavy: false });
  assert.ok(go(0.6, null, () => b.move));
  assert.equal(b.move, 'shi', '醒的不是最近的那个');
  g.hintNow = { big: '敲不出来', k: [] }; // 屏幕上挂着别的提示，也要换下来
  for (let i = 0; i < 9; i++) b.onHit({ heavy: false });
  go(0.05);
  assert.ok(b.gush && !b.move);
  assert.equal(g.hintNow.big, '别砍它');
  assert.ok(go(4, null, () => !b.gush && b.move));
  assert.equal(q.miss, 0);
  // 喷过一次，往后每个窍一轮到就说怎么答，不用先白看两遍
  assert.equal(b.now.miss, 0);
  assert.equal(g.hintNow, b.now.ask);
  // 归一次鞘，身上几道痕都只算一次
  b.next(9);
  b.sore = 0;
  b.onCut(6, [], false, 0, []);
  assert.equal(b.sore, 2);
});

test('七窍魔：引它喷，自己没让开，不算；红线还跟着人走的时候穿，也不算', () => {
  let b = meet({ move: { qiao: 'xi' } });
  g.god = false;
  let was = p.hp;
  p.hp = 100;
  assert.ok(
    go(
      9,
      () => (p.x = b.nails[2].gap.x),
      () => p.hp < 100,
    ),
    '没有喷到人',
  );
  go(0.5);
  assert.equal(b.lit, null, '拿身子挡着也算答对了');
  b = meet({ move: { qiao: 'shi' } });
  g.god = true;
  const across = () => {
    const L = b.look_,
      m = [(L.x0 + L.x1) / 2, (L.y0 + L.y1) / 2];
    b.crossed({ a: [m[0], m[1] - 120], b: [m[0], m[1] + 120], hits: new Set() });
  };
  assert.ok(go(6, null, () => b.look_));
  go(0.2);
  across();
  assert.ok(!b.look_.cut);
  go(0.5);
  across();
  assert.ok(b.look_.cut);
  assert.ok(go(1, null, () => b.lit));
});

// 不动脑的手：走过去，只按这几个键
const mash = (b, keys, T) => {
  g.god = false;
  let i = 0,
    f = 0;
  return go(
    T,
    () => {
      bot.set(Math.abs(b.x - p.x) > 110 ? Math.sign(b.x - p.x) : 0, 0);
      if (p.ctl && !g.seq && f++ % 7 === 0) p.press(keys[i++ % keys.length]);
    },
    () => p.dead || b.parting || b.over || (b.phase && b.phase > 2),
  );
};

test('七窍魔：头一回遇上，乱按过不去', () => {
  for (const keys of [['atk'], ['atk', 'atk', 'atk', 'sheath'], ['dash', 'sheath'], ['atk', 'dash', 'sheath', 'atk']]) {
    const b = meet();
    mash(b, keys, 150);
    assert.ok(!b.parting && b.marks_ < 7, keys.join());
    assert.ok(p.dead || b.marks_ < 6, `${keys.join()} ${b.marks_}`);
  }
  bot.set(0, 0);
  g.god = true;
});

test('七窍魔：七个记号齐了就停手，等多久都行；收一次刀，七根一起松', () => {
  const b = meet();
  g.god = true;
  b.halt();
  for (const q of b.nails.slice(0, 6)) q.done = true;
  b.yes(b.nails[6]);
  b.nails[6].gap.y = 80;
  p.reset(b.lit.gap.x - 220, 0);
  b.score(b.nails[6]);
  go(1);
  assert.ok(b.parting && !b.over);
  const x = g.haz.length;
  go(12);
  assert.ok(b.parting && !b.move && x === 0 && g.haz.length === 0, '它又出招了');
  p.reset(b.road.x - 220, 0);
  key('dash', 1, 0.7);
  assert.ok(
    p.seams.some((s) => s.gap && s.gap.src === b),
    '没有挂进去',
  );
  p.press('sheath');
  assert.ok(go(14, null, () => b.over));
  assert.equal(b.say, '浑沌');
});

test('崖口：隐几先生把话说完就散了；不回庭院，直接往下走', () => {
  begin(L0.inner + 200);
  g.god = true;
  const { yin } = g.beats.who;
  bot.set(1, 0);
  assert.ok(go(12, null, () => g.bossFoe && g.bossFoe.st === 'fight'));
  bot.set(0, 0);
  assert.ok(!rule('heaps').down);
  g.bossFoe.finish();
  assert.ok(go(14, null, () => g.bossFoe && g.bossFoe.over));
  assert.ok(rule('heaps').down, '雪没有落');
  bot.set(1, 0);
  assert.ok(go(90, null, () => told('cliff')));
  assert.deepEqual(of('cliff'), all('cliff'));
  assert.equal(yin.here, 0);
  const next = dreamOf('paper').id;
  assert.ok(
    go(40, press, () => g.level.id !== 'qiao'),
    '没有走出去',
  );
  assert.equal(g.level.id, next);
});

test('死了重来：穿过三根留两根，穿过五根留四根，留的就是她穿过的那几根', () => {
  const b = meet();
  const K = b.constructor,
    again = () => new K(g, { x: b.x, lock: [b.stage[0], b.stage[1]] });
  g.tries = 1;
  K.got = ['xiao', 'lang', 'shi', 'huan', 'bi'];
  assert.deepEqual(
    again()
      .nails.filter((q) => q.done)
      .map((q) => q.m)
      .sort(),
    ['huan', 'lang', 'shi', 'xiao'],
  );
  K.got = ['xiao'];
  assert.equal(again().marks_, 0);
  g.tries = 0;
  K.got = ['xiao', 'lang', 'shi'];
  assert.equal(again().marks_, 0);
});
