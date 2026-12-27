// 现场演的过场「满城灯亮」：整幕画得完，字幕和台本一字不差；跳过、中途退出、机器放不了，桥都在，话都不丢。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { boot, ROOT } from '../tools/headless.mjs';
import words from '../src/dreams/four/words.js';
import { LAMP } from '../src/dreams/four/lamp.js';

const G = await boot(),
  { g, bot, store } = G,
  p = g.player,
  L = words.said.lamp,
  N = LAMP.times.length;
g.render = () => {};

// the real files, and a decoder that only counts
const old = globalThis.fetch;
let asked = [],
  missing = null;
globalThis.fetch = async (u) => {
  if (!String(u).startsWith('assets/live/')) return old(u);
  asked.push(u);
  if (missing && String(u).includes(missing)) return { ok: false };
  const f = await readFile(path.join(ROOT, u));
  return { ok: true, blob: async () => ({ name: u, arrayBuffer: async () => new Uint8Array(f).buffer }) };
};
let open = 0,
  most = 0;
class Decoder {
  static async isConfigSupported(c) {
    return { supported: c.codec.startsWith('avc1.') };
  }
  constructor(o) {
    this.o = o;
    this.state = 'unconfigured';
  }
  configure() {
    this.state = 'configured';
    this.key = true;
  }
  reset() {
    this.run = (this.run || 0) + 1;
  }
  decode(c) {
    assert.ok(!this.key || c.type === 'key', '从关键帧开始');
    this.key = false;
    const run = this.run;
    setTimeout(() => {
      if (run !== this.run || this.state === 'closed') return;
      most = Math.max(most, ++open);
      this.o.output({ t: c.timestamp, close: () => open-- });
    }, 0);
  }
  close() {
    this.state = 'closed';
  }
}
globalThis.VideoDecoder = Decoder;
globalThis.EncodedVideoChunk = class {
  constructor(o) {
    Object.assign(this, o);
  }
};
const breathe = () => new Promise((r) => setTimeout(r, 0));

let said = [],
  caps = [];
const line = g.talk.line;
g.talk.line = function (who, s, foe) {
  said.push(s);
  return line.call(this, who, s, foe);
};
const append = g.film.el.append;
g.film.el.append = function (...e) {
  for (const q of e) if (String(q.className).includes('cap')) caps.push(q.innerHTML.replace(/<[^>]*>/g, ''));
  return append.apply(this, e);
};
const told = () => g.save.told('four.lamp'),
  deck = () => g.level.plats.some((q) => q.x0 <= 16500 && q.x1 >= 17200 && !q.off);
async function begin({ keep = false, fast = false } = {}) {
  if (!keep) {
    g.save.game = {};
    delete store['guiqiao.v1'];
  }
  bot.play(null, 'four');
  g.fast = fast;
  g.god = false;
  said = [];
  caps = [];
  asked = [];
  g.input.h = {};
  g.load('four', { x: 16150, y: 0 });
  p.ctl = true;
  bot.set(0, 0);
}
async function go(sec, stop) {
  for (let i = 0; i < sec * 60; i++) {
    g.tick(1 / 60);
    if (i % 4 === 0) await breathe();
    if (stop && stop()) return true;
  }
  return false;
}
const film = () => g.mode === 'film';

test('整幕演完：字幕一字不差，桥铺好，剩下的话在桥边接着说', async () => {
  await begin();
  assert.ok(await go(12, film), '没演起来');
  assert.ok(!deck());
  const T = g.film.vid;
  assert.ok(await go(40, () => !film()), '没演完');
  assert.ok(T.error === null, String(T.error));
  assert.deepEqual(
    caps,
    L.slice(0, N).map((l) => l[1].replaceAll('|', '')),
  );
  assert.equal(told(), N);
  await go(0.2);
  assert.ok(deck());
  assert.ok(await go(40, () => told() === -1));
  assert.deepEqual(
    said,
    L.slice(N).map((l) => l[1]),
  );
  assert.ok(p.ctl && !g.film.set, '台子拆了，人能走');
  assert.equal(open, 0, '解开的画面都还回去了');
  assert.ok(most <= 40, String(most));
});

test('按住 Enter 跳过：桥在，这一段的话也不再说', async () => {
  await begin();
  await go(12, film);
  await go(3);
  g.input.h = { ok: 1 };
  assert.ok(await go(1.2, () => !film()));
  assert.ok(await go(2, () => told() === -1));
  await go(1);
  assert.ok(deck() && p.ctl);
  assert.equal(said.length, 0);
  await begin({ keep: true });
  await go(3);
  assert.ok(deck() && !film() && asked.length === 0);
});

test('演到一半退出：回来从头演；演完、话没说完就走：回来只说剩下的', async () => {
  await begin();
  await go(12, film);
  await go(10);
  const T = g.film.vid;
  g.film.on = null; // the page is closed
  await begin({ keep: true });
  assert.ok(T.gone, '旧台子拆了');
  assert.ok(await go(12, film), '没有重演');
  await go(40, () => !film());
  await go(2, () => said.length > 0);
  await begin({ keep: true });
  assert.ok(await go(40, () => told() === -1));
  assert.ok(deck());
  assert.deepEqual(
    said,
    L.slice(N).map((l) => l[1]),
  );
  assert.equal(asked.length, 0);
});

for (const [why, on, off] of [
  ['少一个文件', () => (missing = 'zhuHover'), () => (missing = null)],
  ['浏览器不会解码', () => (globalThis.VideoDecoder = undefined), () => (globalThis.VideoDecoder = Decoder)],
])
  test(`放不了（${why}）：就在路上演，一句不少`, async () => {
    on();
    await begin();
    assert.ok(await go(70, () => told() === -1));
    off();
    assert.equal(caps.length, 0);
    assert.deepEqual(
      said,
      L.map((l) => l[1]),
    );
    assert.ok(deck());
  });

test('不听故事的自动玩家：什么也不取', async () => {
  await begin({ fast: true });
  bot.set(1, 0);
  assert.ok(await go(14, () => p.x > 17300));
  assert.equal(asked.length, 0);
  g.fast = false;
});

test('慢机器：画得少，时间不慢，声音跟得上', async () => {
  await begin();
  await go(12, film);
  const T = g.film.vid;
  T.draw = () => {};
  const t0 = T.currentTime,
    now = performance.now;
  let clock = now.call(performance);
  performance.now = () => clock;
  T.was = clock;
  for (let i = 0; i < 20; i++) {
    clock += 200; // five pictures a second
    g.tick(0.05);
  }
  performance.now = now;
  assert.ok(Math.abs(T.currentTime - t0 - 4) < 0.1, String(T.currentTime - t0));
  g.film.end(true);
});

test('手柄 View 长按可略过灯城，短按仍留在影片中', async () => {
  await begin();
  assert.ok(await go(12, film));
  const original = navigator.getGamepads;
  const poll = g.input.poll;
  const pad = { axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })), connected: true };
  try {
    navigator.getGamepads = () => [pad];
    delete g.input.poll;
    pad.buttons[8].pressed = true;
    await go(0.3);
    assert.ok(film() && g.film.skip.innerHTML.includes('View'));
    pad.buttons[8].pressed = false;
    await go(0.5);
    assert.ok(film());
    pad.buttons[8].pressed = true;
    assert.ok(await go(1.2, () => !film()));
    pad.buttons[8].pressed = false;
    await go(2);
    assert.ok(deck() && p.ctl && !g.film.set);
  } finally {
    g.input.poll = poll;
    navigator.getGamepads = original;
  }
});
