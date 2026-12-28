import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { vitals } from '../src/vitals.js';
import { boot } from '../tools/headless.mjs';
import { TUNE } from '../src/combat/tuning.js';

const { g, bot } = await boot();
const { ui, player: p, combat: c } = g;

test('血槽立刻扣血，短暂停留的朱砂余痕随即回落，喝药不留一段假血', () => {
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
    for (const [mp, count] of [
      [0, 0],
      [24.99, 0],
      [25 - 1e-7, 1],
      [49.99, 1],
      [50, 2],
      [max, Math.floor(max / 25)],
    ]) {
      p.mp = mp;
      ui.combat(p, c);
      assert.equal(ui.dashCount.textContent, '×' + count);
      assert.equal(ui.breath.classList.contains('dry'), !p.canDash);
      assert.equal(ui.qiNow.style.transform, 'scaleX(' + mp / max + ')');
      assert.equal(ui.qiFull.style.transform, 'scaleX(' + (count * TUNE.dash) / max + ')');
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

test('一笔 · 不足一次的尾段单独落笔，回气只移动断口，免费断柱不会报气尽', () => {
  bot.play(9100, 'four');
  const brush = ui.qiBrush;
  for (let max = 100; max <= 160; max += 10) {
    p.maxMp = p.mp = max;
    ui.combat(p, c);
    const shape = brush.innerHTML;
    assert(!/NaN|Infinity|undefined/.test(shape));
    assert.equal(/class="tail"/.test(ui.ticks.innerHTML), max % TUNE.dash !== 0);
    for (let i = 0; i <= max; i++) {
      p.mp = i;
      ui.combat(p, c);
      assert.equal(brush.innerHTML, shape);
      assert.equal(ui.dashes, Math.floor(i / TUNE.dash));
      assert.equal(ui.breath.classList.contains('dry'), i < TUNE.dash);
    }
  }
  p.mp = 0;
  ui.combat(p, { ...c, armed: { gap: { freeQi: true } } });
  assert.equal(ui.dashCount.textContent, '免');
  assert(!ui.breath.classList.contains('dry'));
  ui.combat(p, c);
  assert.equal(ui.dashCount.textContent, '×0');
  assert(ui.breath.classList.contains('dry'));
});

test('一笔 · 计数初始关闭，选项持久化且不改战斗进度', () => {
  const check = { id: 'kun', x: 11330, combat: { pillars: 15, heavy: true } };
  g.save.put(check);
  g.flow.home();
  const go = (k) => g.menu.btns.find((b) => b.dataset.a === k).onclick();
  go('options');
  assert(!g.book.showDashes);
  for (const value of [true, false]) {
    go('counts');
    ui.combat(p, c);
    assert.equal(ui.readout.classList.contains('on'), value);
    assert.equal(JSON.parse(localStorage.getItem('guiqiao.book')).showDashes, value);
    assert.deepEqual(JSON.parse(localStorage.getItem('guiqiao.v1')), check);
  }
});

test('一笔 · 宣纸状态随画面切换，血气和药瓶独立避让线结与红白光', () => {
  bot.play(9100, 'four');
  g.v.ink = 0.9;
  ui.combat(p, c);
  assert(ui.el.classList.contains('paperCut'));
  g.v.ink = 0;
  ui.combat(p, c);
  assert(!ui.el.classList.contains('paperCut'));
  let reads = 0;
  const px = innerWidth * 0.5,
    py = innerHeight * 0.5;
  const boxes = [ui.lifeTrack, ui.breath, ui.focus, ui.yao];
  const real = g.cam.project;
  boxes.forEach((e, i) => {
    e.getBoundingClientRect = () => {
      reads++;
      return {
        left: px + i * 126 - 10,
        right: px + i * 126 + 10,
        top: py - 10,
        bottom: py + 10,
        width: 20,
        height: 20,
      };
    };
  });
  g.cam.project = (_, x, y) => [x / innerWidth, 1 - y / innerHeight];
  ui.iconWidth = undefined;
  const covered = () => boxes.map((e) => e.classList.contains('behindKnot'));
  try {
    ui.revealKnot({ aim: true, x: px, cy: py }, new Map([[{}, { point: () => [px + 3 * 126, py], red: true }]]));
    assert.deepEqual(covered(), [true, false, false, true]);
    for (let i = 0; i < 50; i++) ui.revealKnot({ aim: true, x: px + 126, cy: py });
    assert.deepEqual(covered(), [false, true, false, false]);
    assert.equal(reads, 4);
    ui.revealKnot(null, new Map([[{ rig: { j: { tip: [px + 126 * 2, py] } } }, { melee: true }]]));
    assert.deepEqual(covered(), [false, false, true, false]);
    ui.revealKnot(null);
    assert(!covered().some(Boolean));
  } finally {
    for (const e of boxes) delete e.getBoundingClientRect;
    g.cam.project = real;
    ui.iconWidth = undefined;
  }
});

test('切换输入设备时首领护层和蓄力提示同步换成手柄键，不改招式原文', () => {
  bot.play(9100, 'ding');
  const old = g.bossFoe,
    device = g.input.device;
  c.restore({ heavy: true });
  const b = (g.bossFoe = { need: 3, st: 'fight', left: 2, hp: 80, maxHp: 100, banked: 0, G: { school: '水袖', n: 3 } });
  try {
    for (const [text, pad] of [
      ['按 L 归鞘', '按 Y 归鞘'],
      ['单按 J 返诏', '单按 X 返诏'],
      ['单按 J 返环', '单按 X 返环'],
    ]) {
      b.G.answer = text;
      for (const d of ['keys', 'pad', 'keys']) {
        g.input.device = d;
        ui.combat(p, c);
        assert.equal(ui.wardCue.textContent, d === 'pad' ? pad : text);
        assert.equal(b.G.answer, text);
      }
    }
    g.input.device = 'pad';
    b.st = 'stun';
    b.stunT = 0.45;
    b.payoff = true;
    ui.combat(p, c);
    assert.equal(ui.wardCue.textContent, '↓ X　蓄力');
    b.G = null;
    ui.combat(p, c);
    assert.equal(ui.bladeLabel.textContent, '破刃　↓ X');
  } finally {
    g.bossFoe = old;
    g.input.device = device;
  }
});

test('一笔 · 纸鸢翻墨和终章白纸都不对调余血和空槽，低血朱痕保持原来的长度', () => {
  // The meter is an SVG. Its clip can stay correct even when the stylesheet
  // switches the meaning of the two colours, so check both layers.
  const css = readFileSync(new URL('../src/ui.css', import.meta.url), 'utf8');
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/\.(paperCut|inkFlash|pale)\b/.test(selector)) continue;
    if (!/\.(lifeTrack|lifeFill|lifeShadow|wound)\b|#(?:moonWhite|lostRed)\b/.test(selector)) continue;
    assert.doesNotMatch(body, /(?:^|;)\s*(?:fill|color|stop-color|filter)\s*:/, selector.trim());
  }
  assert.match(vitals, /class="lifeFill">\s*<path[^>]+fill="url\(#moonWhite\)"/);
  assert.match(vitals, /class="wound"><path[^>]+fill="url\(#lostRed\)"/);
  for (const [chapter, x] of [['kun', 20200], ['paper', 3820]]) {
    bot.play(x, chapter);
    ui.life(0.76, 0);
    ui.life(0.37, 0);
    for (const ink of [0, 0.49, 0.51, 1, 0.51, 0.49, 0]) {
      g.v.ink = ink;
      ui.combat(p, c);
      assert.equal(ui.el.classList.contains('inkFlash'), ink > 0.5);
      assert.equal(ui.el.classList.contains('paperCut'), chapter === 'paper' || ink > 0.5);
      assert.equal(ui.now.style.transform, 'scaleX(0.37)');
      assert.equal(ui.lag.style.transform, 'scaleX(0.76)');
    }
  }
});
