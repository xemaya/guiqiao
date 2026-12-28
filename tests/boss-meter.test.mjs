import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';

const { g, bot, store } = await boot({ also: RING });
const { ui } = g;
function start(who, phase = 1, challenge = false) {
  bot.set(0, 0);
  delete store['guiqiao.v1'];
  g.save.game = {};
  const { boss } = ring.enter(g, { who: [[who, 1]], dist: 520, phase, challenge });
  draw(boss);
  return boss;
}
function draw(b) {
  ui.bossBar(b.say, b.hp / b.maxHp, b.cells);
  ui.combat(g.player, g.combat);
}
const marks = () => (ui.turnMarks.innerHTML.match(/<i /g) || []).length;
const icons = () => ui.coins.map((x) => x.motif);
const left = () => ui.coins.map((x) => (x.classList.contains('spent') ? 0 : x.classList.contains('split') ? 0.5 : 1));

test('两档十四战，护印取真实层数，不给不可磨的首领画一条空韧度', () => {
  for (const challenge of [false, true]) {
    for (const [who, n] of Object.entries({
      ge: 2,
      lei: 2,
      four: 2,
      hai: 3,
      ding: 2,
      hou: 3,
      ze: 3,
      nong: 6,
      jing: 3,
      niao: 3,
      kun: 1,
      shuang: 3,
      qiao: 7,
      paper: challenge ? 2 : 1,
    })) {
      const b = start(who, 1, challenge);
      assert.ok(ui.boss.classList.contains('on'), who);
      assert.equal(ui.sealCount, n, who);
      assert.ok(
        icons().every((v) => Number.isInteger(v) && v >= 0 && v < 16),
        who,
      );
      assert.ok(Number.isFinite(ui.guardFill), who);
      assert.equal(ui.bossHp, b.hp / b.maxHp);
      assert.equal(ui.bossLife.classList.contains('wounded'), false);
      const old = ui.coins.slice();
      draw(b);
      assert.ok(
        old.every((c, i) => c === ui.coins[i]),
        '稳定时不重建印',
      );
    }
  }
});

test('水袖能裂半层，折算的金痕不提前扣血；已破与普通弹开用不同的读数', () => {
  const b = start('four');
  assert.equal(marks(), 3);
  b.wear(0.5);
  b.bladeDamage(160);
  draw(b);
  assert.deepEqual(left(), [1, 0.5]);
  assert.match(ui.wardName.textContent, /1.5 \/ 2/);
  assert.equal(ui.guardFill, 0.75);
  assert.equal(ui.bossHp, 1);
  assert.ok(ui.bankKey > 0);
  b.st = 'stun';
  b.off = true;
  draw(b);
  assert.equal(ui.guardKind, 'guard');
  b.st = 'fight';
  b.off = false;
  b.expose();
  b.stunT = b.breakTime * 0.5;
  draw(b);
  assert.equal(ui.guardKind, 'broken');
  assert.equal(ui.guardFill, 0.5);
  b.bladeDamage(30);
  draw(b);
  assert.equal(ui.bankKey, 0);
  assert.ok(ui.bossLife.classList.contains('wounded'));
  assert.ok(ui.bossHp < 1);
  ui.bossBar(null);
  assert.equal(ui.hasBoss, false);
  assert.equal(ui.hint.style.bottom, '');
  start('four');
  assert.equal(ui.bossHp, 1);
  assert.equal(ui.bossLife.classList.contains('wounded'), false);
});

test('断戈卫分别掉甲；巨牛三块骨骸两刀一节，不把首刀当破刃', () => {
  const ge = start('ge');
  ge.drop('white');
  draw(ge);
  assert.deepEqual(left(), [0, 1]);
  assert.equal(ui.wardCue.textContent, '迎红穿');
  ge.drop('red');
  draw(ge);
  assert.equal(ui.guardKind, 'broken');
  assert.equal(ui.wardCue.textContent, '穿缝归鞘');
  const b = start('hai');
  assert.equal(marks(), 5);
  b.part('neck');
  draw(b);
  assert.deepEqual(left(), [1, 0.5, 1]);
  assert.equal(ui.guardKind, 'guard');
  b.part('neck');
  draw(b);
  assert.deepEqual(left(), [1, 0, 1]);
  assert.equal(ui.wardCue.textContent, '断骨');
  assert(!ui.wardCue.textContent.includes('蓄力'));
});

test('线结只在真窗口显示剩余时间，穿结后提示归鞘，三相换成三根弦', () => {
  for (const hard of [false, true]) {
    const b = start('kun', 1, hard);
    assert.equal(marks(), 2);
    assert.deepEqual(icons(), [10]);
    assert.equal(ui.guardKind, 'guard');
    b.window = { duration: 2, left: 0.2 };
    draw(b);
    assert.equal(ui.guardKind, 'window');
    assert.equal(ui.guardFill, 0.1);
    b.claimEnd();
    draw(b);
    assert.equal(ui.wardCue.textContent, '归鞘');
    assert.equal(ui.guardFill, 0.45);
    b.window = null;
    draw(b);
    assert.equal(ui.guardKind, 'guard');
    assert.equal(ui.guardFill, 1);
    start('kun', 3, hard);
    assert.deepEqual(icons(), [15, 15, 15]);
  }
});

test('影主借相、惠施旧景按实际破掉的那一幕熄灭，最后交剑时隐去战斗量表', () => {
  const b = start('jing');
  b.torn_.add('pao');
  b.left = 2;
  draw(b);
  assert.deepEqual(icons(), [2, 4, 6]);
  assert.deepEqual(left(), [1, 0, 1]);
  const h = start('paper', 2);
  assert.equal(marks(), 2);
  h.broken.add('deng');
  h.scene = 'yun';
  draw(h);
  assert.deepEqual(icons(), [2, 13, 15]);
  assert.deepEqual(left(), [1, 0, 1]);
  assert(ui.coins[2].classList.contains('lit'));
  start('paper', 3);
  assert(ui.boss.classList.contains('disarmed'));
  start('ge');
  assert(!ui.boss.classList.contains('disarmed'));
});

test('七窍魔按钉的位置亮印、倒计时和熄印，化蝶结算也保留七格', () => {
  const b = start('qiao');
  const q = b.nails[4];
  b.won(q);
  q.lit /= 2;
  draw(b);
  assert.equal(ui.guardFill, 0.5);
  assert.equal(marks(), 6);
  assert(ui.coins[4].classList.contains('lit'));
  q.done = true;
  draw(b);
  assert.deepEqual(left(), [1, 1, 1, 1, 0, 1, 1]);
  ui.bossBar(b.say, 6 / 7);
  assert.equal(marks(), 6);
});

test('手柄的指令随当前反制变化。听鼓格挡、真破刃蓄力、伪硬直不提示蓄力', () => {
  const b = start('lei', 1, true);
  g.input.device = 'pad';
  g.input.ps5 = true;
  g.haz.push({ from: b, lit: 1, x: g.player.x, dir: 1 });
  draw(b);
  assert.equal(ui.wardCue.textContent, '单按 R1 返环');
  b.expose();
  draw(b);
  assert.equal(ui.wardCue.textContent, '△　重击');
  g.input.device = 'keys';
  draw(b);
  assert.equal(ui.wardCue.textContent, '↓ J　蓄力');
  g.input.ps5 = false;
});

test('眼前的浪与摆尾优先于返泡，归鞘结算时不抢提示第二穿', () => {
  const fish = start('ze', 2, true);
  fish.move = 'lang';
  draw(fish);
  assert.equal(ui.wardCue.textContent, '迎浪穿');
  fish.move = 'bai';
  draw(fish);
  assert.equal(ui.wardCue.textContent, '格开摆尾');
  const b = start('ge', 1, true);
  b.move = 'dun';
  draw(b);
  assert.equal(ui.wardCue.textContent, '避开落点');
  const saved = g.seq;
  try {
    g.seq = { done: false };
    draw(b);
    assert.equal(ui.wardCue.textContent, '');
  } finally {
    g.seq = saved;
  }
});
