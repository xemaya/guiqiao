// Run the bridge and kite through their own update paths. No GL rendering,
// saved chapter or new spell/attack rules are needed to read the guidance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { M, STRIDE } from '../src/batch.js';

const { g, bot } = await boot({ also: RING });
const p = g.player;
function run(seconds, until = () => false) {
  for (let i = 0; i < Math.round(60 * seconds) && !until(); i++) g.update(1 / 60);
  return until();
}
const key = (k, x = 0, y = 0) => {
  bot.set(x, y);
  g.key(k);
  run(0.18);
  bot.set(0, 0);
};
function start(x) {
  g.slowTalk = false;
  g.god = true;
  g.acc = g.freeze = g.slow = 0;
  g.ts = 1;
  g.tries = 0;
  bot.set(0, 0);
  bot.play(x, 'kun');
  run(0.1);
  return g.rules.find((r) => r.folk);
}
const words = () => g.ui.hint.innerHTML;
const count = (r) => r.folk.filter((q) => q.st === 'home' || (q.st === 'come' && q.x < r.at.a - 20)).length;

for (const [held, safe] of [
  [0.6, 0],
  [2.9, 1],
  [4.1, 2],
  [4.65, 2],
  [4.81, 2],
]) {
  test('浮桥持线 ' + held + ' 秒早收，过岸者留在岸上，能从对岸再接一次', () => {
    const r = start(11120);
    assert.match(words(), /向右穿过断口/);
    key('dash', 1);
    assert.ok(run(6, () => r.held >= held));
    assert.equal(count(r), safe);
    assert.ok(r.seam);
    assert.match(words(), new RegExp('先别归鞘.*' + safe + ' / 3'));
    const rescued = r.folk.slice(0, safe).map((q) => q.x);
    if (held === 4.65) assert.equal(r.folk[0].st, 'home', '复现第一人已到终点的旧卡点');
    key('sheath');
    assert.ok(run(1, () => r.st === 'drop' && !g.seq));
    run(0.1);
    assert.match(words(), /收刀早了/);
    const ready = run(4, () => {
      for (const [i, x] of rescued.entries()) {
        assert.notEqual(r.folk[i].st, 'back');
        assert.ok(r.folk[i].x <= x);
      }
      return r.st === 'hang';
    });
    assert.ok(ready, '桥没有升起');
    for (const q of r.folk) assert.equal(q.st, q.i < safe ? 'home' : 'wait');
    run(0.05);
    assert.match(words(), /向左穿过断口/);
    key('dash', -1);
    assert.ok(run(6, () => r.st === 'over'));
    run(0.1);
    assert.equal(count(r), 3);
    assert.match(words(), /三人都过来了.*<kbd>L<\/kbd>/);
    key('sheath');
    run(2.5);
    assert.equal(r.st, 'down');
    assert.ok(r.folk.every((q) => q.st === 'home'));
    assert.equal(g.hintNow, null);
  });
}

test('桥头提示只在能穿时出现，随行数人不遮操作，翻页和其他指令优先', () => {
  const r = start(10920);
  assert.equal(g.ui.cur, null);
  p.reset(11120, 0);
  run(0.1);
  key('dash', 1);
  const other = { k: [['H'], '喝药'] };
  g.hintNow = other;
  run(0.2);
  assert.equal(g.hintNow, other);
  g.hintNow = null;
  g.talk.road('zhu', '过来一个。|两个。|三个。');
  run(0.05);
  assert.ok(g.ui.cur?.besideSpeech);
  assert.ok(g.ui.hint.classList.contains('on'));
  assert.ok(r.seam);
  g.talk.start([['me', '等一等。']]);
  run(0.05);
  assert.equal(g.ui.cur, null);
  g.talk.press('ok');
  run(0.1);
  assert.ok(g.ui.cur?.besideSpeech);
  g.talk.hush();
  p.reset(10000, 120);
  run(0.12);
  assert.equal(g.hintNow, null);
});

test('已由浮桥画过的承重线不再叠普通光条，归鞘和普通刀痕照画', () => {
  const r = start(11120);
  key('dash', 1);
  const b = g.r.main;
  const seams = () => {
    b.reset();
    g.painter.seams(b, g.t);
    let n = 0;
    for (let i = 0; i < b.n; i++) if (b.d[i * STRIDE + 10] === M.SEAM) n++;
    return n;
  };
  assert.equal(p.seams[0].gap, r.gap);
  assert.equal(seams(), 0);
  assert.ok(b.n > 0, '末端蝴蝶仍在');
  p.freeSeam(p.x, 100, p.x + 150, 100);
  const ordinary = seams();
  assert.ok(ordinary > 0);
  g.sheath(true);
  assert.ok(seams() > ordinary);
  run(1);
});

test('纸鸢入场后站定也能追踪红金结，只在真穿中后提示 L，断线后提示追击', () => {
  start(20200);
  bot.set(1, 0);
  run(0.3);
  bot.set(0, 0);
  const b = g.bossFoe;
  assert.ok(b && Math.abs(b.knot.x - p.x) > 1700, '线头原本在普通敌人更新半径之外');
  assert.ok(run(6, () => b.st === 'fight'));
  run(0.12);
  assert.match(words(), /线结未露/);
  let visible = 0;
  for (let i = 0; i < 210; i++) {
    run(1 / 60);
    if (Math.abs(b.knot.x - g.cam.x) < g.r.halfW / g.cam.zoom) visible++;
    assert.ok(Math.abs(b.knot.t - b.t) < 1e-8, '线头只更新一次');
  }
  assert.ok(visible > 30);
  assert.ok(!b.knot.aim);
  assert.ok(run(6, () => b.knot.aim));
  run(0.06);
  assert.match(words(), /红金线头.*斜穿蝴蝶结/);
  const other = { k: [['U'], '化蝶'] };
  g.hintNow = other;
  run(0.1);
  assert.equal(g.hintNow, other);
  g.hintNow = null;
  p.freeSeam(p.x, 90, p.x + 150, 90);
  run(0.05);
  assert.doesNotMatch(words(), /归鞘断线/);
  // Line up a short diagonal in the air, then use the actual dash hit box.
  const dir = b.knot.x > b.mid ? 1 : -1;
  p.reset(b.knot.x - dir * 100, b.knot.cy - 182);
  key('dash', dir, 1);
  assert.ok(p.seams.some((s) => s.hits.has(b.knot)));
  run(0.05);
  assert.match(words(), /<kbd>L<\/kbd>.*归鞘断线/);
  key('sheath');
  run(0.8);
  assert.ok(b.open);
  assert.match(words(), /追击|落斩/);
  assert.ok(run(2, () => p.ground && b.open));
  run(0.08);
  assert.match(words(), /<kbd>J<\/kbd>.*追击/);
});

test('纸鸢第三相按实穿银弦切换指令，断弦后显示剩余根数', () => {
  const { boss: b } = globalThis.ring.enter(g, { who: [['kun', 1]], phase: 3, god: true });
  assert.ok(run(8, () => b.st === 'fight' && b.harp.L.length === 9 && b.harp.L.every((q) => q.k > 0.8)));
  run(0.1);
  assert.match(words(), /弦未垂/);
  assert.ok(run(12, () => b.challengeWindow));
  run(0.05);
  assert.match(words(), /剪断三根银弦/);
  const q = b.harp.L[4];
  p.reset(q.x - 190, 0);
  key('dash', 1, 1);
  run(0.1);
  assert.ok(p.seams.some((s) => s.harp?.length));
  assert.match(words(), /归鞘断弦/);
  key('sheath');
  run(0.8);
  assert.ok(b.left < 3);
  if (b.left > 0) assert.match(words(), b.left === 2 ? /还差两根银弦/ : /还差一根银弦/);
});

test('桥稳后的 L 只在归鞘声上落桥一次，刀痕自行消失也能落桥', () => {
  for (const hz of [30, 60, 120, 144, null]) {
    const r = start(11120);
    key('dash', 1);
    assert.ok(run(6, () => r.st === 'over'));
    const tell = r.tell,
      events = [];
    r.tell = function (name) {
      if (name === 'down') events.push(!!g.seq?.done);
      return tell.call(this, name);
    };
    if (hz) {
      g.key('sheath');
      for (let i = 0; i < hz; i++) g.update(1 / hz);
    } else run(9);
    assert.equal(r.st, 'down');
    assert.deepEqual(events, [!!hz]);
  }
});

test('红金结只淡化挡住它的化蝶图标，同一视口不反复测量，移开即亮', () => {
  const ui = g.ui;
  let measured = 0;
  ui.focus.getBoundingClientRect = () => {
    measured++;
    return {
      left: innerWidth / 2 - 15,
      right: innerWidth / 2 + 15,
      top: innerHeight / 2 - 15,
      bottom: innerHeight / 2 + 15,
    };
  };
  const knot = { aim: true, x: g.cam.x, cy: g.cam.y };
  ui.revealKnot(knot);
  assert.ok(ui.focus.classList.contains('behindKnot'));
  ui.revealKnot(knot);
  ui.revealKnot({ ...knot, x: g.cam.x + 300 });
  assert.ok(!ui.focus.classList.contains('behindKnot'));
  assert.equal(measured, 1);
  delete ui.focus.getBoundingClientRect;
});
