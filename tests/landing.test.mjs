// The opening of the first road: it goes on by itself, and no key is ever left without an answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stroke, CONTACT, REST } from '../src/opening/half-inch.js';
import { paintingsFor, FIRST } from '../src/paintings.js';
import { BEFORE } from '../src/dreams/index.js';
import { Sound } from '../src/sound.js';
import { boot } from '../tools/headless.mjs';

test('序幕已开声但乐曲还没起，振翅可以独立发声', () => {
  const sound = new Sound();
  const hit = [];
  sound.o = (q) => hit.push(q);
  sound._wing(1);
  assert.equal(hit.length, 2);
  assert.equal(hit[0].at, 0);
  assert.equal(sound.next(4, 0.15), 0.15);
});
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

test('落碑 · 两次触鞘始终留着半寸，弹回后距离一致', () => {
  for (const n of [1, 2]) {
    for (let i = 0; i < 120; i++) {
      const { gap, kick, heat } = stroke(n, i / 120);
      assert.ok(gap > 0 && Number.isFinite(gap + kick + heat));
      if (i / 120 < CONTACT) assert.equal(heat, 0);
    }
    assert(stroke(n, CONTACT).gap < REST);
    assert(Math.abs(stroke(n, 1).gap - REST) < 0.01);
  }
});
test('落碑 · 早按归鞘可以接上第二下，暂停与重画不重复敲击', () => {
  begin();
  const sounds = [],
    sfx = g.sfx;
  g.sfx = (cue) => sounds.push(cue);
  try {
    g.key('sheath');
    until(() => g.pro?.n === 1, 3);
    const time = g.pro.t;
    g.key('pause');
    for (let i = 0; i < 10; i++) g.tick(1 / 60);
    assert.equal(g.pro.t, time);
    g.menu.btns.find((b) => b.dataset.a === 'r').onclick();
    until(() => !g.pro, 3);
    assert.equal(sounds.filter((n) => n === 'wood').length, 2);
    assert.equal(g.scn.state.swordTaken, true);
    assert.equal(g.ui.el.classList.contains('atBlade'), false);
  } finally {
    g.sfx = sfx;
  }
});
test('落碑 · 碑前也能马上走、跳或穿，跳过后没有迟到的木声', () => {
  for (const k of ['jump', 'dash', 'r', 'ok']) {
    begin();
    g.advance(0.13);
    g.key(k);
    assert(!g.pro && p.ctl && !p.hide);
    assert(g.scn.state.foreground && g.scn.state.swordTaken);
    if (k === 'jump' || k === 'dash') assert(p.buf[k] > 0, k);
  }
});
test('标题 · 画卷只在进场准备，章节、返回和设置不写存档', () => {
  const saved = { id: 'ze', reach: 'qiao', learnt: 1, x: 6088 };
  g.save.game = { ...saved };
  g.flow.home();
  const choose = (a) => g.menu.btns.find((b) => b.dataset.a === a).onclick();
  assert.equal(g.menu.btns[0].dataset.a, 'go');
  assert(FIRST.includes('opening/portrait') && !FIRST.includes('opening/grip'));
  assert(paintingsFor(BEFORE).includes('opening/grip'));
  choose('chapters');
  assert(g.menu.btns.some((b) => b.dataset.a === '5'));
  assert(!g.menu.btns.some((b) => b.dataset.a === '6'));
  g.key('pause');
  assert.equal(g.menu.btns[g.menu.sel].dataset.a, 'chapters');
  choose('guide');
  g.key('dash', 'pad');
  choose('options');
  g.key('pause');
  assert.deepEqual(g.save.game, saved);
});
