// 旧存档读得进来：早先用数字记梦、把旧简压成一个数，现在都用梦的名字。
import test from 'node:test';
import assert from 'node:assert/strict';
import { Save } from '../src/save.js';

const store = {};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => {
    store[k] = String(v);
  },
};

const open = (game, book) => {
  for (const k in store) delete store[k];
  if (game) store['guiqiao.v1'] = JSON.stringify(game);
  if (book) store['guiqiao.book'] = JSON.stringify(book);
  return new Save();
};

test('还没玩过', () => {
  const s = open();
  assert.deepEqual(s.game, {});
  assert.equal(s.anySlip, false);
  assert.equal(s.book.last, null);
  s.findSlip('four', 1);
  assert.ok(s.hasSlip('four', 1) && !s.hasSlip('four', 0));
  assert.ok(new Save().hasSlip('four', 1));
});

test('三个梦时候的存档：第三个是庄周', () => {
  assert.equal(open({ id: 'kun', x: 1, y: 2, reach: 2, learnt: 1 }).game.reach, 'paper');
  assert.equal(open({ reach: 1 }).game.reach, 'kun');
  assert.equal(open({ reach: 0 }).game.reach, 'four');
});

test('四个梦时候的存档：第二个是庖丁', () => {
  const g = open({ id: 'ding', reach: 1, four: 1, wings: 4 }).game;
  assert.deepEqual(g, { id: 'ding', reach: 'ding', wings: 4 });
});

test('数字旧档只补走完章节的招式，保留明确记录、成长、柱子和原始存档', () => {
  for (const four of [0, 1]) {
    const raw = { four, id: 'paper', x: 4000, reach: four + 2, learnt: 1 };
    const save = open(raw);
    assert.deepEqual(save.game.combat, { heavy: true, butterfly: true });
    assert.deepEqual(JSON.parse(store['guiqiao.v1']), raw);
    save.put(save.game);
    assert.deepEqual(new Save().game, save.game);
    assert.deepEqual(open({ ...raw, id: 'kun', reach: four + 1 }).game.combat, { heavy: true });
    const combat = { breath: 3, pillars: 15, butterfly: false, heavy: false };
    assert.deepEqual(open({ ...raw, combat }).game.combat, combat);
    assert.deepEqual(open({ ...raw, reach: 'paper', combat: {} }).game.combat, {});
    assert.equal(open({ ...raw, reach: 0, id: 'four' }).game.combat, undefined);
  }
});

test('旧简按梦分开，原来找到的一枚不少', () => {
  const s = open(null, { slips: 0b101_000_010_001, runs: 2, seen: { xu: 1 } });
  assert.deepEqual(s.book.slips, { four: 1, kun: 2, paper: 0, ding: 5 });
  assert.equal(s.book.runs, 2);
  assert.ok(s.hasSlip('ding', 0) && s.hasSlip('ding', 2) && !s.hasSlip('ding', 1));
});
