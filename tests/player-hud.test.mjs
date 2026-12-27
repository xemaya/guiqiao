import assert from 'node:assert/strict';
import test from 'node:test';
import { boot } from '../tools/headless.mjs';
import { TUNE } from '../src/combat/tuning.js';

const { g, bot } = await boot();
const { ui, player: p, combat: c } = g;

test('血槽立刻扣血，短暂停留的金色滞后随即回落，喝药不留一段假血', () => {
  ui.life(1, 0);
  ui.life(0.65, 0.05);
  assert.equal(ui.now.style.transform, 'scaleX(0.65)');
  assert.equal(ui.lagV, 1);
  for (let n = 0; n < 15; n++) ui.life(0.65, 1 / 60);
  assert(ui.lagV < 1 && ui.lagV > 0.65);
  ui.life(0.74, 1 / 60);
  assert.equal(ui.lagV, 0.74);
  assert.equal(ui.now.style.transform, ui.lag.style.transform);
  ui.life(0, 0.2);
  ui.life(0, 2);
  assert.equal(ui.lagV, 0);
});

test('成长后气量和整次穿行分开显示，不足一整格的尾段不计入次数', () => {
  bot.play(9100, 'four');
  for (const max of [100, 110, 120, 130, 140, 150, 160]) {
    p.maxMp = max;
    for (const [mp, count] of [[0, 0], [24.99, 0], [25 - 1e-7, 1], [49.99, 1], [50, 2], [max, Math.floor(max / 25)]]) {
      p.mp = mp;
      ui.combat(p, c);
      assert.equal(ui.dashCount.textContent, '×' + count);
      assert.equal(ui.breath.classList.contains('dry'), !p.canDash);
      assert.equal(ui.qiNow.style.transform, 'scaleX(' + (mp / max) + ')');
      assert.equal(ui.qiFull.style.transform, 'scaleX(' + (count * TUNE.dash / max) + ')');
      assert.equal(ui.ticks.innerHTML.match(/<i /g)?.length, Math.ceil(max / 25) - 1);
    }
  }
});

test('喝尽与补药保留原瓶位置，低血量只在有药时强调按键，学步不显示空瓶', () => {
  bot.play(9100, 'four');
  p.hp = 32;
  p.flaskMax = 3;
  p.flask = 1;
  g.gauges(0.05, 0);
  const slots = ui.vials;
  assert.equal(slots.length, 3);
  assert(ui.hp.classList.contains('low') && ui.yao.classList.contains('need'));
  p.drink();
  g.gauges(0.05, 0);
  assert(ui.yao.classList.contains('spent') && !ui.yao.classList.contains('need'));
  assert(slots.every((v) => v.classList.contains('off')));
  let returned = 0;
  slots[0].animate = () => returned++;
  g.stage.rest({ lock: [9000, 9600] });
  g.gauges(0.05, 0);
  assert.equal(returned, 1);
  assert.equal(ui.vials, slots);
  assert(!slots[0].classList.contains('off'));
  ui.flasks(5, 4, false);
  assert.equal(ui.vials.length, 5);
  assert(ui.vials[4].classList.contains('off'));
  ui.flasks(0, 4, false);
  assert(!ui.yao.classList.contains('packed'));
  assert.equal(ui.vials.length, 0);
});

test('未学化蝶不露图标，满槽、手柄键、剧情隐藏与退出化蝶都能恢复', () => {
  bot.play(9100, 'four');
  c.restore({ butterfly: false });
  g.input.device = 'keys';
  ui.combat(p, c);
  assert.equal(ui.focus.style.display, 'none');
  assert.deepEqual([ui.dashKey.textContent, ui.drinkKey.textContent], ['K', 'H']);
  c.restore({ butterfly: true });
  c.focus = 64;
  g.input.device = 'pad';
  ui.combat(p, c);
  assert.deepEqual([ui.dashKey.textContent, ui.drinkKey.textContent, ui.ultKey.textContent], ['B', 'LB', 'RS']);
  assert.equal(ui.focus.style.display, 'grid');
  assert.equal(+ui.ring.style.strokeDashoffset, 36);
  c.focus = TUNE.focus.max;
  ui.combat(p, c);
  assert(ui.focus.classList.contains('ready'));
  ui.combat(p, { ...c, ultimate: { progress: 0.6 } });
  assert(ui.el.classList.contains('metamorphosis'));
  c.focus = 0;
  ui.combat(p, c);
  assert(!ui.focus.classList.contains('ready') && !ui.el.classList.contains('metamorphosis'));
  ui.show(false);
  assert.equal(ui.hp.style.opacity, 0);
  assert.equal(ui.yao.style.opacity, 0);
  ui.show(true);
  assert.equal(ui.hp.style.opacity, 1);
});
