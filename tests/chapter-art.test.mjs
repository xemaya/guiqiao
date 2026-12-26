import test from 'node:test';
import assert from 'node:assert/strict';
import { Renderer } from '../src/render.js';
import { Menu } from '../src/menu.js';
import { ChapterArt, FIRST, LAST, PAINTINGS, paintingsFor, titlePaintings } from '../src/paintings.js';
import { bankTextures, loadHaoliang } from '../src/dreams/haoliang/scene.js';
import { ART, BEFORE, REST, ORDER, dreamOf } from '../src/dreams/index.js';

test('按章取画 · 选章、庭院、借相与六章旧人有各自的图，通关标题可独立保留', async () => {
  const r = {
    tex: {},
    async load(names) {
      for (const n of names) this.tex[n] = true;
    },
    release(n) {
      delete this.tex[n];
    },
  };
  // Full preview preloads the bank separately through Game.more().
  assert.ok(ART.includes(loadHaoliang));
  const preview = new Set([...PAINTINGS, ...bankTextures]);
  const art = new ChapterArt(r);
  await r.load(FIRST);
  assert(FIRST.length < 20);
  for (const n of ['cast_ford', 'cast_last', 'insert_palm', 'cast_delta', 'cast_carve', 'cast_mirror'])
    assert(!FIRST.includes(n));
  for (const d of [BEFORE, REST, ...ORDER]) {
    const names = paintingsFor(d);
    assert.equal(new Set(names).size, names.length);
    for (const n of names) assert.ok(preview.has(n), d.id + ' ' + n);
    // Here the separate loads of the prologue layout and font are covered
    // by haoliang.test.mjs. Keep only the regular WebGL resources in this mock.
    const page = { id: d.id };
    await art.prepare(page);
    art.keep(page, false);
    assert(art.has(d));
    assert.deepEqual(new Set(Object.keys(r.tex)), new Set([...FIRST, ...names]));
  }
  for (const [id, expected] of Object.entries({
    yard: ['cast_carve', 'desk'],
    learn: ['cast_ford', 'ground_wood'],
    four: ['cast_boss', 'cast_festival'],
    ding: ['cast_ding', 'cast_carve', 'cast_valley', 'ground_jade'],
    ze: ['cast_barge', 'cast_delta', 'close/touch', 'ground_dock', 'ground_barge'],
    jing: ['cast_mirror', 'cast_boss', 'cast_carve', 'cast_delta', 'close/touch'],
    kun: ['cast_sky', 'cast_kite', 'sky_island', 'haoliang/sword', 'insert_tassel'],
    qiao: ['cast_bronze', 'ground_snow', 'close/farewell', 'haoliang/sword'],
    paper: ['cast_last', 'cast_boss', 'insert_palm', 'close/farewell', 'opening/grip', 'insert_tassel', 'opening/wing'],
  })) {
    for (const n of expected) assert.ok(paintingsFor(dreamOf(id)).includes(n), id + ' ' + n);
  }
  for (const d of [BEFORE, ...ORDER]) assert(paintingsFor(d).includes('close/wards'));
  assert(!paintingsFor(REST).includes('close/wards'));
  assert(!paintingsFor(dreamOf('ze')).includes('insert_tassel'));
  assert(!paintingsFor(dreamOf('jing')).includes('insert_bond'));
  for (const k of ['carve', 'sky', 'bronze', 'mirror', 'delta', 'valley'])
    assert(!paintingsFor({ id: 'paper' }).includes('cast_' + k), k);
  art.keep(null, 'k');
  assert.deepEqual(new Set(Object.keys(r.tex)), new Set(titlePaintings('k')));
  assert(r.tex.cast_last, '回到持痕标题仍要画 end.take');
  art.keep(null, 'l');
  assert.deepEqual(new Set(Object.keys(r.tex)), new Set(LAST));
  assert(!art.has(dreamOf('paper')));
});

test('图层载入 · 两路共享解码，关闭像素缓冲，失败可重取', async (t) => {
  const orig = globalThis.createImageBitmap;
  t.after(() => {
    if (orig === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = orig;
  });
  let active = 0,
    peak = 0,
    closed = 0,
    fail = true;
  const counts = {},
    freed = [];
  const r = Object.assign(Object.create(Renderer.prototype), {
    tex: {},
    pending: new Map(),
    decoding: 0,
    waiting: [],
    gl: { deleteTexture: (t) => freed.push(t) },
    upload: (img) => ({ tex: img.name }),
  });
  t.mock.method(globalThis, 'fetch', async (u) => {
    counts[u] = (counts[u] || 0) + 1;
    return { ok: true, blob: async () => ({ name: u }) };
  });
  globalThis.createImageBitmap = async ({ name }) => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setImmediate(resolve));
    active--;
    if (fail && name === 'torn') throw Error('decode');
    return { name, close: () => closed++ };
  };
  const names = Array.from({ length: 18 }, (_, i) => 'plate' + i),
    prog = [];
  await Promise.all([
    r.load(
      names,
      (n) => n,
      (p) => prog.push(p),
    ),
    r.load(names.slice().reverse(), (n) => n),
  ]);
  assert.equal(peak, 6);
  assert.equal(closed, 18);
  assert.equal(prog.at(-1), 1);
  assert.equal(r.pending.size, 0);
  assert.ok(Object.values(counts).every((c) => c === 1));
  const art = new ChapterArt(r),
    d = { id: 'ze', art: () => r.load(['torn'], (n) => n) };
  const first = art.prepare(d);
  assert.equal(first, art.prepare(d));
  await assert.rejects(first, /decode/);
  assert(!art.has(d));
  assert(!r.tex.torn);
  fail = false;
  await art.prepare(d);
  assert(art.has(d));
  assert.equal(counts.torn, 2);
  r.release('torn');
  r.release('torn');
  assert.deepEqual(freed, ['torn']);
  assert(!r.tex.torn);
  assert.equal(r.decoding, 0);
  assert.equal(r.pending.size, 0);
});

test('重试 · 切换按钮后，旧菜单的悬停和二次点击均失效', () => {
  const row = () => [{ classList: { toggle() {} }, dataset: { a: 'go' } }];
  const m = new Menu({ snd: { unlock() {} } });
  let hits = 0;
  const a = row(),
    b = row();
  m.open(a, () => hits++);
  a[0].onclick();
  a[0].onmouseenter();
  a[0].onclick();
  m.open(b, () => hits++);
  a[0].onmouseenter();
  a[0].onclick();
  b[0].onclick();
  assert.equal(hits, 2);
});
