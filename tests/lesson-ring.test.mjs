// 学步：圈不够三个时说清楚、把人补齐，而且不提前算过；按键提示跟着键盘和手柄换。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot } from '../tools/headless.mjs';

const { g } = await boot(),
  p = g.player,
  has = new Set(readFileSync(new URL('../assets/font/mashan.txt', import.meta.url), 'utf8'));
g.fast = g.god = false;
g.render = () => {};
g.menu.close();
const said = [],
  signs = [];
const { pop, lesson } = g.ui;
// 只记「一次要几个」这一句，「断」「会了」是别人说的
g.ui.pop = function (x, y, s, o) {
  if (s.includes('一次要')) said.push(s);
  return pop.call(this, x, y, s, o);
};
g.ui.lesson = function (L, ...a) {
  if (L) signs.push(L);
  return lesson.call(this, L, ...a);
};

const go = (seconds, until) => {
  for (let i = 0; i < seconds * 60; i++) {
    g.update(1 / 60);
    if (until?.()) return true;
  }
  return !until;
};
function at(x, device = 'keys') {
  g.mode = 'play';
  g.pro = null;
  g.input.device = device;
  g.load('learn', { x, y: 0 });
  g.freeze = g.slow = g.acc = 0;
  g.ts = 1;
  p.ctl = true;
  assert(go(2, () => g.lesson.on_));
  said.length = 0;
  return g.lesson;
}
const alive = (L) => L.foes.filter((e) => !e.gone);
// 用两道竖着的刀痕圈住 x0 到 x1，再归鞘，演完为止
function ring(x0, x1) {
  const seam = (x) => ({ a: [x, 10], b: [x, 280], t: 0, sd: 1, ph: 1, hits: new Set() });
  said.length = 0;
  p.reset(x1, 0);
  p.ctl = true;
  p.seams = [seam(x0), seam(x1)];
  g.sheath(true);
  const L = g.lesson,
    n = L.foes.length;
  while (g.seq) {
    g.update(1 / 60);
    if (!g.seq) break;
    assert.equal(L.foes.length, n);
    assert.deepEqual(said, [], '收鞘还没演完就说话了');
    assert(!L.done);
  }
}
const FEW = '圈住两个，一次要三个';

test('第四课：只圈断两个，收完鞘说一声，倒下的两个回来，站着的不动；两次两个不算三个', () => {
  const L = at(4080);
  assert.equal(L.i, 3);
  assert.equal(alive(L).length, 4);
  for (let round = 0; round < 2; round++) {
    const rest = L.foes.slice(2),
      x = rest.map((e) => e.x);
    ring(4560, 4700);
    assert.equal(alive(L).length, 2);
    go(0.1);
    assert.deepEqual(said, [FEW]);
    assert(
      go(2, () => alive(L).length === 4),
      '没有补齐',
    );
    assert.deepEqual(L.foes.slice(2), rest);
    assert.deepEqual(
      rest.map((e) => e.x),
      x,
    );
    assert.deepEqual(
      L.foes.map((e) => Math.round(e.x)),
      [4600, 4690, 4780, 4870],
    );
    assert.equal(g.foes.filter((e) => !e.gone && !e.lamp).length, 4);
    go(1.5);
    assert(!L.done && L.i === 3, '没圈够三个就算过了');
    assert.deepEqual(said, [FEW], '同一次归鞘只说一遍');
  }
  ring(4560, 4800);
  assert(go(0.5, () => L.done));
  assert.deepEqual(said, []);
  assert(go(3, () => L.i === 4));
});

test('第四课：只圈断一个，剩下三个还够圈，说一声但不补人，接着圈断三个就过', () => {
  const L = at(4080);
  ring(4560, 4610);
  assert.equal(alive(L).length, 3);
  go(3);
  assert.deepEqual(said, ['圈住一个，一次要三个']);
  assert.equal(alive(L).length, 3);
  assert(!L.done);
  ring(4650, 4890);
  assert(go(0.5, () => L.done));
});

test('等着补人的时候按 Enter 跳过、离开再读回来，都不留尾巴', () => {
  let L = at(4080);
  ring(4560, 4700);
  g.update(1 / 60);
  g.key('ok');
  assert(L.done);
  assert(go(3, () => L.i === 4));
  assert.equal(alive(L).length, 0);
  L = at(4080);
  ring(4560, 4700);
  go(0.4);
  L = at(4080);
  assert.equal(L.i, 3);
  assert.equal(alive(L).length, 4);
  go(3);
  assert.deepEqual(said, []);
  assert.equal(L.foes.length, 4);
});

test('第三课：一次断一个，剩一个时补齐；第二课照旧，全断了才再来', () => {
  let L = at(2800);
  assert.equal(L.i, 2);
  ring(3140, 3200);
  go(2);
  assert.deepEqual(said, ['断了一个，一次要两个']);
  assert.equal(alive(L).length, 2);
  ring(3260, 3320);
  assert.equal(alive(L).length, 1);
  assert(go(2, () => alive(L).length === 3));
  assert(!L.done);
  L = at(1630);
  assert.equal(L.i, 1);
  ring(1980, 2030);
  assert(go(0.5, () => L.done));
  assert.deepEqual(said, []);
});

test('按键提示：键盘写空格，手柄写手柄的键；中途换手跟着换，格了几次不丢', () => {
  signs.length = 0;
  let L = at(153);
  assert.match(signs.at(-1).line, /W 或空格跳/);
  assert.deepEqual(signs.at(-1).keys[0], ['W']);
  g.input.device = 'pad';
  g.update(1 / 60);
  assert.deepEqual(signs.at(-1).keys[0], ['A']);
  assert.match(signs.at(-1).line, /左摇杆走，A 跳/);
  assert.doesNotMatch(signs.at(-1).line, /W|空格/);
  g.input.device = 'keys';
  g.update(1 / 60);
  assert.deepEqual(signs.at(-1).keys[0], ['W']);
  const n = signs.length;
  go(0.5);
  assert.equal(signs.length, n, '没换手就不重写');

  L = at(4080, 'pad');
  assert.deepEqual(signs.at(-1).keys, [['↗', 'B'], '', ['↘', 'B'], '', ['Y'], '归鞘']);
  const dots = [];
  const { lessonDots } = g.ui;
  g.ui.lessonDots = (k) => dots.push(k);
  L = at(5550, 'keys');
  L.n = 1;
  g.input.device = 'pad';
  g.update(1 / 60);
  assert.deepEqual(signs.at(-1).keys[0], ['X']);
  assert.deepEqual(dots, [1]);
  g.ui.lessonDots = lessonDots;
});

test('停住等按键的时候，大字写的也是手上那套键，红的还是红的', () => {
  const kbd = () => g.ui.prs.querySelector('kbd').textContent;
  for (const [x, k, w] of [
    [6015, 'X', 'parry'],
    [7300, 'B', 'pass'],
  ]) {
    const L = at(x, 'pad');
    assert(go(12, () => L.frozen === w));
    assert.equal(kbd(), k);
    g.key(w === 'parry' ? 'atk' : 'dash', 'pad');
    assert(go(2, () => L.n === 1));
  }
});

test('新写的字，毛笔字体里都有', () => {
  const L = at(4080);
  ring(4560, 4700);
  go(0.2);
  const words = [...signs.flatMap((q) => [q.name, q.line, ...q.keys.flat()]), ...said, '圈住一个断了']
    .join('')
    .replace(/[A-Z↗↘ ]/g, '');
  assert.equal([...new Set(words)].filter((c) => !has.has(c)).join(''), '');
  assert.equal(L.i, 3);
});

test('格挡停帧中换设备也会更新等待的大字，手柄 View 可跳过，不会把跳误作跳过', () => {
  const L = at(6015);
  assert(go(12, () => L.frozen === 'parry'));
  assert.match(g.ui.less.innerHTML, /Enter/);
  const old = navigator.getGamepads;
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false })),
    pad = { axes: [0, 0], buttons, connected: true };
  const poll = g.input.poll;
  try {
    navigator.getGamepads = () => [pad];
    delete g.input.poll;
    pad.axes[0] = 1;
    go(0.3);
    assert.equal(g.input.device, 'pad');
    assert.match(g.ui.less.innerHTML, /View/);
    assert.equal(g.ui.prs.querySelector('kbd').textContent, 'X');
    buttons[0].pressed = true;
    go(0.06);
    assert.equal(L.frozen, 'parry');
    buttons[8].pressed = true;
    go(0.15);
    assert.ok(L.done && !L.frozen);
    go(1.2);
    assert.equal(L.i, 5);
  } finally {
    g.input.poll = poll;
    navigator.getGamepads = old;
  }
});
