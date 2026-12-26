import assert from 'node:assert/strict';
import test from 'node:test';
import { boot } from '../tools/headless.mjs';
import { Display } from '../src/display.js';
import { BEFORE, REST, ORDER } from '../src/dreams/index.js';
import { bankTextures } from '../src/dreams/haoliang/scene.js';
import { courtTextures } from '../src/drawings/grove.js';
import { paintingsFor } from '../src/paintings.js';
import { CLASSIC, CLEAR } from '../src/detail.js';

const { g: original } = await boot();
async function game() {
  const g = new original.constructor(document.createElement('canvas'), original.r.detail);
  g.held = g.snd.muted = true;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(g.mode, 'title');
  await g.paintings();
  return g;
}

// Supply the browser's callbacks by hand, including refresh rates the test
// machine cannot display. Count polls and keep the game's 1/120 s accumulator.
async function clock(t) {
  const g = await game();
  const events = {}, pending = new Map();
  let id = 0, now = 0;
  t.mock.method(globalThis, 'requestAnimationFrame', (fn) => {
    pending.set(id, fn);
    return id++;
  });
  globalThis.cancelAnimationFrame = (handle) => pending.delete(handle);
  t.after(() => delete globalThis.cancelAnimationFrame);
  t.mock.method(document, 'addEventListener', (name, fn) => (events[name] = fn));
  t.mock.method(globalThis, 'addEventListener', (name, fn) => (events[name] = fn));
  g.display = new Display(g);
  g.fast = false;
  const draws = [], steps = [], polls = [];
  g.render = (dt) => draws.push(dt);
  g.world = (dt) => steps.push(dt);
  g.input.poll = () => polls.push(now);
  g.held = false;
  const play = () => {
    g.menu.close();
    g.load('four');
    g.mode = 'play';
    g.player.ctl = true;
    g.player.ground = true;
    g.free = () => true;
  };
  const run = (frames, hz = 120) => {
    for (let i = 0; i < frames; i++) {
      now += 1000 / hz;
      assert.ok(pending.size <= 1, '并行帧循环');
      const work = [...pending.values()];
      pending.clear();
      for (const f of work) f(now);
    }
  };
  const visibility = (hidden) => {
    document.hidden = hidden;
    events.visibilitychange();
  };
  return { g, play, events, pending, draws, steps, polls, run, visibility };
}

test('不同刷新率下整帧最多六十次，战斗输入照常轮询，物理仍用 1/120 秒', async (t) => {
  const { g, play, draws, steps, polls, run } = await clock(t);
  play();
  g.input.x = 1;
  for (const hz of [30, 50, 60, 90, 120, 144, 165, 240]) {
    g.display.reset();
    run(1, hz);
    g.acc = 0;
    draws.length = steps.length = polls.length = 0;
    run(2 * hz, hz);
    assert.equal(draws.length, Math.min(60, hz) * 2, hz + 'Hz');
    assert.equal(polls.length, 2 * hz);
    assert.ok(steps.every((dt) => dt === 1 / 120));
    assert.ok(Math.abs(steps.length / 120 + g.acc - 2) < 1e-8);
    assert.ok(Math.abs(draws.reduce((a, b) => a + b, 0) - 2) < 1e-8);
  }
});

test('标题肖像不模拟第一关，减少动态效果只画一次，离场恢复动画', async (t) => {
  const { g, run, draws, steps } = await clock(t);
  run(240);
  assert.equal(draws.length, 60);
  assert.equal(steps.length, 0);
  g.ui.titleScreen.reduced = true;
  g.display.redraw();
  run(240);
  assert.equal(draws.length, 61);
  g.ui.titleScreen.depart();
  run(60);
  assert.equal(draws.length, 91);
  assert.equal(steps.length, 0);
  g.mode = 'play';
  Object.assign(g, { slow: 1, freeze: 0.07, ts: 0.28, acc: 0.007 });
  g.flow.home();
  assert.deepEqual([g.slow, g.freeze, g.ts, g.acc], [0, 0, 1, 0]);
  g.book.end = 'k';
  g.flow.home();
  run(120);
  assert.ok(steps.length > 100, '通关后的桥面仍是实时场景');
});

test('暂停时键鼠菜单停止请求帧，调整窗口和 Q 各补一帧，接入手柄可继续', async (t) => {
  const { g, play, run, events, pending, draws, steps, polls } = await clock(t);
  play();
  run(20);
  const still = g.t;
  g.flow.pause();
  draws.length = steps.length = polls.length = 0;
  run(240);
  assert.equal(draws.length + steps.length + polls.length + pending.size, 0);
  g.r.setDetail(CLASSIC);
  run(30);
  g.r.resize({ width: 720, height: 400, dpr: 1 });
  run(30);
  assert.deepEqual(draws, [0, 0]);
  assert.equal(pending.size, 0);
  assert.equal(g.t, still);
  t.mock.method(navigator, 'getGamepads', () => [{ connected: true }]);
  events.gamepadconnected();
  run(120);
  assert.equal(polls.length, 30);
  assert.equal(draws.length, 2);
  for (const button of g.menu.btns) button.click = button.onclick;
  g.input.poll = () => g.menu.key('jump', 'pad');
  for (let i = 0; i < 4 && g.mode === 'pause'; i++) run(1);
  assert.equal(g.mode, 'play');
  assert.equal(g.t, still);
  run(4);
  assert.ok(g.t > still && g.t - still < 0.04);
});

test('后台和工具接管不轮询，恢复不补算，已有音频上下文成对挂起与恢复', async (t) => {
  const { g, play, run, pending, draws, steps, polls, visibility } = await clock(t);
  play();
  run(40);
  const still = g.t, audio = [];
  g.snd.ctx = {
    state: 'running',
    async suspend() { audio.push('suspend'); },
    async resume() { audio.push('resume'); },
  };
  visibility(true);
  draws.length = steps.length = polls.length = 0;
  run(120, 1);
  assert.equal(draws.length + steps.length + polls.length + pending.size, 0);
  visibility(false);
  assert.deepEqual(audio, ['suspend', 'resume']);
  g.snd.ctx = null;
  run(1);
  assert.equal(g.t, still);
  assert.deepEqual(draws, [0]);
  g.held = true;
  visibility(true);
  visibility(false);
  run(8);
  assert.equal(pending.size, 0);
  assert.equal(g.t, still);
  g.held = false;
  run(1);
  assert.equal(g.t, still);
  run(1, 1);
  assert.ok(Math.abs(g.t - still - 0.05) < 1e-8);
});

test('安全静立才降绘制频率，物理继续，Pace 不误降画质，输入和危险立即唤醒', async (t) => {
  const { g, play, run, draws, steps } = await clock(t);
  play();
  run(9 * 120);
  draws.length = steps.length = 0;
  const measured = g.pace.t;
  run(5 * 120);
  assert.equal(draws.length, 150);
  assert.ok(Math.abs(steps.length - 600) <= 1);
  assert.equal(g.pace.t, measured);
  assert.equal(g.r.quality, 1);
  g.input.x = 1;
  run(1);
  assert.equal(draws.length, 151);
  g.input.x = 0;
  run(9 * 120);
  assert.equal(g.display.rate, 30);
  g.free = () => false;
  run(1);
  assert.equal(g.display.rate, 60);
});

test('高清大屏直接落到场景纹理，四重采样仍做解析，回新标题释放离屏目标', async () => {
  const g = await game();
  const r = g.r, gl = r.gl, uploaded = [], released = [];
  let copies = 0;
  gl.blitFramebuffer = () => copies++;
  gl.bufferData = (_, view) => uploaded.push(view);
  gl.deleteFramebuffer = (f) => released.push(f);
  r.setDetail(CLEAR, { width: 1920, height: 1080, dpr: 2 });
  assert.equal(r.bg, null);
  g.load('qiao');
  g.mode = 'play';
  g.render(1 / 60);
  assert.equal(r.ms, null);
  assert.ok(r.sc.tex && r.bg.tex && r.sc.tex !== r.bg.tex);
  assert.equal(copies, 0);
  assert.ok(uploaded.length > 0);
  assert.ok(uploaded.every((v) => ArrayBuffer.isView(v) && v.byteLength <= v.buffer.byteLength));
  assert.ok(uploaded.some((v) => v.byteLength < v.buffer.byteLength));
  const large = [r.bg, r.sc, ...r.bl].map((t) => t.fbo);
  r.resize({ width: 1280, height: 720, dpr: 1 });
  assert.deepEqual(released, large);
  g.render(1 / 60);
  assert.equal(copies, 1);
  assert.ok(r.ms.rb);
  const small = [r.bg, r.ms, r.sc, ...r.bl].map((t) => t.fbo);
  g.flow.home();
  assert.deepEqual(released, [...large, ...small]);
  assert.equal(r.bg, null);
});

test('庭院冷启动只取共用图，回访序幕和终章补齐，闭幕后桥头不卸载', async () => {
  const g = await game();
  const art = g.chapterArt, r = g.r, paper = ORDER.at(-1);
  art.full = false;
  art.keep(null, false);
  const loaded = (keys) => keys.every((key) => r.tex[key]);
  const enter = async (d, ended = false) => {
    await art.prepare(d);
    art.keep(d, ended);
    assert.ok(loaded(paintingsFor(d)), d.id);
    assert.ok(art.has(d), d.id);
  };
  await enter(REST);
  assert.ok(loaded([...courtTextures, 'hl:thread']));
  assert.ok(!r.tex['haoliang/dawn']);
  const tree = r.tex['haoliang/chun'];
  await enter(BEFORE);
  assert.ok(loaded(bankTextures));
  assert.equal(r.tex['haoliang/chun'], tree);
  assert.ok(!r.tex.far_court);
  const dawn = r.tex['haoliang/dawn'];
  await enter(ORDER[2]);
  assert.ok(bankTextures.every((key) => !r.tex[key]));
  await enter(paper);
  assert.ok(loaded(bankTextures));
  assert.notEqual(r.tex['haoliang/dawn'], dawn);
  const newDawn = r.tex['haoliang/dawn'];
  art.keep(null, true);
  await enter(ORDER[3], true);
  art.keep(null, true);
  assert.equal(r.tex['haoliang/dawn'], newDawn);
  assert.ok(loaded(bankTextures));
});

test('进庭院时终章尚在预载，两个加载器都引用的贴图不会中途删除', async () => {
  const g = await game();
  const art = g.chapterArt, r = g.r, paper = ORDER.at(-1);
  art.full = false;
  art.keep(null, false);
  await art.prepare(REST);
  const gate = Promise.withResolvers();
  const prepared = Promise.withResolvers();
  const waiting = art.prepare({
    ...paper,
    async art(renderer) {
      await paper.art(renderer);
      prepared.resolve();
      await gate.promise;
    },
  });
  await prepared.promise;
  const dawn = r.tex['haoliang/dawn'];
  assert.ok(dawn);
  art.keep(REST, false);
  assert.equal(r.tex['haoliang/dawn'], dawn);
  assert.ok(courtTextures.every((key) => r.tex[key]));
  gate.resolve();
  await waiting;
  art.keep(paper, false);
  assert.ok([...bankTextures, ...paintingsFor(paper)].every((key) => r.tex[key]));
  assert.equal(r.tex['haoliang/dawn'], dawn);
  assert.ok(!r.tex.court_floor);
});
