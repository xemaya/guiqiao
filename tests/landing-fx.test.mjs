import test from 'node:test';
import assert from 'node:assert/strict';
import { Batch, STRIDE, M } from '../src/batch.js';
import { FX } from '../src/fx.js';
import { G, Level, PL } from '../src/level.js';
import { seed, rnd } from '../src/util.js';
import { footing } from '../src/drawings/impact.js';
import { boot, RING } from '../tools/headless.mjs';

const dry = new Level({ plats: [G(-800, 800)] });
const water = new Level({
  water: -8,
  plats: [G(-800, 800, 0, { hide: true }), PL(300, 500, 0), PL(-500, 500, 240)],
});
const mesh = (fx) => {
  const batch = new Batch(4000);
  fx.draw(batch);
  return batch.copy(0, batch.n);
};
const materials = (data) => {
  const kinds = new Set();
  for (let i = 10; i < data.length; i += STRIDE) kinds.add(data[i]);
  return kinds;
};

test('同高的实木踏板盖住水面，空中、平台外、已撤掉的踏板不借地发尘', () => {
  assert(footing(water, 0, 0).wet);
  assert(!footing(water, 400, 0).wet);
  assert(!footing(water, 0, 240).wet);
  assert(!footing(water, 0, 90));
  assert(!footing(water, 801, 0));
  const level = new Level({ plats: [PL(-300, 300, 40, { off: true })] });
  assert(!footing(level, 0, 40));
});

test('额外飞白与碎屑不取战斗随机数，粒子池将满时也保持原扬尘消耗', () => {
  for (const available of [900, 3, 0]) {
    const fx = new FX({ level: dry, t: 7 });
    seed(765);
    fx.p.length = 900 - available;
    fx.dust(0, 0, 24);
    fx.p.splice(0, 900 - available);
    fx.impact(0, 0, 300, 1);
    fx.update(0.12, 0.12);
    assert.deepEqual(mesh(fx), mesh(fx));
    const actual = [rnd(), rnd(), rnd()];
    seed(765);
    // Eight attributes per dust mote and a default phase for each accepted by FX.add.
    for (let i = 0; i < 8 * 24 + Math.min(24, available); i++) rnd();
    assert.deepEqual(actual, [rnd(), rnd(), rnd()]);
  }
});

test('水花、石屑不画闭合光圈，重击朝出手方向散开，常规提示环仍保留', () => {
  for (const level of [dry, water]) {
    const fx = new FX({ level, t: 5 });
    fx.impact(0, 0, 300, 1);
    fx.update(0.12, 0.12);
    const scene = mesh(fx), kinds = materials(scene);
    assert(scene.every(Number.isFinite));
    assert(scene.length / STRIDE < 600);
    assert(kinds.has(M.INK) && !kinds.has(M.RING));
    assert.equal(kinds.has(M.PAPER), level === dry);
    const impulse = (sign) => fx.impacts[0].flecks.reduce((v, f) => v + Math.max(0, f.vx * sign), 0);
    assert(impulse(1) > impulse(-1));
    fx.ring(0, 80, 90, [1, 0.8, 0.3, 1]);
    assert(materials(mesh(fx)).has(M.RING));
    fx.update(0.7, 0.7);
    assert.equal(mesh(fx).length, 0);
    fx.impact(0, 0, 300);
    fx.clear();
    assert.equal(fx.impacts.length, 0);
  }
});

test('七窍魔落地前标出朱砂裂口，触水后由双足激起水花；雷公敲鼓仍送出可弹音环', async () => {
  const { g, bot, seedWorld } = await boot({ also: RING });
  const enter = (who, move, dist) => {
    seedWorld(20261227);
    return globalThis.ring.enter(g, { who: [[who, 1]], dist, move: { [who]: move } }).boss;
  };
  const demon = enter('qiao', 'fan', 410);
  let warning = false;
  for (let i = 0; i < 180 && !g.fx.impacts.length; i++) {
    g.update(1 / 60);
    if (!warning && demon.roll && !demon.roll.k && demon.lift > 200) {
      const batch = new Batch(4000);
      demon.overlay(batch);
      const mats = materials(batch.copy(0,batch.n));
      warning = batch.stamped && mats.has(M.STRIKE) && !mats.has(M.RING);
    }
  }
  assert(warning);
  const hit = g.fx.impacts[0];
  assert(hit.wet && hit.span > 0 && demon.lift === 0);
  const drum = enter('lei', 'san', 128);
  for (let i = 0; i < 180 && !g.fx.impacts.length; i++) g.update(1 / 60);
  assert(!g.fx.impacts[0].wet);
  const wave = g.haz.find((q) => q.from === drum && (g.player.x - q.x) * q.dir > 0 && q.onParry);
  assert(wave);
  for (let i = 0; i < 95 && !wave.back; ++i) {
    if (wave.lit && Math.abs(wave.x - g.player.x) < 106 && !g.player.atk) {
      bot.set(-wave.dir, 0);
      g.key('atk');
    }
    g.update(1 / 60);
  }
  assert(wave.back);
});
