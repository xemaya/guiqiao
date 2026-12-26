// 终章：白纸上没有敌人；格开一次他就不叫子休了；三幕旧景一幕一幕破；断剑以后他打不死人，也拖不长；最后半寸按哪个键都是一个结局，站错了地方什么也不会发生。
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { dreamOf } from '../src/dreams/index.js';
import { BREAK, MOUTH, SEAT } from '../src/dreams/paper/place.js';
import { HERE, THERE } from '../src/dreams/paper/half.js';

const G = await boot({ also: RING }),
  { g, bot, store } = G,
  { ring } = globalThis,
  p = g.player,
  D = dreamOf('paper'),
  W = D.words.said;
const go = (sec, each, stop) => {
  for (let i = 0; i < sec * 60; i++) {
    if (each) each(i);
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
const press = (i) => i % 20 === 0 && g.talk.on && g.talk.press('atk'),
  all = (...k) => k.flatMap((q) => W[q].map((l) => l[1])),
  rule = (k) => g.rules.find((r) => k in r),
  half = () => rule('halfway');
const begin = (told = [], x = null) => {
  g.save.game = { told: Object.fromEntries(told.map((k) => ['paper.' + k, -1])) };
  delete store['guiqiao.v1'];
  g.combat.restore({});
  g.menu.close();
  bot.play(null, 'paper');
  g.save.game = { told: Object.fromEntries(told.map((k) => ['paper.' + k, -1])) };
  said = [];
  g.fast = false;
  g.god = false;
  g.tries = 0;
  g.load('paper', x === null ? null : { x, y: 0 });
  g.mode = 'play';
  p.ctl = true;
  bot.set(0, 0);
};
// 站到他面前，把开场的话听完
const face = (told = []) => {
  begin(told, 4000);
  assert.ok(go(20, press, () => g.bossFoe && g.bossFoe.st === 'fight' && p.ctl));
  return g.bossFoe;
};
const quiet = (b) => {
  b.quiet = true;
  b.toSay = null;
};
// 他自己的招先停下，只出这一招
const only = (b, m) => {
  b.halt();
  b.onBreak();
  b.st = 'fight';
  b.force = m;
  b.next(0.02);
};

test('一路走到旧桥，纸上没有一个敌人，也没有一句话', () => {
  begin();
  assert.equal(g.level.groups.length, 0);
  bot.set(1, 0);
  assert.ok(
    go(30, null, () => g.bossFoe),
    '没有走到桥头',
  );
  assert.deepEqual(said, []);
  assert.equal(p.hp, p.maxHp);
  assert.ok(g.level.boss.at > 3000, '白路太短');
});

test('格开他第一剑，名字就掉了；再来一回还是惠施', () => {
  let b = face();
  assert.deepEqual(said, all('meet'));
  assert.equal(b.say, D.boss.names[0]);
  b.onParry(p, false);
  go(0.1);
  assert.equal(b.say, D.boss.names[1]);
  assert.ok(
    go(20, press, () => b.st === 'stun'),
    '没有踉跄',
  );
  assert.deepEqual(said, all('meet', 'name'));
  assert.ok(
    go(20, press, () => said.length >= all('meet', 'name', 'first').length && !g.talk.on),
    '头一条没有说',
  );
  assert.deepEqual(said, all('meet', 'name', 'first'));
  // 输了再来：不重说，也不改回去
  g.tries = 1;
  g.load('paper', { x: 4000, y: 0 });
  said = [];
  assert.ok(go(12, press, () => g.bossFoe && g.bossFoe.st === 'fight'));
  b = g.bossFoe;
  assert.equal(b.say, D.boss.names[1]);
  assert.deepEqual(said, []);
});

test('没破名之前，怎么打都过不了第一相；最后他自己来架剑，连按 J 就掀得开', () => {
  const b = face();
  g.god = true;
  for (let i = 0; i < 80; i++) b.hurtBy(400);
  assert.ok(b.hp >= b.maxHp * b.constructor.is.turn[0] - 1, `血掉过了头 ${b.hp}`);
  assert.equal(b.phase, 1);
  quiet(b);
  b.begun = 1;
  b.halt();
  b.onBreak();
  b.next(0.02);
  assert.ok(
    go(25, null, () => b.bind),
    '他没有来架剑',
  );
  const hp = p.hp;
  assert.ok(
    go(
      4,
      (i) => i % 8 === 0 && g.key('atk'),
      () => b.named,
    ),
    'J 掀不开',
  );
  assert.equal(p.hp, hp, '架剑不该掉血');
});

test('三幕各破一次才换相；头一回遇上，试到第八回他才自己演不下去', () => {
  const b = face(['named', 'first', 'tai', 'deng', 'yun']);
  g.god = true;
  quiet(b);
  b.hurtBy(1e6);
  assert.ok(
    go(8, press, () => b.phase === 2 && b.left === 3),
    '没有进第二相',
  );
  b.hurtBy(1e6);
  go(1);
  assert.equal(b.phase, 2, '景没破完就换了相');
  b.lost('deng');
  assert.equal(b.left, 2);
  b.lost('deng');
  assert.equal(b.left, 2, '同一幕破了两回');
  b.lost('tai');
  let n = 0;
  while (b.left && n++ < 12) {
    only(b, 'yun');
    go(
      9,
      null,
      () => !b.left || (!b.scene && b.last === 'yun' && n && !b.strings && b.force === null && b.t % 7 < 0.02),
    );
  }
  assert.equal(b.left, 0, '站着看也该有个头');
  assert.equal(b.fails.yun, 8);
  assert.ok(
    go(20, press, () => b.phase === 3),
    '没有进第三相',
  );
});

test('二相绕不过去：连砍留的痕截不断红路和银丝；架势磨满了也不算破；没破成的那一幕再亮起来，才说怎么破', () => {
  const b = face(['named', 'first', 'tai', 'deng', 'yun']);
  g.god = true;
  quiet(b);
  b.hurtBy(1e6);
  assert.ok(go(8, press, () => b.phase === 2 && b.left === 3));
  p.hurt = () => null;
  only(b, 'deng');
  assert.ok(go(8, null, () => b.home && b.roads.length === 3));
  const up = (o) => {
    const x = b.roads.reduce((q, r) => q + (r.a[0] + r.b[0]) / 2, 0) / b.roads.length;
    b.crossed({ a: [x + 6, 10], b: [x + 6, 420], hits: new Set(), ...o });
  };
  up({ free: 1 });
  assert.equal(b.roads.length, 3, '连砍的最后一下把红路截断了');
  b.stagger();
  assert.equal(b.st, 'fight');
  assert.equal(b.fails.deng, 0);
  up({});
  assert.ok(go(2, null, () => b.broken.has('deng')));
  // 迎面直冲不算斜穿
  b.quiet = false;
  b.fails.deng = 0;
  b.broken.delete('deng');
  b.left = 3;
  b.toSay = null;
  for (let i = 0; i < 2; i++) {
    only(b, 'deng');
    assert.ok(go(12, null, () => b.home && b.roads.length === 3));
    assert.equal(!!g.hintNow, i > 0); // 错过一回，它再出来就说怎么破
    const x = (b.roads[0].a[0] + b.roads[0].b[0]) / 2;
    b.crossed({ a: [x - 260, 180], b: [x + 260, 186], hits: new Set() });
    assert.equal(b.roads.length, 3);
    assert.ok(go(5, null, () => b.fails.deng === i + 1));
  }
  only(b, 'deng');
  assert.ok(go(3, null, () => b.scene === 'deng'));
  assert.equal(g.hintNow.big, '你见过这一幕');
  assert.ok(go(12, null, () => b.scene !== 'deng'));
  assert.equal(g.hintNow, null);
  // 三幕合起来算：两幕各错一次，第三幕头一回出来就带提示
  Object.assign(b.fails, { deng: 1, yun: 1, tai: 0 });
  only(b, 'tai');
  assert.ok(go(4, null, () => b.scene === 'tai'));
  assert.equal(g.hintNow.big, '你见过这一幕');
  delete p.hurt;
});

test('第三相：没有红光，打不死人；挡他三五回，他自己就累了', () => {
  const b = face(['named', 'first', 'tai', 'deng', 'yun']);
  quiet(b);
  b.phase = 2;
  for (const k of ['tai', 'deng', 'yun']) b.broken.add(k);
  b.left = 0;
  b.toSay = null;
  b.hurtBy(1e6);
  const red = [],
    signal = g.combat.signal;
  g.combat.signal = function (e, r, ...a) {
    red.push(r);
    return signal.call(this, e, r, ...a);
  };
  assert.ok(go(10, press, () => b.phase === 3));
  red.length = 0;
  p.hp = 3;
  // 她一下也不还手
  assert.ok(
    go(40, press, () => b.over),
    '拖过了四十秒',
  );
  g.combat.signal = signal;
  assert.ok(p.hp >= 1 && !p.dead, '第三相把人打死了');
  assert.ok(red.length && red.every((r) => !r), '第三相亮了红光');
});

// 跪下以后，直接从那里接着
const kneeling = () => {
  begin(['named', 'kneels'], D.half.x);
  go(1);
  assert.ok(half().on, '没有到最后半寸');
  assert.equal(g.hintNow, null);
  assert.ok(p.ctl);
};
const stand = (x, f) => {
  p.reset(x, 0);
  p.f = f;
  g.tick(1 / 60);
};

test('最后半寸：两处隔得开；站错了地方按什么都不算，也没有一句提示', () => {
  kneeling();
  assert.ok(THERE - HERE >= 360, `两处只隔 ${THERE - HERE}`);
  for (const [k, x, f] of [
    ['sheath', SEAT + 120, 1],
    ['sheath', THERE, 1],
    ['dash', HERE, 1],
    ['dash', THERE, -1],
    ['atk', HERE, 1],
    ['atk', THERE, 1],
    ['ult', HERE, 1],
  ]) {
    stand(x, f);
    assert.equal(half().means(k), null, `${k}@${x}`);
    g.key(k);
    go(0.6);
    assert.ok(half().on, `${k}@${x} 选了一个`);
  }
  stand(HERE, 1);
  assert.equal(half().means('sheath'), 'l');
  stand(THERE, 1);
  assert.equal(half().means('dash'), 'k');
  assert.ok(Math.abs(HERE - MOUTH) < 100 && BREAK > THERE);
  assert.deepEqual(said, []);
  assert.equal(g.hintNow, null);
  // 她走不出去，也死不了
  bot.set(1, 0);
  go(6);
  bot.set(0, 0);
  assert.equal(g.level.id, 'paper');
  assert.ok(half().on);
});

for (const [k, at, key, lines] of [
  ['l', HERE, 'sheath', ['back', 'dawn']],
  ['k', THERE, 'dash', ['alone', 'comes', 'sees']],
])
  test(`${k === 'l' ? '归鞘' : '薪火'}：从头演到尾，话一句不少，记住是哪一个`, () => {
    kneeling();
    stand(at, 1);
    g.key(key);
    assert.ok(!half().on);
    assert.ok(
      go(110, press, () => g.mode === 'end'),
      `停在 x${p.x} ${g.beats.now && g.beats.now.id}`,
    );
    const has = said.filter((s) => all(...lines).includes(s));
    assert.deepEqual(has, all(...lines));
    assert.equal(g.save.book.end, k);
    assert.equal(g.save.game.done, 1);
    go(12);
    assert.ok(g.ui.stat.innerHTML.includes(D.words.again[k]));
    const next = g.menu.btns.find((q) => q.dataset.a === 't');
    next.onclick();
    go(2);
    assert.deepEqual([g.mode, g.level.id, g.foes.length], ['title', 'paper', 0]);
    assert.ok(g.ui.title.innerHTML.includes('桥头'));
    g.menu.close();
  });

test('桥头：直接站到那半寸前面，不动原来的存档', () => {
  g.fast = false;
  g.save.game = { reach: 'ding', learnt: 1, id: 'ding', x: 3700, y: 0, told: { 'yard.four': -1 } };
  const was = JSON.stringify(g.save.game);
  g.save.book.end = 'l';
  g.menu.close();
  g.flow.start('half');
  go(1.5);
  assert.ok(half().on && Math.abs(p.x - D.half.x) < 40);
  stand(THERE, 1);
  g.key('dash');
  assert.ok(go(110, press, () => g.mode === 'end'));
  assert.equal(g.save.book.end, 'k');
  assert.equal(JSON.stringify(g.save.game), was);
});

test('桥头：暂停回到开头也能续梦，再重玩不会覆盖半途的进度', () => {
  const story = {
    id: 'jing',
    reach: 'jing',
    x: -1150,
    y: 0,
    learnt: 1,
    stat: { deaths: 2 },
    told: { 'yard.ze': -1 },
    combat: { vitality: 1, breath: 2, heavy: true, butterfly: false, pillars: 7 },
  };
  g.save.put(story);
  g.save.book.end = 'l';
  const original = store['guiqiao.v1'],
    runs = g.book.runs;
  g.fast = false;
  for (let i = 0; i < 2; i++) {
    g.menu.close();
    g.flow.start('half');
    go(1.5);
    assert.ok(half().on);
    g.key('pause');
    g.menu.btns.find((b) => b.dataset.a === 't').onclick();
    assert.equal(g.mode, 'title');
    assert.ok(g.menu.btns.some((b) => b.dataset.a === 'go'));
    assert.deepEqual(g.save.game, story);
    assert.equal(store['guiqiao.v1'], original);
    assert.equal(g.book.runs, runs);
  }
  g.menu.close();
  g.flow.start('go');
  assert.equal(g.level.id, story.id);
  assert.equal(g.stat.deaths, 2);
  assert.deepEqual(g.combat.record, story.combat);
});

test('练招台上每一招都单独出得来', () => {
  for (const m of Object.keys(D.boss.is.moves)) {
    const age = D.boss.is.moves[m][2] || 1;
    ring.enter(g, { who: [['paper', 1]], on: 'paper', dist: 260, move: { paper: m }, phase: age, god: 1 });
    assert.ok(
      go(14, null, () => g.bossFoe && g.bossFoe.last === m),
      `${m} 没有出`,
    );
  }
});
