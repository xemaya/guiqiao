// Exercise real direction switches and the gameplay clock, including render
// frames in which the sword has stopped the world. No page or player save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { Input } from '../src/input.js';

const { g, seedWorld } = await boot({ also: RING });
const p = g.player;
const listeners = {};
const ordinary = globalThis.addEventListener;
try {
  globalThis.addEventListener = (k, f) => (listeners[k] = f);
  g.input = new Input((k, w) => g.key(k, w));
} finally {
  globalThis.addEventListener = ordinary;
}
const key = (code, down = true) =>
  listeners[down ? 'keydown' : 'keyup']({ code: code.length === 1 ? 'Key' + code : code, preventDefault() {} });
function frame(n = 1) {
  for (let i = 0; i < n; i++) g.update(1 / 60);
}
function fresh(foes = []) {
  seedWorld(19);
  for (const code of [...g.input.down.keys()]) key(code, false);
  globalThis.ring.enter(g, { who: [['spear', 1]], foes, on: 'four', calm: true });
  p.reset(p.x, p.y);
  g.freeze = g.slow = g.acc = 0;
  g.ts = 1;
  g.fast = false;
  frame(5);
}
function tap(code, n = 1) {
  key(code);
  frame(n);
  key(code, false);
}

test('后按的方向先用，松开回到原方向，同向两个键分别松开不丢步', () => {
  fresh();
  key('D');
  key('A');
  key('ArrowLeft');
  assert.equal(g.input.poll().x, -1);
  key('A', false);
  assert.equal(g.input.poll().x, -1);
  key('ArrowLeft', false);
  assert.equal(g.input.poll().x, 1);
  key('A');
  key('J');
  frame();
  assert.equal(p.f, -1);
  key('K');
  frame();
  assert.ok(p.dashing && p.d[0] < 0);
  listeners.blur();
  assert.equal(g.input.poll().x, 0);
  assert.equal(g.input.down.size, 0);
});
test('W 未松就按 S，第二道痕仍是斜下，松 S 还可以朝上', () => {
  fresh();
  key('W');
  key('D');
  frame(2);
  tap('K');
  assert.ok(p.d[1] > 0.4);
  frame(10);
  key('S');
  frame(2);
  tap('K');
  assert.ok(p.d[1] < -0.4);
  assert.ok(!g.input.jump);
  key('S', false);
  assert.equal(g.input.poll().y, 1);
});
test('第四刀出痕前可以先按 L，一次归鞘只响一次', () => {
  for (const gap of [9, 10, 11, 12]) {
    fresh();
    for (let n = 0; n < 4; n++) {
      tap('J');
      frame(gap - 1);
    }
    tap('L');
    for (let i = 0; i < 20 && !g.seq; i++) frame();
    assert.ok(g.seq?.manual && g.seq.n === 1, '按键间隔 ' + gap);
    tap('L');
    frame(48);
    assert.ok(!p.atk && p.st === 'idle');
  }
});
test('贴身四次实按再收鞘，命中停顿不会吃掉第四下，少按一下也不能补刀', () => {
  for (const gap of [7, 8, 9, 10])
    for (const count of [3, 4]) {
      fresh([['spear', 134]]);
      const target = g.foes.find((e) => !e.lamp);
      target.hp = target.maxHp = 1e5;
      const seen = new Set();
      let cuts = 0,
        marked = false;
      for (let i = 0; i < 106; i++) {
        if (i % gap === 0 && i < gap * count) key('J');
        if (i % gap === 3 && i < gap * count) key('J', false);
        if (i === count * gap) key('L');
        if (i === count * gap + 3) key('L', false);
        frame();
        if (p.atk?.n) seen.add(p.atk.n);
        if (g.seq?.manual && !marked) {
          cuts++;
          marked = true;
        }
        if (!g.seq) marked = false;
      }
      assert.equal(cuts, count === 4 ? 1 : 0, [count, gap, [...seen]].join('/'));
      assert.equal(seen.has('a4'), count === 4);
    }
});
test('原来已经有痕，L 仍可当即取消出刀', () => {
  fresh();
  tap('K');
  frame(10);
  tap('J');
  assert.ok(p.atk);
  tap('L');
  assert.ok(g.seq?.manual);
});
test('K 穿过人后，只在近身、松方向、主动按 J 时回斩一次', () => {
  for (const delay of [2, 21])
    for (const forward of [false, true]) {
      fresh([['spear', 260]]);
      tap('K');
      frame(8 + delay);
      assert.ok(p.ground);
      if (forward) key('D');
      tap('J');
      assert.equal(p.f, forward || delay > 15 ? 1 : -1);
    }
  fresh([
    ['spear', 260],
    ['spear', 550],
  ]);
  tap('K');
  frame(10);
  tap('J');
  assert.equal(p.f, 1, '前方还有人就保留朝向');
  fresh([['spear', 260]]);
  tap('K');
  frame(10);
  const crossed = [...p.passed].find((e) => !e.lamp);
  assert.ok(crossed);
  crossed.gone = true;
  tap('J');
  assert.equal(p.f, 1, '不会回身找已消失的人');
});
test('咔哒后接跳才缓冲，合鞘前的 W 不抢后续动作', () => {
  for (const after of [true, false]) {
    fresh();
    tap('K');
    frame(12);
    tap('L');
    if (after) for (let i = 0; i < 25 && !g.seq.done; i++) frame();
    assert.equal(g.seq.done, after);
    tap('Space');
    for (let i = 0; i < 40 && g.seq; i++) frame();
    frame(3);
    assert.equal(!p.ground, after);
    assert.equal(p.vy > 0, after);
  }
});
test('二段跳落地前 1 至 9 帧预按，轻点与长按都保留各自的高度', () => {
  const jump = () => {
    tap('Space', 3);
    frame(17);
    tap('Space', 3);
  };
  const high = (from, duration) => {
    fresh();
    if (from > 0) {
      jump();
      frame(from);
    }
    let peak = 0;
    const floor = p.plat?.y ?? 0;
    key('Space');
    for (let i = 0; i < 46; i++) {
      if (i === duration) key('Space', false);
      frame();
      if (p.vy > 0) peak = Math.max(peak, p.y - floor);
    }
    return peak;
  };
  fresh();
  jump();
  let left = 0;
  while (!p.ground && left < 100) {
    frame();
    left++;
  }
  assert.ok(left > 10);
  for (const duration of [3, 40]) {
    const normal = high(0, duration);
    assert.ok(normal > (duration > 3 ? 240 : 90));
    for (const early of [1, 4, 7, 9]) assert.ok(Math.abs(normal - high(left - early - 1, duration)) < 1);
  }
});
test('重生后从未挥刀也能走出空收鞘', () => {
  fresh();
  tap('L');
  key('D');
  frame(10);
  assert.equal(p.st, 'idle');
  assert.ok(p.vx > 0);
});

test('战斗键帽随手柄换成方向与 X/B/Y，View 跳过对话且不会放招', () => {
  fresh();
  const old = navigator.getGamepads;
  const pad = { axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })), connected: true };
  const cue = { k: [['W', 'K'], '穿', ['J'], ['L'], ['H'], ['U']] };
  try {
    navigator.getGamepads = () => [pad];
    g.ui.tell(cue);
    assert.match(g.ui.hint.innerHTML, />K</);
    pad.axes[0] = 1;
    frame();
    pad.axes[0] = 0;
    g.ui.tell(cue);
    for (const key of ['↑', 'B', 'X', 'Y', 'LB', 'RS']) assert.ok(g.ui.hint.innerHTML.includes('>' + key + '<'));
    g.talk.start([['me', '我来。']]);
    assert.match(g.talk.turn.innerHTML, /View/);
    pad.buttons[8].pressed = true;
    frame(3);
    assert.ok(!g.talk.on && !p.atk && !g.seq && p.ground);
    key('A');
    key('A', false);
    g.ui.tell(cue);
    assert.match(g.ui.hint.innerHTML, />W</);
  } finally {
    navigator.getGamepads = old;
  }
});

test('桥头键盘：方向切换只换选项，失焦暂停和返回不会把确认键留给结局', () => {
  fresh();
  key('D');
  g.flow.start('half');
  const q = g.scn.choice;
  const x = p.x;
  frame(75);
  assert(q.on && !q.free && q.selected === null && p.x === x);
  key('D', false);
  frame(2);
  assert(q.free);
  tap('Enter');
  assert(q.on && q.selected === null);
  tap('ArrowLeft');
  assert.equal(q.selected, 'l');
  tap('D');
  assert.equal(q.selected, 'k');
  tap('A');
  assert.equal(q.selected, 'l');
  tap('ArrowRight');
  assert.equal(q.selected, 'k');
  for (const k of ['K', 'L', 'Space', 'J', 'U']) tap(k);
  assert(q.on && q.selected === 'k' && p.x === x && !g.seq && !g.combat.ultimate);
  const stale = q.ok;
  listeners.blur();
  assert.equal(g.mode, 'pause');
  assert.match(g.flow.pauseGuide(), /左右|← →/);
  stale.onclick();
  assert(q.on);
  listeners.focus();
  g.menu.btns.find((btn) => btn.dataset.a === 'r').onclick();
  frame(2);
  assert(q.on && q.selected === 'k');
  tap('Enter');
  assert(!q.on && !q.box);
  assert.equal(g.beats.live.find((v) => v.b.on?.startsWith('end:'))?.b.on, 'end:k');
  stale.onclick();
  assert.equal(g.beats.live.filter((v) => v.b.on?.startsWith('end:')).length, 1);
});
