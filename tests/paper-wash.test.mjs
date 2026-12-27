import test from 'node:test';
import assert from 'node:assert/strict';
import { Batch, M, STRIDE } from '../src/batch.js';
import { PAINT, solid } from '../src/figure.js';
import { FX } from '../src/fx.js';
import { seed, rnd } from '../src/util.js';
import { Page } from '../src/dreams/paper/page.js';
import { reflection } from '../src/dreams/paper/wash.js';
import level from '../src/dreams/paper/level.js';

function setup() {
  const g = {
    player: { x: 4470, y: 0, ground: true, ctl: true },
    bossFoe: { x: 4710, y: 0, phase: 2, st: 'fight', hand: {} },
    cam: { x: 4531 },
    sfx: () => {},
  };
  g.fx = new FX(g);
  const page = new Page(g, level());
  page.enter();
  return page;
}

test('握点贴住手，换位后旧画不跟手滑，破招从本次交锋处退去', () => {
  const page = setup();
  page.shake = 1;
  page.hold(4532.75, 107.5);
  page.show('tai');
  page.step(0.26);
  page.hold(4801.125, 126);
  assert.equal(page.at(4801.125), 126);
  assert.deepEqual(page.stains.tai, { x: 4532.75, y: 107.5, began: 0 });
  const k = page.scene.k.tai;
  page.wipe('tai', 4350.5, 171);
  assert.deepEqual(page.stains.tai.cut, { x: 4350.5, y: 171, at: 0.26 });
  assert.equal(page.scene.k.tai, k);
  assert(page.g.fx.p.every((m) => Math.abs(m.x - 4350.5) < 60 && Math.abs(m.y - 171) < 22));
  page.step(0.11);
  assert(page.scene.k.tai < k && page.scene.k.tai > 0);
  page.show('deng');
  assert.equal(page.stains.tai.leaving, page.t);
  page.wipe('deng');
  assert.deepEqual(page.stains.deng.cut, { x: 4801.125, y: 126, at: page.t });
});

test('退墨和旧散墨占用相同随机序列、粒子数量和寿命，满池也不改变后招', () => {
  for (const n of [0, 875, 900]) {
    function play(over) {
      const page = setup();
      page.g.bossFoe.over = over;
      page.g.fx.p.length = n;
      page.show('yun');
      seed(1227);
      page.wipe('yun');
      return { next: [rnd(), rnd()], life: page.g.fx.p.slice(n).map((q) => q.life) };
    }
    assert.deepEqual(play(false), play(true));
  }
});

test('水影只取两人当帧姿势，避开剑光、提示、头顶和腾空的脚', () => {
  const src = new Batch(64), back = new Batch(160);
  for (const [x, y, kind] of [[15, 54, PAINT.last], [86, 70, PAINT.hero], [50, 260, PAINT.hero], [0, 20, M.AIM]]) {
    src.quad(x, y, 24, 48, 0, [0.5, 0.5, 0.5, 1], kind, 0);
  }
  const copy = src.copy(0, src.n);
  reflection(back, src, 0.42, 0, { x: 86 }, { x: 15 });
  assert.deepEqual(src.copy(0, src.n), copy);
  assert.equal(back.n, 12);
  const data = back.copy(0, back.n);
  for (let i = 0; i < data.length; i += STRIDE) {
    assert(data[i + 1] < 0);
    assert(data[i + 9] < 0.08);
    assert.equal(data[i + 10], solid(copy[i + 10]));
  }
});

test('三相变冷只发生在战斗中，跪地交接、回望与最后半寸沿用旧纸', () => {
  const page = setup(), foe = page.g.bossFoe;
  foe.phase = 1;
  page.step(1);
  assert.equal(page.wet, 0);
  foe.phase = 2;
  page.step(1);
  assert(page.wet > 0 && page.wet < 0.3);
  foe.phase = 3;
  page.step(1);
  assert(page.wet > 0.9);
  foe.over = true;
  page.show('tai', true);
  assert.equal(page.opponent, null);
  assert.equal(page.scene.k.tai, 1);
  assert.equal(page.stains.tai, undefined);
  foe.over = false;
  page.torn = 1;
  assert.equal(page.opponent, null);
});
