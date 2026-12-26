// 路上说的话、断桥、庭院：说过的不再说，跳过、死了重来、中途退出再续，都不卡住，也不丢桥。
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { ORDER, BEFORE, AFTER, REST, dreamOf } from '../src/dreams/index.js';

const G = await boot(),
  { g, bot, store } = G,
  p = g.player,
  all = [BEFORE, ...ORDER, AFTER, REST];
const go = (sec, each, stop) => {
  for (let i = 0; i < sec * 60; i++) {
    if (g.mode === 'film' && g.film.vid) {
      g.film.vid.currentTime = (g.film.vid.currentTime || 0) + 1 / 30;
      g.film.vid.duration = 12;
    }
    each && each(i);
    if (g.talk.reading) g.key('atk'); // 捡到旧信：放回去
    g.tick(1 / 60);
    if (stop && stop()) return true;
  }
  return false;
};
// 画面每六帧画一回就够：画的时候不许报错，但不必帧帧都画
const render = g.render;
let frames = 0;
g.render = function (real) {
  if (frames++ % 6 === 0) render.call(this, real);
};
// 每一句从谁嘴里说出来，按次序记下
let said = [],
  low = []; // 闲话另记
const line = g.talk.line;
g.talk.line = function (who, s, foe, soft) {
  (soft ? low : said).push([who, s, this.on ? '停' : '走']);
  return line.call(this, who, s, foe, soft);
};
const told = (id) => g.save.told(id),
  heard = (L) => said.map((q) => q[1]).filter((s) => L.some((l) => l[1] === s)),
  words = (id) => all.find((d) => d.id === id).words.said;
// 另一条分支会带来的地形：雪夜没有敌人，桥在 16500–17200
const begin = (id, x, { keep = false, bridge = false } = {}) => {
  if (!keep) {
    g.save.game = {};
    delete store['guiqiao.v1'];
  }
  bot.play(null, id);
  const D = g.dream,
    was = D.was || (D.was = D.level);
  D.level = () => {
    const lv = was();
    lv.bridge = bridge ? [16500, 17200] : undefined;
    if (bridge) lv.groups = lv.groups.filter((q) => q.at < 16000);
    return lv;
  };
  said = [];
  g.fast = false;
  g.god = false;
  g.load(id, { x, y: 0 });
  g.lesson = null;
  p.ctl = true;
  bot.set(0, 0);
};
const deck = () => g.level.floorAt(16850, 10) === 0;

test('每一枚旧简都挂出来了', () => {
  for (const d of all) {
    begin(d.id, d.level().start[0]);
    go(0.1);
    const n = g.foes.filter((e) => e.d === d.id && e.i !== undefined).length;
    assert.equal(n, (d.words.slips || []).length, d.id);
  }
});

test('大椿树下：停下来说，一句不少，说过就不再说', () => {
  begin('learn', -350);
  bot.set(1, 0);
  go(0.3);
  bot.set(0, 0);
  go(0.7);
  assert.ok(g.talk.on && !p.ctl);
  assert.ok(go(120, null, () => told('learn.tree') === -1));
  assert.deepEqual(
    heard(words('learn').tree),
    words('learn').tree.map((l) => l[1]),
  );
  assert.ok(p.ctl && !g.talk.on);
  begin('learn', -350, { keep: true });
  bot.set(1, 0);
  go(0.5);
  assert.equal(said.length, 0);
});

test('停下来说的时候按 Enter，整段跳过', () => {
  begin('learn', -350);
  bot.set(1, 0);
  go(0.3);
  bot.set(0, 0);
  go(0.7);
  g.key('ok');
  go(0.2);
  assert.equal(told('learn.tree'), -1);
  assert.ok(p.ctl && !g.talk.on);
});

test('琴师：停下来说，还了弦接着说，一句不少；说到一半退出，回来只说没说过的', () => {
  begin('four', 10700);
  for (const q of g.groups) q.st = 'done';
  go(4);
  assert.ok(g.talk.on && !p.ctl);
  assert.ok(said.every((q) => q[2] === '停'));
  g.talk.press('atk');
  go(0.5);
  g.talk.press('atk');
  go(0.5);
  const have = told('four.qin');
  assert.ok(have >= 1);
  begin('four', 10700, { keep: true });
  for (const q of g.groups) q.st = 'done';
  assert.ok(go(80, null, () => told('four.qin') === -1));
  const L = [...words('four').qin, ...words('four').whole].map((l) => l[1]);
  assert.deepEqual(heard([...words('four').qin, ...words('four').whole]), L.slice(have));
  go(0.2);
  assert.ok(p.ctl && !g.talk.on);
  assert.equal(g.beats.who.qin.whole, true);
});

test('琴师：按 Enter 跳过，弦还是还了', () => {
  begin('four', 10900);
  for (const q of g.groups) q.st = 'done';
  go(1.5);
  assert.ok(g.talk.on);
  g.key('ok');
  go(8);
  assert.ok(g.talk.on, '还弦以后还有话');
  g.key('ok');
  go(0.5);
  assert.equal(told('four.qin'), -1);
  assert.equal(g.beats.who.qin.whole, true);
  assert.ok(p.ctl);
});

test('关卡里没有断桥时：灯照点，话照说，路一直是通的', () => {
  begin('four', 16150);
  for (const q of g.groups) q.st = 'done';
  assert.ok(deck());
  assert.ok(go(60, null, () => told('four.lamp') === -1));
  assert.ok(deck());
});

test('断桥：点灯之前没有桥，一截一截铺过来，说完那句就能过', () => {
  begin('four', 16150, { bridge: true });
  assert.ok(!deck());
  let n = 0;
  assert.ok(
    go(
      60,
      () => {
        const k = g.level.plats.filter((q) => q.bare && !q.off).length;
        assert.ok(k >= n || g.level.plats.some((q) => q.deck), '桥板不会少');
        n = k;
      },
      () => told('four.lamp') === -1,
    ),
  );
  assert.ok(n > 0);
  assert.deepEqual(
    heard(words('four').lamp),
    words('four').lamp.map((l) => l[1]),
  );
  go(1);
  assert.ok(deck());
  bot.set(1, 0);
  assert.ok(
    go(
      4,
      () => assert.ok(p.y > -5),
      () => p.x > 17300,
    ),
  );
});

test('断桥：跳过，桥马上铺完；死了重来、退出再续，桥都在', () => {
  begin('four', 16150, { bridge: true });
  go(3.5);
  g.key('ok');
  go(2.5);
  assert.ok(deck() && told('four.lamp') === -1);
  begin('four', 16150, { bridge: true, keep: true });
  assert.ok(deck());
  go(3);
  assert.equal(heard(words('four').lamp).length, 0);
});

test('断桥：话说到一半死了，醒来接着说，桥照样铺完', () => {
  begin('four', 16150, { bridge: true });
  go(9);
  const have = told('four.lamp');
  assert.ok(have > 0);
  g.check = { x: 16100, y: 0 };
  p.hurt(1e4, 1, null, true);
  assert.ok(
    go(12, null, () => !p.dead && Math.abs(p.x - 16100) < 5),
    '醒不过来',
  );
  assert.ok(!deck());
  said = [];
  bot.set(1, 0);
  go(0.2);
  bot.set(0, 0);
  assert.ok(go(60, null, () => told('four.lamp') === -1 && deck()));
  assert.deepEqual(
    heard(words('four').lamp),
    words('four')
      .lamp.slice(have)
      .map((l) => l[1]),
  );
});

test('从桥那边醒来：桥在，不必再点灯', () => {
  for (const x of [16700, 17400, dreamOf('four').level().end - 390]) {
    begin('four', x, { bridge: true });
    assert.ok(deck(), String(x));
  }
});

test('自动玩家不听故事，也不会被桥挡住', () => {
  begin('four', 16150, { bridge: true });
  g.fast = true;
  bot.set(1, 0);
  assert.ok(go(14, null, () => p.x > 17300));
  g.fast = false;
});

test('断桥：灯没亮以前，连着穿也过不去', () => {
  begin('four', 16150, { bridge: true });
  let far = 0;
  bot.set(1, 0);
  go(3, (i) => {
    if (i % 8 === 0) p.press(i % 24 ? 'dash' : 'jump');
    far = Math.max(far, p.x);
  });
  assert.ok(far < 16500, String(far));
  assert.ok(p.y > -5);
});

test('过桥：她陪着走，慢下来，话说得完；到台下停一停再开打', () => {
  begin('four', 16150, { bridge: true });
  const W = words('four');
  g.save.tell('four.lamp', -1);
  begin('four', 16150, { bridge: true, keep: true });
  bot.set(1, 0);
  let slow = 0,
    n = 0;
  assert.ok(
    go(
      40,
      () => {
        if (p.stroll < 1 && ++n > 40) slow = Math.max(slow, p.vx);
      },
      () => told('four.stage') === -1,
    ),
  );
  assert.ok(slow > 200 && slow < 330, String(slow));
  assert.deepEqual(
    heard([...W.cross, ...W.stage]),
    [...W.cross, ...W.stage].map((l) => l[1]),
  );
  assert.equal(p.stroll, 1);
  assert.ok(!g.bossFoe);
});

// 打败伶人，走出去
const win = () => {
  begin('four', dreamOf('four').level().end - 420, { bridge: true });
  bot.set(1, 0);
  go(1);
  bot.set(0, 0);
  go(14, (i) => i % 20 === 0 && g.talk.press('ok'));
  g.god = true;
  const b = g.bossFoe;
  return go(
    90,
    (i) => {
      if (!b.over && b.st === 'fight' && i % 60 === 0) b.hurtBy(1e6);
      if (i % 20 === 0 && g.talk.on && !g.talk.L.some((l) => l[0] === 'zhu')) g.talk.press('ok');
      if (!b.parting || !p.ctl) return bot.set(0, 0);
      // 他守的柱子：走近了穿过去，再归鞘
      const d = b.road.x - p.x,
        held = p.seams.some((s) => s.gap);
      bot.set(held ? 0 : Math.sign(d) || 1, 0);
      if (i % 12 === 0 && (held || Math.abs(d) < 190)) p.press(held ? 'sheath' : 'dash');
    },
    () => told('four.home') === -1,
  );
};

test('散场：说完才放她走；进庭院，说完再进第二个梦', () => {
  assert.ok(win());
  assert.deepEqual(
    heard(words('four').home),
    words('four').home.map((l) => l[1]),
  );
  assert.ok(g.exit);
  bot.set(1, 0);
  assert.ok(go(30, null, () => g.level.id === 'yard'));
  const wings = p.maxWings;
  assert.equal(g.save.game.id, 'yard');
  assert.equal(g.save.game.from, 'four');
  go(2);
  bot.set(0, 0);
  assert.ok(go(60, null, () => told('yard.four') === -1));
  // 中途退出再续：还在庭院，不重说，也走得出去
  g.flow.home();
  go(1);
  said = [];
  g.flow.start('go');
  assert.deepEqual([g.level.id, g.flow.from, p.maxWings], ['yard', 'four', wings]);
  bot.set(1, 0);
  assert.ok(go(40, null, () => g.level.id === 'ding' && g.mode === 'play'));
  assert.equal(said.length, 0);
  assert.equal(p.maxWings, wings);
  bot.set(0, 0);
});

test('闲话：走近才听得见，不停人，走远就没了，打起来不出，也不记进存档；一遍说完从头再说', () => {
  const near = (id, x, key, sec = 22) => {
    begin(id, x, { bridge: id === 'four' });
    low = [];
    const L = dreamOf(id).words.aside[key].map((l) => l[1]);
    assert.ok(
      go(sec, null, () => low.length > L.length),
      `${key}: ${low.map((q) => q[1])}`,
    );
    assert.deepEqual(
      low.map((q) => q[1]),
      [...L, L[0]],
    );
    assert.ok(p.ctl && !g.talk.on && said.length === 0);
    assert.equal(g.save.told(`${id}.${key}`) || 0, 0);
  };
  near('four', 1960, 'flower');
  // 走开
  bot.set(-1, 0);
  go(3);
  bot.set(0, 0);
  assert.equal(g.talk.lows.length, 0);
  low = [];
  go(6);
  assert.equal(low.length, 0);
  near('four', 7330, 'rain');
  near('four', 12020, 'crew');
  near('learn', 8860, 'armour');
  // 他一断，梦话也断
  g.foes.filter((e) => !e.lamp && e.awake === false).forEach((e) => (e.gone = true));
  go(1);
  low = [];
  go(8);
  assert.equal(low.length, 0);
  // 有人醒着就不出
  begin('four', 1960);
  g.stage.spawn({ k: 'spear', x: 2300 }, true);
  low = [];
  g.god = true;
  go(4, () => (p.x = 1960));
  assert.equal(low.length, 0);
  g.god = false;
});

test('庭院闲话：先把正事说完，走到谁跟前谁再说一句', () => {
  g.save.game = {};
  g.fast = false;
  g.flow.from = 'four';
  g.flow.land(REST);
  low = [];
  go(4);
  assert.equal(low.length, 0);
  bot.set(1, 0);
  go(1);
  bot.set(0, 0);
  go(
    60,
    (i) => i % 30 === 0 && g.talk.press('atk'),
    () => told('yard.four') === -1,
  );
  const L = dreamOf('yard').words.aside.four;
  for (const [who, s] of L) {
    low = [];
    p.x = g.beats.who[who].x - 100;
    go(5);
    assert.deepEqual(
      low.map((q) => [q[0], q[1]]),
      [[who, s]],
    );
  }
});

test('走完序幕进庭院，再进第一章', () => {
  g.save.game = {};
  g.save.book.seen = {};
  g.flow.start('new');
  assert.equal(g.level.id, 'learn');
  g.pro = null;
  p.ctl = true;
  g.flow.learnt();
  assert.ok(go(5, null, () => g.level.id === 'yard'));
  bot.set(1, 0);
  assert.ok(
    go(
      60,
      (i) => i % 30 === 0 && g.talk.press('atk'),
      () => g.level.id === 'four',
    ),
  );
  bot.set(0, 0);
  assert.equal(g.save.game.learnt, 1);
  assert.ok(g.book.seen.learn);
  // 第二回入梦不必再走一遍
  g.flow.start('new');
  assert.equal(g.level.id, 'four');
  assert.deepEqual(g.save.game.told, undefined);
});

test('旧存档：学过步的人头一回再入梦，先走一遍新的序幕；续梦照旧', () => {
  g.save.game = { id: 'ding', x: 3700, y: 0, wings: 4, reach: 'ding', learnt: 1, stat: {} };
  g.save.book.seen = { xu: 1 };
  g.flow.start('go');
  assert.deepEqual([g.level.id, Math.round(p.x), p.maxWings], ['ding', 3700, 4]);
  g.flow.home();
  g.flow.start('new');
  assert.equal(g.level.id, 'learn');
  assert.equal(g.save.game.reach, 'ding');
});

test('旧信开头那两个字：洇着，翻了开关才看得见', () => {
  begin('four', 0);
  g.save.book.named = 0;
  g.flow.readSlip('four', 0);
  assert.ok(g.talk.bam.innerHTML.includes('wash'));
  g.save.name();
  g.flow.readSlip('four', 0);
  assert.ok(!g.talk.bam.innerHTML.includes('wash') && g.talk.bam.innerHTML.includes('子休'));
  g.save.book.named = 0;
});

test('旧信：捡到就停住，按 J 才放回去；正打着就先收着，打完再看', () => {
  begin('four', 0);
  for (const q of g.groups) q.st = 'done';
  const tick = (n) => {
    for (let i = 0; i < n; i++) g.tick(1 / 60);
  };
  tick(20);
  g.flow.readSlip('four', 0);
  tick(2);
  assert.ok(g.talk.reading && g.talk.bam.classList.contains('on'));
  bot.set(1, 0);
  const x = p.x,
    t = g.t;
  tick(300);
  assert.equal(p.x, x);
  assert.ok(g.talk.reading && g.t > t + 4);
  g.key('dash');
  assert.ok(g.talk.reading);
  g.key('atk');
  assert.ok(!g.talk.reading && !p.buf.atk && !g.talk.bam.classList.contains('on'));
  tick(20);
  assert.ok(p.x > x);
  bot.set(0, 0);
  // 捡它的那一刀不算
  tick(30);
  g.flow.readSlip('four', 0);
  tick(3);
  g.key('atk');
  assert.ok(g.talk.reading);
  tick(30);
  g.key('atk');
  assert.ok(!g.talk.reading);
  // 有人醒着
  const e = g.stage.spawn({ k: 'spear', x: p.x + 500, y: 0, f: -1 }, true);
  g.flow.readSlip('four', 1);
  tick(30);
  assert.ok(!g.talk.reading);
  e.gone = true;
  g.shots.length = 0;
  tick(60);
  assert.ok(g.talk.reading);
  g.talk.close();
});

test('宵烛：没话说看不见，有话说从身后亮出来，说完就灭', () => {
  for (const [id, x] of [
    ['four', 17600],
    ['ding', 1800],
    ['ze', 7600],
    ['jing', 7300],
    ['kun', 13400],
  ]) {
    begin(id, x, { bridge: false });
    for (const q of g.groups) q.st = 'done';
    const { zhu } = g.beats.who;
    zhu.follow(true);
    bot.set(1, 0);
    go(2);
    assert.ok(zhu.alpha < 0.02, `${id} ${zhu.alpha}`);
    bot.set(0, 0);
    g.talk.start([['zhu', '灯呀。']]);
    go(0.8);
    assert.ok(zhu.alpha > 0.8, `${id} ${zhu.alpha}`);
    const d = p.x - zhu.x;
    assert.ok(d > 60 && d < 260, `${id} 不在身后 ${d}`);
    g.talk.press('ok');
    go(4);
    assert.ok(zhu.alpha < 0.02, `${id} 还亮着 ${zhu.alpha}`);
  }
});
