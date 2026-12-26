import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { CLASSIC, CLEAR, bufferSize } from '../src/detail.js';
import { detailedCast, detailOptions } from '../tools/detail-art.mjs';
import CAST from '../src/cast.json' with { type: 'json' };
import LAYOUT from '../assets/detail/layout.json' with { type: 'json' };
import SAMPLE from '../tools/clarity/plates/sample.json' with { type: 'json' };

const webpSize = (path) => {
  const data = readFileSync(new URL(path, import.meta.url));
  assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X');
  assert.equal(data.readUInt32LE(4) + 8, data.length);
  return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
};
test('高分屏实际分配取决于视口和像素比，小屏不拉伸，原档保持 1440 上限', () => {
  const measure = (w, h, d, setting) => bufferSize(w, h, d, 1, setting.native);
  assert.deepEqual(measure(1280, 720, 1, CLEAR), measure(1280, 720, 1, CLASSIC));
  assert.deepEqual(measure(1920, 1080, 2, CLASSIC), { w: 2560, h: 1440, samples: 4 });
  assert.deepEqual(measure(1920, 1080, 2, CLEAR), { w: 3840, h: 2160, samples: 0 });
  assert.deepEqual(measure(1280, 720, 2, CLEAR), { w: 2560, h: 1440, samples: 4 });
  const ultra = measure(2880, 1080, 2, CLEAR);
  assert(ultra.w * ultra.h <= 3840 * 2160 + 4000);
  assert(Math.abs(ultra.w / ultra.h - 2880 / 1080) < 0.001);
  const capped = bufferSize(1920, 1080, 3, 1, true, 2048);
  assert.equal(capped.w, 2048);
  assert.equal(capped.h, 1152);
});
test('清晰档按帧率回退时分配持续缩小，不会半途重开四重采样', () => {
  let prev = Infinity;
  for (const factor of [1, 0.8, 0.64, 0.512]) {
    const { w, h, samples } = bufferSize(1920, 1080, 2, factor, true);
    assert.equal(samples, 0);
    assert(w * h < prev);
    prev = w * h;
  }
});
test('清晰版只提高九张原画的像素密度，所有零件使用同一套骨架和锚点', () => {
  const hd = detailedCast(CAST, LAYOUT);
  const unique = new Set(),
    dense = new Set();
  assert.deepEqual(Object.keys(hd), Object.keys(CAST));
  for (const name of Object.keys(CAST)) {
    if (!LAYOUT[name]) {
      assert.equal(hd[name], CAST[name]);
      continue;
    }
    const [W, H] = hd[name].size;
    assert.deepEqual(webpSize('../assets/detail/cast_' + name + '.webp'), [W, H]);
    assert(W <= 4096 && H <= 4096);
    for (const [key, q] of Object.entries(hd[name].frames)) {
      const old = CAST[name].frames[key],
        [x, y, w, h] = q.r;
      const id = name + '.' + q.r.join(',');
      unique.add(id);
      if (q.density === 2) dense.add(id);
      assert(x >= 0 && y >= 0 && x + w <= W && y + h <= H, key);
      for (const k of ['c', 'g', 'w']) assert.deepEqual(q[k], old[k], key);
      for (const k of ['o', 'h', 't'])
        if (q[k])
          assert.deepEqual(
            q[k].map((v) => v * q.s),
            old[k].map((v) => v * old.s),
            key,
          );
      assert.deepEqual(
        [w * q.s, h * q.s],
        old.r.slice(2).map((v) => v * old.s),
        key,
      );
    }
  }
  assert.equal(unique.size, 56);
  assert.equal(dense.size, 9);
  assert.equal(hd.people.frames['zhu.stand'].s, 0.25);
  assert.equal(hd.valley.frames['jian.thrust'].s, 0.25);
  assert.equal(hd.valley.frames['pool.hot'].s, 0.5);
  assert.equal(CAST.people.frames['zhu.stand'].s, 0.5);
});

async function sample(hd) {
  const dir = fileURLToPath(new URL('../', import.meta.url));
  const output = await build({
    ...detailOptions(hd),
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    stdin: {
      resolveDir: dir,
      contents: `
    import {Figure} from './src/figure.js'
    import {Batch,STRIDE} from './src/batch.js'
    import {paintPart,propPoint} from './src/drawings/parts.js'
    const frames=[]
    for(const f of [1,-1]){
      for(const [sheet,role,pose] of [['people','zhu','fly'],['people','qin','play'],['valley','jian','thrust'],['valley','core','thrust']]){
       const item=new Figure(sheet,role,{first:pose,scale:sheet==='valley'?1.12:1})
       const b=new Batch(4200)
       item.t=1.27
       item.update(0.016,320,42,f,pose)
       item.lx=12;item.ly=-4
       item.draw(b)
       if(role==='zhu')paintPart(b,'zhu.fly',320,42,{f,fade:.34})
       const vs=[]
       for(let i=0;i<b.n*STRIDE;i+=STRIDE)vs.push(b.d[i],b.d[i+1],b.d[i+9])
       frames.push([item.j.head,item.j.tip,propPoint('zhu.fly',320,42,f),vs])
      }
    }
    export default frames`,
    },
  });
  return (await import('data:text/javascript;base64,' + Buffer.from(output.outputFiles[0].contents).toString('base64')))
    .default;
}
test('两套打包结果的正反向动作、衣摆、剑尖和灯心逐顶点一致', async () => {
  const [a, b] = await Promise.all([sample(false), sample(true)]);
  assert.deepEqual(a, b);
  assert(a.every((row) => row[3].length > 0));
});
test('验图用的两套裁片同一布局，未注册到正式游戏图集', () => {
  const [w, h] = SAMPLE.ding.size;
  for (const count of [1, 2])
    assert.deepEqual(webpSize('../tools/clarity/plates/sample' + count + '.webp'), [w * count, h * count]);
  for (const [name, sheet] of Object.entries(SAMPLE)) {
    assert.deepEqual(sheet.size, [w, h]);
    for (const [key, q] of Object.entries(sheet.frames)) {
      const [x, y, r, t] = q.r;
      assert(x > 0 && y > 0 && x + r < w && y + t < h);
      if (key !== 'ge.stand') assert.deepEqual(q.o, CAST[name].frames[key].o);
    }
  }
  assert.equal(CAST.ding.frames['ge.stand'], undefined);
});
