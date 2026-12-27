// 试招场记录出手次数和位置。预告数据不能盖住首领原有动作。
import test from 'node:test';
import assert from 'node:assert/strict';
import { RING, boot } from '../tools/headless.mjs';

const { g, bot } = await boot({
    also: RING + "import { Signs } from '../tools/try/signs.js'; globalThis.Signs = Signs;",
  }),
  { ring } = globalThis,
  p = g.player;
g.render = () => {};
bot.set(0, 0);
g.canvas.after = () => {};
const noted = new globalThis.Signs(g);

// 名字在原型上是个方法，在他身上却不是了
const hidden = (e) =>
  Object.getOwnPropertyNames(e).filter((k) => {
    if (typeof e[k] === 'function') return false;
    for (let q = Object.getPrototypeOf(e); q && q !== Object.prototype; q = Object.getPrototypeOf(q)) {
      const d = Object.getOwnPropertyDescriptor(q, k);
      if (d) return typeof d.value === 'function';
    }
    return false;
  });
const watch = (o, sec) => {
  const b = ring.enter(g, { dist: 220, god: true, ...o }),
    before = new Map(g.foes.map((e) => [e, new Set(hidden(e))]));
  noted.wipe();
  const bad = new Set();
  for (let i = 0; i < sec * 60; i++) {
    noted.step(1 / 60, { boss: b.big, of: (k) => ring.who(k) });
    g.update(1 / 60);
    b.step(1 / 60);
    p.hp = p.maxHp;
    for (const e of g.foes) for (const k of hidden(e)) if (before.has(e) && !before.get(e).has(k)) bad.add(k);
  }
  return [...bad];
};

test('预告层开着，哪位首领自己的方法都还在', () => {
  for (const c of ring.cast()) {
    if (c.sort === 'foe') continue;
    for (const challenge of [false, true])
      assert.deepEqual(watch({ who: [[c.key, 1]], challenge }, 6), [], `${c.name}${challenge ? '（挑战）' : ''}`);
  }
});

test('双剑撞在一起、玉骸断下一截，预告层开着也不停', () => {
  watch({ who: [['shuang', 1]] }, 4);
  const b = g.bossFoe;
  assert.ok(noted.notes.has(b));
  assert.equal(Object.hasOwn(b, 'part'), false);
  Object.assign(b, { st: 'fight', pincer: 0, loose: 0 });
  b.clash();
  b.recover();
  watch({ who: [['hai', 1]] }, 4);
  const h = g.bossFoe,
    k = Object.keys(h.has).find((q) => h.has[q]),
    n = h.has[k];
  h.part(k);
  assert.equal(h.has[k], n - 1);
});

test('受击提示和计数只属于练招台，保留首领自己的同名字段与招式返回值', () => {
  const e = {
    boss: true,
    x: 230,
    t: 2,
    co: {},
    doing: 'self',
    from: 731,
    wind: { start: 3 },
    card: 'story',
    nth: 7,
    in: 'room',
    part() {
      return 19;
    },
    *second() {
      yield 0.08;
      return 13;
    },
    *first() {
      const r = yield* this.second();
      return r + 1;
    },
  };
  const state = Object.fromEntries(Object.entries(e).filter(([, v]) => typeof v !== 'function'));
  noted.listen(e, { key: 'shuang', moves: [{ id: 'first' }, { id: 'second' }] });
  const task = e.first();
  assert.deepEqual(task.next(), { value: 0.08, done: false });
  assert.equal(noted.name(e), 'first');
  assert.equal(e.part(), 19);
  for (const [k, v] of Object.entries(state)) assert.equal(e[k], v);
  assert.deepEqual(task.next(), { value: 14, done: true });
  assert.equal(noted.name(e), null);
});

test('练招台的重开请求属于本局，断戈卫换甲和七窍魔再出一窍都不应重新入场', () => {
  for (const k of ['ge', 'qiao']) {
    const bout = ring.enter(g, { who: [[k, 1]], god: true, keep: true });
    const marker = k === 'ge' ? true : { done: false };
    bout.boss.again = marker;
    bout.step(1 / 60);
    assert(!bout.again);
    bout.boss.finish();
    assert.equal(bout.again, true);
    assert.equal(bout.boss.again, marker);
  }
});
