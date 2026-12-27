import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { connectedPad, isDualSense, PS5, readButtons } from '../src/controller.js';
import { Input } from '../src/input.js';
import { TUNE } from '../src/combat/tuning.js';
import { Haptics } from '../src/haptics.js';

const { g, store } = await boot({ also: RING });
const p = g.player;
delete g.input.poll;
let device,
  events = [],
  stops = 0,
  frame = 0;
const pending = () => new Promise(() => {});
function makePad(id = 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)') {
  return {
    id,
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, (_, i) => ({ pressed: i === 0, value: i === 0 ? 1 : 0 })),
    vibrationActuator: {
      effects: ['dual-rumble'],
      playEffect(mode, params) {
        events.push({ frame, mode, ...params });
        return pending();
      },
      reset() {
        stops++;
        return Promise.resolve();
      },
    },
  };
}
navigator.getGamepads = () => (device ? [device] : []);
const set = (button, value) => (device.buttons[button] = { pressed: value >= 0.5, value });
const run = (n = 1) => {
  for (let i = 0; i < n; i++) {
    frame++;
    g.update(1 / 60);
  }
};
const press = (i, n = 1) => {
  set(i, 1);
  run(n);
  set(i, 0);
  run();
};
function room(foes = []) {
  device = makePad();
  g.input.connect(null);
  g.input.layout('auto');
  g.book.rumble = 2;
  globalThis.ring.enter(g, { on: 'ding', who: [['spear', 1]], at: 16985, lock: [15560, 18650], foes, calm: true });
  g.menu.close();
  g.fast = false;
  g.god = false;
  g.ts = 1;
  g.slow = g.acc = g.freeze = 0;
  p.reset(16985, 0);
  g.combat.restore({ heavy: true, butterfly: true });
  run(7);
  events = [];
  stops = frame = 0;
}

test('DualSense 与 Edge 按名字或厂商识别，普通手柄仍按原键位', () => {
  for (const id of [
    'DualSense Wireless Controller',
    'DualSense Edge',
    'PS5 Controller',
    '054c-0ce6-Wireless Controller',
    'Wireless Controller (Vendor: 054C Product: 0DF2)',
  ])
    assert.ok(isDualSense({ id }));
  for (const id of ['Xbox Wireless Controller', 'DualShock 4 (054c:09cc)', 'qa', '']) assert.ok(!isDualSense({ id }));
  const d = makePad('Xbox 360');
  assert.ok(readButtons(d, false, {}).jump);
  assert.ok(!readButtons(d, true, {}).jump);
});

test('标准 DualSense 的下键即使连发或一直按下，也不跳、不确认、不触发震动', () => {
  room();
  for (let n = 0; n < 45; n++) {
    set(0, n % 2);
    run();
  }
  assert.ok(g.input.ps5);
  assert.ok(p.ground && !p.atk && !g.input.jump && !Object.values(g.input.pad).some(Boolean));
  assert.deepEqual(events, []);
  g.flow.home();
  const title = g.ui.titleScreen;
  for (let n = 0; n < 10; n++) {
    set(0, n % 2);
    run();
  }
  assert.equal(title.page, 'home');
  assert.equal(title.leaving, undefined);
  title.show('options');
  press(1);
  assert.equal(title.page, 'home');
  g.menu.choose(g.menu.btns.findIndex((x) => x.dataset.a === 'guide'));
  // headless.mjs records DOM event handlers but has no native click method.
  for (const b of g.menu.btns) b.click = () => b.onclick();
  press(2);
  assert.equal(title.page, 'guide');
  assert.match(g.ui.title.innerHTML, /R2/);
  assert.match(g.ui.title.innerHTML, /○/);
  press(1);
  assert.equal(title.page, 'home');
});

test('左右扳机轻压即可触发，直到放开才允许下一次；模拟量抖动不产生额外操作', () => {
  room();
  const fired = [];
  const input = new Input((k) => fired.push(k));
  for (const [b, key] of [
    [6, 'dash'],
    [7, 'sheath'],
  ]) {
    for (const v of [0.1, 0.25, 0.31]) {
      set(b, v);
      input.poll();
    }
    assert.deepEqual(fired, []);
    for (const v of [0.35, 0.55, 0.19, 0.48, 0.21, 0.98, 0.99, 0.92, 0.21, 0.15]) {
      set(b, v);
      input.poll();
    }
    assert.deepEqual(fired, [key]);
    assert.equal(input.atk, false);
    set(b, 0.1);
    input.poll();
    set(b, 0.34);
    input.poll();
    assert.deepEqual(fired, [key, key]);
    set(b, 0);
    input.poll();
    fired.length = 0;
  }
  set(2, 1);
  input.poll();
  set(7, 1);
  input.poll();
  set(2, 0);
  input.poll();
  assert.ok(!input.atk);
  assert.deepEqual(fired, ['atk', 'sheath']);
});

test('圆键跳和二段跳，方块出刀和蓄力，L1 喝药，不需要下键', () => {
  room();
  press(1, 4);
  assert.ok(!p.ground && p.vy > 0);
  run(3);
  press(1);
  assert.equal(p.jumps, 0);
  room();
  press(2);
  assert.equal(p.atk?.n, 'a1');
  room();
  device.axes[1] = 1;
  set(2, 1);
  run(9);
  assert.equal(p.st, 'charge');
  run(24);
  assert.equal(p.atk?.charged, true);
  room();
  p.hp = 42;
  const before = p.flask;
  press(4);
  assert.equal(p.flask, before - 1);
  assert.equal(g.ui.dashKey.textContent, PS5.K);
  assert.equal(g.ui.drinkKey.textContent, PS5.H);
  assert.equal(g.ui.ultKey.textContent, PS5.U);
});

test('原生 Sony HID 未标准化时也屏蔽下键，触摸板与 Create 都可跳过', () => {
  const pad = makePad();
  pad.buttons = pad.buttons.slice(0, 15);
  pad.axes = [0, 0, 0, -1, -1, 0, 0, 0, 0, 1.2857];
  pad.mapping = '';
  pad.buttons[0].pressed = false;
  pad.buttons[1].pressed = true;
  const buttons = () => readButtons(pad, true, {});
  assert.ok(!Object.values(buttons()).some(Boolean));
  for (const [button, action] of [
    [2, 'jump'],
    [0, 'atk'],
    [13, 'view'],
    [8, 'view'],
  ]) {
    pad.buttons[button].pressed = true;
    assert.equal(buttons()[action], true);
    pad.buttons[button].pressed = false;
  }
});

test('无法识别的设备可手动选 PS5，切换和震动设置不覆盖进度', () => {
  room();
  const data = { id: 'ze', reach: 'kun', x: 6130 };
  g.save.put(data);
  device = makePad('Unknown Generic Adapter');
  device.buttons[0].pressed = false;
  g.input.poll();
  g.flow.home();
  const go = (k) => g.menu.btns.find((q) => q.dataset.a === k).onclick();
  go('options');
  go('controller');
  assert.equal(g.input.ps5, false);
  go('layout');
  assert.equal(g.input.ps5, true);
  assert.equal(JSON.parse(store['guiqiao.book']).padLayout, 'ps5');
  go('rumble');
  go('preview');
  assert.ok(events.length && events.at(-1).strongMagnitude < 0.3);
  go('rumble');
  go('preview');
  assert.equal(g.input.haptics.level, 0);
  assert.equal(events.length, 1);
  assert.equal(JSON.parse(store['guiqiao.book']).rumble, 0);
  assert.deepEqual(JSON.parse(store['guiqiao.v1']), data);
  go('back');
  assert.equal(g.ui.titleScreen.page, 'options');
});

test('穿行只在出穿时轻震一次，气不足无震，归鞘回响随真实命中发生', () => {
  room();
  p.mp = 0;
  p.breathDelay = 1;
  press(6);
  assert.equal(events.length, 0);
  room([['spear', 166]]);
  press(6);
  run(12);
  assert.equal(events.length, 1);
  assert.ok(events[0].strongMagnitude < 0.15 && !p.dashing && p.seams.length === 1);
  press(7);
  assert.ok(g.seq && !g.seq.done);
  assert.equal(events.length, 1);
  for (let i = 0; i < 36 && !g.seq.done; i++) run();
  assert.equal(events.length, 2);
  assert.equal(events[1].mode, 'dual-rumble');
  run(3);
  assert.equal(events.length, 2);
  run(2);
  assert.equal(events.length, 3);
  assert.ok(events[2].strongMagnitude > events[1].strongMagnitude);
  run(40);
  assert.equal(events.length, 3);
  room();
  press(7);
  run(32);
  assert.deepEqual(events, [], '空收不伪造命中');
  press(6);
  run(11);
  press(7);
  run(45);
  assert.equal(events.length, 2, '穿空无第二段回响');
});

test('只有挡住时才振，精格更脆。失焦、暂停、断连都会清空余震', () => {
  for (const fine of [false, true]) {
    room();
    press(2);
    assert.equal(events.length, 0);
    p.parried(-1, null, fine);
    assert.equal(events.length, 1);
    assert.equal(events[0].weakMagnitude > 0.6, fine);
    g.input.haptics.play('click', 2);
    assert.ok(g.input.haptics.tail);
    if (fine) press(9);
    else {
      device = null;
      run();
    }
    assert.equal(stops, 1);
    assert.ok(!g.input.haptics.tail);
    run(11);
    assert.equal(events.length, 2);
  }
});

test('受击只有实际扣血才有一次低震，免伤期间不补震', () => {
  room();
  press(2);
  g.god = true;
  p.hurt(10, -1, null, true);
  assert.equal(events.length, 0);
  g.god = false;
  p.hurt(10, -1, null, true);
  assert.equal(events.length, 1);
  assert.ok(events[0].strongMagnitude > events[0].weakMagnitude);
  p.hurt(10, -1, null, true);
  assert.equal(events.length, 1);
});

test('化蝶只在穿过目标和合鞘时振动，前两记轻，第三记重，结算最重', () => {
  room([['brute', 287]]);
  g.combat.focus = 99;
  press(3);
  assert.equal(events.length, 0);
  assert.equal(g.combat.ultimate, null);
  g.combat.focus = 100;
  frame = 0;
  press(3);
  const move = g.combat.ultimate;
  assert.ok(move);
  const instants = [...move.trails.map((x) => x.at), TUNE.ultimate.click];
  run(177);
  assert.equal(events.length, 4);
  for (let i = 0; i < 4; i++) {
    const e = events[i];
    assert.ok(Math.abs(e.frame / 60 - instants[i]) < 0.024);
    assert.ok(e.duration > 0 && e.duration <= 150);
    if (i) assert.ok(e.strongMagnitude > events[i - 1].strongMagnitude);
  }
  assert.equal(g.combat.ultimate, null);
});

test('损坏的按键不会让最后半寸卡在等待松键，也不能代替玩家选择', () => {
  room();
  g.flow.start('half');
  run(75);
  const q = g.rules.find((r) => r.halfway);
  assert.ok(q?.free && q.on && p.ctl);
  for (let i = 0; i < 80; i++) {
    set(0, i % 2);
    run();
  }
  assert.ok(q.free && q.on && p.ctl && !g.hintNow);
  press(7);
  assert.equal(q.on, false);
});

test('未提供震动、浏览器拒绝、异常断连与单马达兼容路径不阻塞战斗', async () => {
  const h = new Haptics({ preferences: {}, device: 'pad', controller: {} });
  assert.equal(h.play('dash'), false);
  const d = h.input.controller;
  d.vibrationActuator = {
    playEffect() {
      throw new DOMException('denied');
    },
  };
  assert.equal(h.play('precise'), false);
  d.vibrationActuator = {
    playEffect() {
      return Promise.reject(new Error('unavailable'));
    },
  };
  h.reconnect();
  h.play('click', 3);
  await Promise.resolve();
  assert.ok(h.failed && !h.tail);
  h.reconnect();
  const calls = [];
  d.vibrationActuator = {
    effects: ['trigger-rumble'],
    playEffect() {
      assert.fail('unsupported effect');
    },
  };
  d.hapticActuators = [{ pulse: (...a) => calls.push(a) }];
  assert.ok(h.play('dash'));
  assert.equal(calls.length, 1);
  h.input.device = 'keys';
  assert.equal(h.play('click'), false);
  h.input.device = 'pad';
  h.input.unfocused = true;
  assert.equal(h.play('click'), false);
  h.stop();
  assert.deepEqual(calls.pop(), [0, 0]);
});

test('失焦、换键盘和重连都取消待发余震，过期的拒绝不会关掉新手柄', async (t) => {
  const listeners = {};
  t.mock.method(globalThis, 'addEventListener', (k, f) => {
    listeners[k] = f;
  });
  const input = new Input(() => {});
  device = makePad();
  input.poll();
  input.usePad();
  const h = input.haptics;
  let fail;
  device.vibrationActuator.playEffect = () =>
    new Promise((_, reject) => {
      fail = reject;
    });
  h.play('click', 1);
  listeners.blur();
  assert.ok(!h.tail && !h.play('click', 1));
  listeners.focus();
  h.play('click', 1);
  listeners.keydown({ code: 'KeyD', preventDefault() {} });
  assert.ok(!h.tail && input.device === 'keys');
  input.usePad();
  h.play('click', 1);
  listeners.gamepaddisconnected({ gamepad: device });
  assert.ok(!h.tail && !input.controller);
  device = makePad();
  input.poll();
  input.usePad();
  fail(new Error('old device'));
  await Promise.resolve();
  assert.ok(h.available && h.play('click', 2));
});

test('浏览器不允许访问手柄时仍可用键盘和暂停菜单', (t) => {
  t.mock.method(navigator, 'getGamepads', () => {
    throw new DOMException('disabled', 'SecurityError');
  });
  assert.equal(connectedPad(), null);
  const input = new Input(() => {});
  input.h.r = 1;
  input.poll();
  assert.ok(!input.controller && input.device === 'keys' && input.x === 1);
});
