import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { Lotus } from '../src/dreams/jing/folk.js';

const { g, bot } = await boot();
const on = (e) => e.classList.contains('on');
function step(seconds, until = () => false) {
  for (let i = 0; i < Math.round(60 * seconds) && !until(); i++) g.update(1 / 60);
  return until();
}

function enter(id, mid) {
  g.slowTalk = false;
  g.god = true;
  g.tries = g.freeze = g.slow = g.acc = 0;
  g.ts = 1;
  bot.play(null, id);
  const boss = mid ? g.level.mids.find((m) => m.k === mid) : g.level.boss;
  g.load(id, { x: boss.at - 60, y: 0 });
  g.slowTalk = true;
  g.player.reset(boss.at + 30, 0);
  g.player.ctl = true;
  for (const q of g.groups) q.st = 'done';
  bot.set(0, 0);
  assert.ok(step(7, () => g.talk.on), '没有进入对白 ' + id);
}

test('亮水面使用独立的红、白提示词，普通提示和键帽保留原文', () => {
  bot.play(null, 'learn');
  const { ui } = g;
  for (const [word, name] of [['红光', 'cue red'], ['白光', 'cue white'], ['看水里', 'cue']]) {
    ui.tell({ k: [[word, ''], ['J'], '格开'] });
    assert.ok(ui.hint.innerHTML.includes(`class="${name}">${word}</span>`));
    assert.match(ui.hint.innerHTML, /<kbd>J<\/kbd><i>格开<\/i>/);
  }
  ui.chapter(g.dream.name, g.dream.sub);
  assert.ok(ui.card.classList.contains('bankTitle'));
  assert.ok(!ui.card.classList.contains('encounter'));
  clearTimeout(ui.ct);
});

test('雷公等对白结束才计时，翻页时不会被每步的提示更新盖住', () => {
  enter('four', 'lei');
  g.talk.hold = 30;
  step(10);
  assert.ok(on(g.talk.turn));
  assert.equal(g.hintNow, null);
  g.ui.tell({ k: [['J'], '格挡'] });
  assert.ok(!on(g.ui.hint));
  g.talk.press('ok');
  assert.ok(step(1, () => on(g.ui.card)));
  assert.ok(!on(g.talk.turn));
  assert.ok(!on(g.ui.hint));
  assert.ok(step(1, () => g.player.ctl && on(g.ui.hint)));
  assert.equal(g.ui.cur, g.bossFoe.G.tell);
  assert.ok(step(0.5, () => !on(g.ui.card)));
  assert.ok(g.later.some((q) => q.t > 8.5), '慢读消耗了教学时长');
  step(9);
  assert.notEqual(g.hintNow, g.bossFoe.G.tell);
});

test('伶人的名号先于第一句唱白退场，唱白不跟随镜头横跳', () => {
  enter('four');
  g.talk.press('ok');
  assert.ok(step(1, () => on(g.ui.card)));
  assert.ok(g.ui.card.classList.contains('encounter'));
  assert.ok(step(3, () => g.talk.barks.length > 0));
  assert.ok(!on(g.ui.card));
  const e = g.talk.barks[0].e;
  const left = parseFloat(e.style.left) / 100;
  assert.ok(left >= 0.025 && left + e.wide <= 0.975 + 1e-6);
  step(0.4);
  assert.equal(parseFloat(e.style.left) / 100, left);
});

test('弄影七个位置都在镜头内，左右边缘仍能看见蝶，散场恢复跟拍', () => {
  for (const [width, height] of [[390, 844], [720, 720], [800, 600], [960, 540], [1260, 540]]) {
    g.r.resize({ width, height, dpr: 1 });
    enter('jing', 'nong');
    const b = g.bossFoe, [a, z] = b.stage;
    const check = () => {
      assert.equal(b.standing.length, 6);
      for (const actor of [b, ...b.standing, g.player]) {
        const [u] = g.cam.project(g.r, actor.x, actor.cy);
        assert.ok(u > 0.04 && u < 0.96, width + 'x' + height + ' ' + u);
      }
    };
    step(0.25);
    check();
    g.talk.press('ok');
    step(0.4);
    assert.ok(on(g.ui.card));
    check();
    step(0.8);
    assert.ok(!on(g.ui.card));
    for (const x of [a + 30, z - 30]) {
      g.player.reset(x, 0);
      step(0.7);
      check();
    }
    b.clear();
    assert.equal(g.cam.aim(g, 0).z, 1);
  }
});

test('影主擂台只压暗莲灯和水中眩光，离场渐回原亮度', () => {
  const lake = new Lotus(14300, 19500, 1, [15940, 17460]);
  const light = (x) => {
    const row = {};
    lake.L = [{ x, y: 80, s: 1, ph: 0 }];
    lake.one = (_, X, y, s, a) => (row.a = a);
    lake.draw({}, x, 500);
    lake.mirror({ glow: (X, y, r, c, e) => (row.e = e) }, x, 500);
    return row;
  };
  const original = light(15400), edge = light(15820), inner = light(16700);
  assert.deepEqual(original, { a: 0.85, e: 0.55 });
  assert.deepEqual(light(18000), original);
  for (const k of ['a', 'e']) assert.ok(0 < inner[k] && inner[k] < edge[k] && edge[k] < original[k]);
  assert.ok(inner.e / original.e < inner.a / original.a);
});

test('庭院有客人开口，章题让开且跳过首句后不会再盖回来', () => {
  bot.play(null, 'yard');
  g.ui.chapter('大椿庭院', '');
  assert.ok(on(g.ui.card));
  g.talk.start([['me', '水里照的不是我。']]);
  assert.ok(!on(g.ui.card));
  g.talk.press('ok');
  assert.ok(!on(g.ui.card));
  clearTimeout(g.ui.ct);
});
