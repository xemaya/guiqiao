import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot } from '../tools/headless.mjs';
import { Renderer } from '../src/render.js';
import learn from '../src/dreams/learn/level.js';
import { paintCourt } from '../src/drawings/grove.js';
import { PAINTINGS } from '../src/paintings.js';
import { HaoliangArt, HaoliangScenery, haoliangLevel, haoliangLook, loadHaoliang } from '../src/dreams/haoliang/scene.js';
import { artKeys, pieces, landscape, furniture, foreground, sizes, anchors, stops } from '../src/dreams/haoliang/layout.js';

test('序幕包 · 逐一核对 WebP 原寸、透明层和图集边界', () => {
  for (const [name, dims] of Object.entries(sizes)) {
    const data = readFileSync(new URL('../assets/art/haoliang/' + name + '.webp', import.meta.url));
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    const tag = data.toString('ascii', 12, 16);
    if (name === 'dawn') {
      assert.equal(tag, 'VP8 ');
      assert.deepEqual([data.readUInt16LE(26), data.readUInt16LE(28)], dims);
    } else {
      assert.equal(tag, 'VP8X');
      assert.ok(data[20] & 16, name + ' 丢失透明通道');
      assert.deepEqual([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1], dims);
    }
  }
  for (const { texture, uv: [l, b, r, t] } of Object.values(pieces)) {
    assert.ok(artKeys.includes(texture));
    assert.ok(l >= 0 && l < r && r <= 1 && b >= 0 && b < t && t <= 1);
  }
  for (const a of [...landscape, ...foreground, ...furniture]) assert.ok(pieces[a.kind], a.kind);
  assert.ok(!PAINTINGS.some((name) => artKeys.includes(name)), '未接序幕时原版不用加载新图');
  assert.equal(readFileSync(new URL('../assets/font/haoliang.woff2', import.meta.url)).toString('ascii', 0, 4), 'wOF2');
});

function stage(cam = { x: 0, y: 116, zoom: 1, roll: 0 }) {
  const calls = [];
  const r = {
    cam, halfW: 668, halfH: 376, camP: Renderer.prototype.camP, gl: { disable() {}, enable() {} },
    tex: { 'haoliang/dawn': {} }, P: {}, full() {}, mist() {}, sprite: (...args) => calls.push(args),
  };
  return { r, calls };
}

test('桥脚 · 远景、取刀特写和跳跃时，视差层贴着投影后的水线', () => {
  const scene = new HaoliangScenery(haoliangLevel());
  for (const [cy, zoom] of [[116, 1], [86, 2.45], [348, .82], [160, 1.12]]) {
    const { r, calls } = stage({ x: 0, y: cy, zoom, roll: 0 });
    const env = scene.env(0);
    for (const part of landscape.filter((o) => o.kind === 'bridge')) {
      scene.paint(r, env, part);
      const [, , y] = calls.pop();
      const [, cameraY, z] = r.camP(part.p);
      const projected = (y + env.water - part.y - cameraY) * z;
      assert.ok(Math.abs(projected - (env.water - cy) * zoom) < 1e-6);
    }
  }
});

test('断戈卫之后 · 月洞门只出现一次，右墙一直延伸到镜头外，庭院两头也不露底', () => {
  const level = learn();
  const scene = new HaoliangScenery(level, level.haoliang);
  const wall = scene.landscape.find((o) => o.kind === 'courtyard');
  for (const [x, zoom] of [[11200, 1.1], [12000, 1], [12411, 1], [12480, .82], [-32, 1], [387, 1]]) {
    const yard = x < 1000;
    for (const halfW of [564, 668, 902, 1337]) {
      const { r, calls } = stage({ x, y: 116, zoom, roll: 0 });
      r.halfW = halfW;
      if (yard) {
        paintCourt(r);
        const [, left, , width, , depth] = calls.find(([name]) => name === 'far_court');
        const [skyX, , skyZoom] = r.camP(depth);
        assert.ok(left < skyX - halfW / skyZoom && left + width > skyX + halfW / skyZoom, '墙头露黑 ' + halfW);
        assert.ok(Math.abs(left + width * .794 - 390) < 1e-6);
      } else scene.paint(r, scene.env(x), wall);
      const tiles = calls.filter(([name, , , , , , o]) => name === 'haoliang/courtyard' && !o.alpha)
        .sort((a, b) => a[1] - b[1]);
      // Only one tile may contain the opening (source pixels 1360–1715).
      const gates = tiles.filter(([, , , , , , o]) => o.uv[2] * 2172 > 1360 && o.uv[0] * 2172 < 1715);
      assert.equal(gates.length, 1);
      const [, gx, gy, gw, gh, p, style] = gates[0];
      const [cx, , z] = r.camP(p);
      const centre = gx + (1540 / 2172 - style.uv[0]) * gw / (style.uv[2] - style.uv[0]);
      const expected = yard ? -340 + (1540 - 112) * .75 : wall.x + (1540 / 2172 - .5) * wall.width;
      assert.ok(Math.abs(centre - expected) < 1e-6);
      let edge = tiles[0][1];
      if (yard) assert.ok(edge <= cx - halfW / z);
      for (const [, left, y, width, h, rate] of tiles) {
        assert.ok(Math.abs(left - edge) < 1e-6);
        assert.deepEqual([y, h, rate], [gy, gh, p]);
        edge = left + width;
      }
      assert.ok(edge > cx + halfW / z, '露出墙尾 ' + [x, zoom, halfW]);
    }
  }
});

test('陈设 · 拾取、碑字、六道金纹与金线独立，重进关卡不串状态', () => {
  const a = new HaoliangScenery(haoliangLevel()), b = new HaoliangScenery(haoliangLevel());
  const { r, calls } = stage();
  const render = () => {
    calls.length = 0;
    a.back(r, a.env(0));
    a.fore(r, a.env(0));
  };
  const count = (n) => calls.filter(([k]) => k === n).length;
  const letter = () => calls.some((c) => c[6]?.uv === pieces.letter.uv);
  render();
  assert.equal(count('hl:濠'), 1);
  assert.equal(count('haoliang/sword'), 1);
  assert.equal(count('hl:band'), 6);
  assert.ok(letter());
  for (const n of [7, 6, 4, 1, 0, -1]) {
    a.state.seals = n;
    render();
    const expect = Math.min(6, Math.max(n, 0));
    assert.equal(count('hl:band'), expect);
    assert.equal(count('hl:thread'), expect * 2); // tree and court
  }
  Object.assign(a.state, { seals: 4, swordTaken: true, inscription: '梁', foreground: false });
  render();
  assert.equal(count('hl:濠'), 0);
  assert.equal(count('hl:梁'), 1);
  assert.equal(count('haoliang/sword') + count('hl:band') + count('haoliang/plumes'), 0);
  assert.equal(count('hl:thread'), 8);
  assert.ok(letter());
  a.state.letterTaken = true;
  render();
  assert.ok(!letter());
  assert.equal(b.seals, 6);
  assert.equal(b.state.swordTaken, false);
});

test('浅滩 · 移动整组锚点不改变站立高度，陈设不创建碰撞', () => {
  const level = haoliangLevel({ haoliang: { origin: 144 } });
  for (const [, x] of stops) assert.equal(level.floorAt(x + 144, 0), 0);
  for (const [x] of Object.values(anchors)) assert.equal(level.floorAt(x + 144, 0), 0);
  const s = new HaoliangScenery(level, level.haoliang);
  const { r, calls } = stage();
  s.back(r, s.env(0));
  const [, x, , width] = calls.find(([name]) => name === 'haoliang/sword');
  assert.equal(x + width / 2, anchors.sword[0] + 144);
  assert.ok(level.plats.every((p) => p.hide));
});

test('接入 · 借用独立测试进程的学步入口，进场、重载、退出均经真实 Game.load', async () => {
  const { g } = await boot();
  g.load('learn');
  const original = g.dream;
  // boot bundles its own in-memory dream table. The checked-in route is untouched.
  Object.assign(original, { lesson: null, beats: null, level: haoliangLevel, look: haoliangLook, uses: [HaoliangArt] });
  g.load('learn');
  const hook = g.rules.find((q) => q instanceof HaoliangArt);
  assert.equal(hook.ready, loadHaoliang(g.r));
  await hook.ready;
  assert.equal(g.scn, hook.scene);
  for (const key of [...artKeys, 'hl:濠', 'hl:梁', 'hl:thread', 'hl:band']) assert.ok(g.r.tex[key], key);
  for (const [, x, zoom = 1, y = 116] of stops) {
    Object.assign(g.cam, { x, y, zoom });
    g.painter.draw(1 / 60);
  }
  g.scn.state.swordTaken = true;
  g.load('learn');
  assert.equal(g.scn.state.swordTaken, false);
  assert.notEqual(g.scn, hook.scene);
  g.load('four');
  assert.ok(!(g.scn instanceof HaoliangScenery));
  g.painter.draw(1 / 60);
});
