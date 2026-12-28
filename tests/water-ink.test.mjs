import assert from 'node:assert/strict';
import test from 'node:test';
import { boot, RING } from '../tools/headless.mjs';
import { phantomSea, wetSand, rainWater, spillway } from '../src/dreams/ze/water.js';
import { SH } from '../src/shaders.js';

const { g, bot } = await boot({ also: RING });
g.menu.close();
g.snd.muted = true;
const r = g.r,
  gl = r.gl;
function tick(n) {
  for (let j = 0; j < n; j++) g.update(1 / 60);
}

function watch(draw) {
  const { colorMask, drawArrays, useProgram } = gl;
  let mask = [true, true, true, true],
    shader;
  const trace = [];
  gl.colorMask = (...v) => {
    mask = v;
    colorMask(...v);
  };
  gl.useProgram = (q) => {
    shader = q;
    useProgram(q);
  };
  gl.drawArrays = (...args) => {
    const kind = ['wetSand', 'phantomSea', 'rainWater', 'batch', 'post'].find((k) => r.P[k]?.p === shader);
    if (kind) trace.push({ kind, mask });
    drawArrays(...args);
  };
  try {
    draw();
    assert.deepEqual(mask, [true, true, true, true]);
    return trace;
  } finally {
    Object.assign(gl, { colorMask, drawArrays, useProgram });
  }
}

test('鲋鱼王二相 · 三穿归鞘的幻海只混合颜色，角色照常落墨，回彩后恢复原混合', () => {
  bot.set(0, 0);
  const b = ring.enter(g, { who: [['ze', 1]], phase: 2, calm: true, keep: true, dist: 300 }).boss;
  tick(205);
  assert.equal(b.phase, 2);
  assert(b.sea > 0.9);
  const probe = (alpha) => {
    const draws = watch(() => g.render(0));
    const i = draws.findIndex((d) => d.kind === 'phantomSea');
    assert(i >= 0);
    assert.deepEqual(draws[i].mask, [true, true, true, alpha]);
    assert(draws.slice(i + 1).some((d) => d.kind === 'batch' && d.mask.every(Boolean)));
    assert(draws.some((d) => d.kind === 'post' && d.mask.every(Boolean)));
  };
  probe(true);
  for (let i = 0; i < 3; i++) {
    g.key('dash');
    tick(26);
  }
  assert.equal(g.player.seams.length, 3);
  g.key('sheath');
  tick(4);
  assert(g.seq?.big && g.v.ink > 0 && g.v.ink < 1);
  probe(false);
  tick(7);
  assert.equal(g.v.ink, 1);
  probe(false);
  tick(47);
  assert(!g.seq && !g.v.ink);
  probe(true);
  g.key('sheath');
  tick(7);
  probe(true);
});

test('河床、水闸、幻海、雨后水洼共用隔离规则，绘制中断也恢复透明度写入', () => {
  const x = r.cam.x;
  const draw = () => {
    wetSand(r, x, 2, 92, 40, 1, 1);
    spillway(r, { x, flow: 1, front: x - 120, t: 1, stream: 0, pier: x - 132 });
    rainWater(r, { x, k: 1, rain: 1, form: 0, taps: [2, 2, 2], beat: 0 });
    phantomSea(r, { lock: [x - 760, x + 760], mid: x, sea: 1 });
  };
  const before = r.inkPass;
  const cm = gl.colorMask,
    da = gl.drawArrays;
  try {
    for (const ink of [false, true, false]) {
      r.inkPass = ink;
      const water = watch(draw).filter((q) => ['wetSand', 'rainWater', 'phantomSea'].includes(q.kind));
      assert.deepEqual(
        water.map((v) => v.kind),
        ['wetSand', 'wetSand', 'rainWater', 'phantomSea'],
      );
      for (const { mask } of water) assert.deepEqual(mask, [true, true, true, !ink]);
    }
    r.inkPass = true;
    const masks = [];
    gl.colorMask = (...mask) => masks.push(mask);
    gl.drawArrays = () => {
      throw new Error('绘制中断');
    };
    assert.throws(draw, /绘制中断/);
    assert.deepEqual(masks, [
      [true, true, true, false],
      [true, true, true, true],
    ]);
  } finally {
    r.inkPass = before;
    gl.colorMask = cm;
    gl.drawArrays = da;
  }
});

test('倒影按世界水位分区，低于水位保留墨色渐淡，岸上继续用带纸纹的剪影', () => {
  const post = r.P.post,
    use = post.use;
  const lines = [];
  post.use = function (s) {
    lines.push(s.uWaterline);
    return use.call(this, s);
  };
  try {
    for (const [key, level] of [
      ['ge', -26],
      ['ding', -62],
      ['nong', -8],
      ['shuang', -62],
      ['qiao', -8],
      ['ze', -9999],
      ['kun', -99999],
      ['paper', -9999],
    ]) {
      ring.enter(g, { who: [[key, 1]], calm: true });
      g.v.ink = 1;
      g.render(0);
      assert.equal(lines.at(-1), level, key);
    }
  } finally {
    post.use = use;
    g.v.ink = 0;
  }
  assert.match(SH.post[1], /float edge\s*=\s*smoothstep\([^;]*fwidth\(s\.a\)\)/);
  assert.match(SH.post[1], /s\.a\s*\+[^;]+vn\([^;]+\*\s*edge\)/);
  assert.match(SH.post[1], /wp\.y\s*<\s*uWaterline\s*\?\s*smoothstep\([^()]+s\.a\)\s*:\s*smoothstep\([^;]*vn\(/);
});
