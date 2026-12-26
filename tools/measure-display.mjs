// Run against tools/build.mjs --serve, in fresh contexts with /at's in-memory
// save. Setting PLAYWRIGHT_MODULE and CHROMIUM_PATH allows an existing install.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:' + (Number(process.argv[2]) || 5367);
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
});
const errors = [];

async function measure(fn, options) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, ...options });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()]);
  });
  await page.route('**/*', (r) =>
    new URL(r.request().url()).origin === origin ? r.continue() : r.abort(),
  );
  await page.addInitScript(() => {
    // The same random sequence and exact refresh timestamps in both builds.
    let s = 20261224;
    Math.random = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const queue = new Map();
    let id = 0, time = 100000;
    window.requestAnimationFrame = (f) => {
      queue.set(++id, f);
      return id;
    };
    window.cancelAnimationFrame = (handle) => queue.delete(handle);
    window.run = (frames, hz = 120) => {
      for (let i = 0; i < frames; i++) {
        time += 1000 / hz;
        const callbacks = [...queue.values()];
        queue.clear();
        for (const f of callbacks) f(time);
      }
      return queue.size;
    };
  });
  await page.goto(origin + '/at?qiao@1000');
  await page.waitForFunction(() => window.__g?.mode === 'title', null, { polling: 50, timeout: 60000 });
  await page.evaluate(() => (__g.snd.muted = true));
  const result = await page.evaluate(fn);
  await page.close();
  return result;
}

// This part counts render requests. It intentionally submits no draws.
async function timing() {
  const g = __g;
  let calls;
  for (const [obj, key] of [[g, 'render'], [g, 'world'], [g.input, 'poll'], [g.pace, 'step']]) {
    const fn = obj[key];
    obj[key] = function (...args) {
      calls[key]++;
      if (key !== 'render') return fn.apply(this, args);
    };
  }
  function count(n, hz = 120) {
    calls = { render: 0, world: 0, poll: 0, step: 0 };
    const t = g.t, acc = g.acc;
    const pending = run(n, hz);
    return { ...calls, pending, seconds: g.t - t, remainder: g.acc - acc, quality: g.r.quality };
  }
  count(2);
  const title = count(240);
  g.menu.close();
  const d = g.flow.destination('go');
  await g.chapterArt.prepare(d);
  g.flow.withArt(d, () => g.flow.start('go'));
  g.god = true;
  count(1);
  g.input.h.r = true;
  const active = count(240);
  g.input.h.r = false;
  g.flow.pause();
  const paused = count(240);
  const hide = (value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  hide(true);
  const hidden = count(120);
  hide(false);
  count(1);
  g.menu.btns.find((b) => b.dataset.a === 'r').click();
  count(1);
  const normal = count(120, 60);
  g.load(d.id, { x: 1000, y: 0 });
  g.player.ctl = true;
  count(1200);
  const idle = count(240);
  return { title, active, paused, hidden, normal, idle };
}

// Here the renderer and shaders actually run. Hash the RGBA output before
// returning control to the compositor (preserveDrawingBuffer is false).
async function webgl() {
  const g = __g, r = g.r, gl = r.gl, out = {};
  g.held = true;
  const resize = (width, height) => r.resize({ width, height, dpr: 1 });
  let bufferBytes, subBytes, copies, draws;
  for (const key of ['bufferData', 'bufferSubData', 'blitFramebuffer', 'drawArrays']) {
    const fn = gl[key];
    gl[key] = function (...a) {
      if (key === 'bufferData') bufferBytes += typeof a[1] === 'number' ? a[1] : a[1].byteLength;
      if (key === 'bufferSubData') subBytes += (a[4] || a[2].length) * a[2].BYTES_PER_ELEMENT;
      if (key === 'blitFramebuffer') copies++;
      if (key === 'drawArrays') draws++;
      return fn.apply(this, a);
    };
  }
  const snap = async (name) => {
    bufferBytes = subBytes = copies = draws = 0;
    g.render(1 / 60);
    const a = new Uint8Array(r.W * r.H * 4);
    gl.readPixels(0, 0, r.W, r.H, gl.RGBA, gl.UNSIGNED_BYTE, a);
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', a)))
      .map((x) => x.toString(16).padStart(2, '0')).join('');
    if (gl.getError() || gl.isContextLost()) throw Error('WebGL ' + name);
    out[name] = { width: r.W, height: r.H, samples: r.samples, bufferBytes, subBytes, copies, draws, hash };
  };
  await snap('title');
  g.menu.close();
  const d = g.flow.destination('go');
  await g.chapterArt.prepare(d);
  g.flow.withArt(d, () => g.flow.start('go'));
  g.t = g.acc = 0;
  g.ts = 1;
  g.god = true;
  for (let i = 0; i < 6; i++) g.update(1 / 60);
  await snap('road');
  resize(3840, 2160);
  await snap('4k');
  resize(2560, 1600);
  const e = g.spawn({ k: 'brute', x: g.player.x + 180, y: g.player.y, f: -1 }, true);
  e.hp = e.maxHp = 1000;
  e.awake = true;
  g.combat.restore({ butterfly: true });
  g.combat.focus = 100;
  g.key('ult');
  if (!g.combat.ultimate) throw Error('化蝶未启动');
  let frame = 0;
  for (const target of [21, 92, 118, 137]) {
    while (frame < target) {
      g.update(1 / 60);
      frame++;
    }
    await snap('U' + target);
  }
  resize(1280, 720);
  await snap('msaa');
  return out;
}

async function textures() {
  const g = __g, r = g.r, out = {};
  g.held = true;
  const read = (name) => {
    const plates = Object.values(r.tex);
    let bytes = 0;
    for (const plate of plates) {
      if (!r.gl.isTexture(plate.tex)) throw Error('失效纹理 ' + name);
      let { w, h } = plate;
      for (;;) {
        bytes += w * h * 4;
        if (w === 1 && h === 1) break;
        w = Math.max(1, w >> 1);
        h = Math.max(1, h >> 1);
      }
    }
    if (r.gl.getError() || r.gl.isContextLost()) throw Error('WebGL ' + name);
    out[name] = { count: plates.length, mib: +(bytes / 1048576).toFixed(2) };
  };
  const enter = async (choice) => {
    const d = g.flow.destination(choice);
    await g.chapterArt.prepare(d);
    g.flow.withArt(d, () => {
      g.mode = 'play';
      g.load(d.id);
      g.player.ctl = true;
    });
    g.render(0);
    read(d.id);
  };
  read('title');
  await enter('learn');
  await enter('new');
  g.flow.learnt();
  for (let i = 0; i < 80; i++) g.update(1 / 60);
  await Promise.all(g.chapterArt.work.values());
  if (g.dream.id !== 'yard') throw Error('未到庭院');
  g.render(0);
  read('yard');
  await enter('2');
  await enter('6');
  g.book.end = 'k';
  g.flow.home();
  g.render(0);
  read('return-title');
  await enter('3');
  return out;
}

try {
  const report = {
    timing: await measure(timing),
    webgl: await measure(webgl, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }),
    textures: await measure(textures),
  };
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
