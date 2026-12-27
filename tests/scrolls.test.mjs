import test from 'node:test';
import assert from 'node:assert/strict';
import { puppet } from '../src/drawings/puppet.js';
import { FX } from '../src/fx.js';
import { Batch, M, STRIDE } from '../src/batch.js';
import { PAINTINGS, FIRST } from '../src/paintings.js';
import { frameOf, SHEETS, Figure, PAINT } from '../src/figure.js';
import { readFileSync } from 'node:fs';
import { dreamOf } from '../src/dreams/index.js';
import ART from '../src/art.json' with { type: 'json' };
import CAST from '../src/cast.json' with { type: 'json' };

test('风口、铜镜和落雪的单片粒子都有有限转角，不能出现黑色杂点', () => {
  const b = new Batch(60),
    fx = new FX({});
  fx.add({ x: 8, y: 9, m: M.PETAL, t: 0.25 });
  fx.add({ x: 2, y: 4, m: M.PETAL, t: 0.125, fl: 0 });
  fx.draw(b);
  assert.equal(b.n, 12);
  assert.ok(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite));
  assert.equal(b.d[STRIDE * 6 + 2], 0);
});

test('新图集不占首屏，各帧矩形、网格、锚点和左右两向绘制有效', () => {
  assert.ok(SHEETS.length <= 16);
  const b = new Batch(5400);
  for (const key of SHEETS.slice(SHEETS.indexOf('ford') + 1)) {
    const asset = 'cast_' + key;
    assert.ok(PAINTINGS.includes(asset) && !FIRST.includes(asset), asset);
    const bytes = readFileSync(new URL('../assets/art/' + asset + '.webp', import.meta.url));
    assert.equal(bytes.toString('ascii', 12, 16), 'VP8X');
    const [w, h] = CAST[key].size;
    assert.deepEqual([bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1], [w, h]);
    for (const [name, q] of Object.entries(CAST[key].frames)) {
      const [x, y, rw, rh] = q.r;
      assert.ok(x >= 0 && y >= 0 && x + rw <= w && y + rh <= h, name);
      assert.ok(q.cells.length > 0 && q.cells.length < 701 && q.w.length < 2400, name);
      for (const a of [q.o, q.h, q.t].filter(Boolean))
        assert.ok(a[0] >= 0 && a[0] <= rw && a[1] >= 0 && a[1] <= rh, name);
      const fig = new Figure(key, '', { first: name });
      fig.still = true;
      for (const f of [-1, 1]) {
        b.reset();
        fig.update(0, 0, 0, f, name);
        fig.draw(b);
        assert.equal(b.n, 6 * q.cells.length, name);
        assert.ok(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite), name);
      }
    }
  }
});

test('远景、独立陈设、悬岛和落脚材质均可加载', () => {
  for (const id of ['four', 'ding', 'ze', 'jing', 'kun', 'qiao', 'paper']) {
    const d = dreamOf(id),
      lv = d.level();
    for (const n of [
      ...d.look.lights.map((l) => l.far),
      ...lv.props.map((p) => p.n),
      ...lv.plats.map((p) => p.skin),
    ].filter(Boolean)) {
      if (n.startsWith('haoliang/')) continue;
      assert.ok(ART[n] && PAINTINGS.includes(n), id + '/' + n);
    }
  }
  for (const key of ['silt', 'snow', 'reef', 'mirror', 'barge', 'dock', 'jade']) assert.ok(ART['ground_' + key]);
});

test('弄影 · 水下六个关节绕钉转动，左右镜像不漂移', () => {
  const pose = (f, move) => {
    const b = new Batch(5400);
    puppet(b, { x: 0, y: 0, f, sway: 0.6, wob: 0.2, rig: { move } }, 1.24);
    assert.ok(b.n > 180 && b.n < b.max);
    const v = b.d.slice(0, b.n * STRIDE);
    assert.ok(v.every(Number.isFinite));
    return v;
  };
  const a = pose(1, 'w'),
    z = pose(-1, 'w');
  assert.equal(a.length, z.length);
  let painted = 0;
  for (let i = 0; i < a.length; i += STRIDE) {
    // Rods and glows are rebuilt in world space. Compare the six painted
    // pieces via their stable atlas vertices, in their authored order.
    if (a[i + 10] !== PAINT.mirror) continue;
    painted++;
    assert.ok(Math.abs(a[i] + z[i]) < 0.001);
    assert.ok(Math.abs(a[i + 1] - z[i + 1]) < 0.001);
  }
  const expected = ['cap', 'coat', 'brush', 'sleeve', 'leg', 'bend'].reduce(
    (n, k) => n + frameOf('mirror', 'skin.' + k).cells.length * 6,
    0,
  );
  assert.equal(painted, expected);
  assert.notDeepEqual(a, pose(1, 'h'));
});

test('半寸 · 握刃和抬头时指尖都在鞘口，断剑后的接触点仍是空手', () => {
  const rig = new Figure('last', 'hui', { hip: 88, first: 'kneel' });
  rig.still = true;
  for (const f of [-1, 1]) {
    for (const pose of ['kneel', 'bow']) {
      rig.update(0, 4600, 0, f, pose);
      const [x, y] = rig.j.tip;
      assert.ok(Math.abs(x - (4600 + f * 88)) < 1.3, pose + ' grip ' + x);
      assert.ok(Math.abs(y - 58) < 2.5, pose + ' height ' + y);
    }
  }
  for (const n of [
    'hui.block',
    'hui.catch',
    'hui.open',
    'hui.release',
    'hui.rest',
    'end.hilt',
    'end.sheath',
    'end.take',
    'end.push',
    'other.idle',
    'other.sip0',
  ])
    assert.ok(frameOf('last', n)?.t || frameOf('last', n)?.o, n);
  const names = new Set(
    dreamOf('paper')
      .level()
      .props.map((p) => p.n),
  );
  for (const name of ['stage', 'jade_kiln', 'marsh_barge', 'jing_gate', 'sky_rib', 'qiao_gate'])
    assert.ok(names.has(name), name);
});

test('第三章 · 吸水与闭口用同一条脊柱，变向、摆尾后网格仍有限', async () => {
  const { paintCarp, tailAboveSand } = await import('../src/drawings/carp.js');
  const b = new Batch(10000);
  for (const ang of [0, Math.PI, -1.48, 1.61])
    for (const jaw of [0, 1]) {
      const c = Math.cos(ang),
        s = Math.sin(ang);
      const owner = {
        jaw,
        ang,
        mouth: [139 * c, 139 * s],
        px: 0,
        py: 0,
        t: 1.77,
        tail: 1,
        tx: 16000,
        f: c < 0 ? -1 : 1,
        swing: 0.7,
        J: Array.from({ length: 7 }, (_, i) => [-130 * i * c, -130 * i * s + Math.sin(i) * 7]),
      };
      b.reset();
      paintCarp(b, owner);
      tailAboveSand(b, owner);
      assert.ok(b.n > 100 && b.n < b.max);
      assert.ok(b.d.subarray(0, b.n * STRIDE).every(Number.isFinite));
    }
});

test('单独备画的三场遭遇不占常驻纹理，图集元数据与实际文件对得上', () => {
  const dir = new URL('../docs/后章美术/储备/', import.meta.url),
    sheet = JSON.parse(readFileSync(new URL('reserve.json', dir), 'utf8'));
  const tex = readFileSync(new URL('cast_reserve.webp', dir));
  assert.deepEqual(sheet.size, [tex.readUIntLE(24, 3) + 1, tex.readUIntLE(27, 3) + 1]);
  assert.ok(!SHEETS.includes('reserve') && !PAINTINGS.includes('cast_reserve'));
  for (const [prefix, count] of [
    ['xin', 9],
    ['mo', 6],
    ['hu', 6],
  ])
    assert.equal(Object.keys(sheet.frames).filter((n) => n.startsWith(prefix + '.')).length, count);
  for (const {
    r: [x, y, w, h],
    c,
  } of Object.values(sheet.frames)) {
    assert.ok(c.includes('1') && x >= 0 && y >= 0 && x + w <= sheet.size[0] && y + h <= sheet.size[1]);
  }
});

test('终章九个姿势和卷地、莲灯用回原画的像素、网格与支点', () => {
  const reprises = {
    carve: ['jade.itch0', 'jade.itch1', 'cook.wipe', 'cook.home', 'li.sit'],
    sky: ['kite.land'],
    mirror: ['ying.down','light.lotus'],
    delta: ['carp.open','water.crest','water.swell','water.spray'],
    bronze: ['gate.gourd'],
  };
  for (const [sheet, names] of Object.entries(reprises)) {
    for (const name of names) {
      const original = frameOf(sheet, name);
      const recalled = frameOf('last', name);
      assert.ok(original && recalled, name);
      const { r: a, ...before } = original, { r: b, ...after } = recalled;
      assert.deepEqual(b.slice(2), a.slice(2), name);
      assert.deepEqual(after, before, name);
    }
  }
});

test('水袖从袖口到飘带在同一幅绣样上连续取画，拐弯处共用接缝和法线', async () => {
  const { silk } = await import('../src/bosses/actor.js');
  for (const length of [92, 460, 760, 980, 1300]) for (const side of [-1, 1]) {
    const b = new Batch(), path = Array.from({ length:14 }, (_,i)=>[side*length*i/13,98+Math.sin(i*.74)*9,1]);
    silk(b,path);
    assert.equal(b.n,13*6);
    assert(b.d.subarray(0,b.n*STRIDE).every(Number.isFinite));
    for (let i=0;i<13;i++) {
      const pt=(j)=>b.d.slice((i*6+j)*STRIDE,(i*6+j)*STRIDE+6);
      assert(pt(2)[4]>pt(1)[4],length+' 绣纹应顺丝延伸');
      if(i){
        assert.deepEqual(pt(0),pt(-1));
        assert.deepEqual(pt(1),pt(-2));
      }
    }
  }
});
