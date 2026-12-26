// The opening of the first road: it goes on by itself, and no key is ever left without an answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';

const { g } = await boot();
const p = g.player;
const begin = () => {
  g.fast = false;
  g.save.game = {};
  delete g.book.seen.learn;
  g.menu.close();
  g.flow.start('new');
};
const until = (ok, most) => {
  let t = 0;
  while (!ok() && t < most) {
    g.tick(1 / 60);
    t += 1 / 60;
  }
  assert.ok(ok(), `等了 ${most} 秒`);
  return t;
};
const shaped = () => g.pro && g.pro.st === 'sword';

test('落碑取刀：什么都不按，她成形以后五秒之内能走', () => {
  begin();
  until(shaped, 8);
  assert.ok(until(() => !g.pro, 5) < 5);
  assert.ok(p.ctl && !p.hide);
});

test('落碑取刀：第一下她自己收，按 L 收第二下，都差半寸，然后起身', () => {
  begin();
  until(shaped, 8);
  until(() => g.pro.n === 1, 1.5);
  until(() => g.hintNow, 1);
  g.key('sheath');
  assert.equal(g.pro.n, 2);
  assert.equal(g.hintNow, null); // the key has been answered: it is not asked for again
  until(() => !g.pro, 1.5);
  assert.ok(p.ctl);
});

test('落碑取刀：想走就能走，不用等', () => {
  for (const k of ['r', 'l', 'jump', 'dash', 'ok']) {
    begin();
    until(shaped, 8);
    g.key(k);
    assert.ok(!g.pro && p.ctl, k);
  }
});
