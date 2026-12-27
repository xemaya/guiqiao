import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';

const { g, store } = await boot({ also: RING });
const { ring } = globalThis;
const roster = ['lei', 'four', 'ding', 'hou', 'ze', 'nong', 'jing', 'niao', 'kun', 'shuang'];
const enter = (key, challenge = true) => ring.enter(g, { who: [[key, 1]], dist: 310, challenge }).boss;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);

test('旧档默认普通，标题设置记住难度，切换不改章节、剧情和角色成长', () => {
  const file = { id: 'ze', x: 6290, y: 0, reach: 'kun', combat: { heavy: true, pillars: 3 } };
  g.save.put(file);
  g.book.named = 1;
  g.book.end = 'l';
  g.save.keep();
  g.flow.home();
  const go = (k) => g.menu.btns.find((b) => b.dataset.a === k).onclick();
  assert.equal(g.challenge, false);
  go('options');
  go('challenge');
  assert.equal(g.challenge, true);
  assert.equal(g.menu.btns[g.menu.sel].dataset.a, 'challenge');
  assert.deepEqual(JSON.parse(store['guiqiao.v1']), file);
  const book = JSON.parse(store['guiqiao.book']);
  assert.equal(book.challenge, true);
  assert.equal(book.named, 1);
  assert.equal(book.end, 'l');
  go('challenge');
  assert.equal(g.challenge, false);
  assert.deepEqual(JSON.parse(store['guiqiao.v1']), file);
});

test('试招场难度随地址传入，下一场切回普通不串档', () => {
  const q = ring.parse('?who=kun&challenge=1');
  assert.equal(q.challenge, true);
  assert.equal(ring.parse(ring.format(q)).challenge, true);
  assert.equal(ring.parse('?challenge=0').challenge, false);
  ring.enter(g, q);
  assert.equal(g.challenge, true);
  const next = ring.enter(g, { who: [['four', 1]] });
  assert.ok(!next.s.challenge && !g.challenge);
  assert.ok(!g.book.challenge);
});

test('挑战 · 每一轮真破共用四分之一总血量，单次重击、U、多段斩击和多部位都不能超额', () => {
  for (const key of roster) {
    const b = enter(key);
    const full = b.maxHp;
    b.bladeDamage(full * 8);
    close(b.hp, full);
    assert.ok(b.banked > 0 && b.banked <= full * 0.045 + 1e-6, key);
    const before = b.hp;
    b.expose();
    assert.ok(b.open, key);
    assert.ok(b.breakTime >= 0.48 && b.breakTime <= 3.01, key);
    b.onButterfly(1);
    b.onHit({ move: 'charged', committed: true, charged: true, heavy: 1, from: g.player, dmg: 78, dir: 1 });
    if (key === 'kun') for (const s of b.segs) s.onPass(g.player, 0);
    for (let i = 0; i < 24; i++) b.bladeDamage(full);
    close(before - b.hp, full / 4);
    assert.ok(b.stunT <= 0.12 + 1e-8, key);
    assert.ok(b.hp > 0 && !b.over, key);
  }
});

test('挑战 · 保留阶段阈值，普通模式没有新增血量上限', () => {
  const b = enter('kun');
  b.hp = b.maxHp * 0.61;
  b.expose();
  b.bladeDamage(b.maxHp);
  close(b.hp, b.maxHp * 0.55 - 0.5);
  const q = enter('hou', false);
  q.expose();
  q.bladeDamage(q.maxHp);
  assert.equal(q.hp, 0);
  assert.ok(q.over);
});

test('挑战 · 断戈卫合鞘后起身时不结算下一片甲的伤害', () => {
  const b = enter('ge');
  for (let i = 0; i < 4; i++) {
    b.drop('white');
    b.drop('red');
    assert.ok(b.open);
    b.onCut(1, [], false, 0, [{ gap: b.gap }]);
    b.hurtBy(b.maxHp);
    close(b.hp, (b.maxHp * (3 - i)) / 4);
    if (!b.over) b.up();
  }
  assert.ok(b.over);
});

test('挑战 · 护层外化蝶不跳过破防，完全不能命中的时段按 U 保留满槽', () => {
  const b = enter('lei');
  b.onButterfly(1);
  assert.equal(b.hp, b.maxHp);
  assert.ok(b.banked > 0 && !b.open);
  g.combat.hasButterfly = true;
  g.combat.focus = 100;
  Object.defineProperty(b, 'blocksUltimate', { value: true });
  assert.equal(g.combat.request(), false);
  assert.equal(g.combat.focus, 100);
  assert.equal(g.combat.ultimate, null);
});
