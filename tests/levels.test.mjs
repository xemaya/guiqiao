// 关卡数据自检：每个人都站在地上、首领区间合理、断桥之间有路可走。梦单里有几个梦就查几个，新加的梦不用改这里。
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ORDER, AFTER, dreamOf } from '../src/dreams/index.js';
import { hasKey } from '../src/sound.js';
import ART from '../src/art.json' with { type: 'json' };

const isRoad = (q) => ({ x0: q.x - q.w / 2, x1: q.x + q.w / 2, y: q.y + q.h, thin: true });
// 石梁也是地，石柱能穿过去，都算路
const ground = (d) => {
  const lv = d.level();
  for (const q of lv.things) if (q.k === 'floor') lv.plats.push(isRoad(q));
  if (lv.river) lv.plats.push({ x0: lv.river[0], x1: lv.river[1], y: 0 }); // 日晷的光桥
  return lv;
};

const people = (lv) => lv.groups.flatMap((g) => (g.waves || [g.foes]).flat().map((f) => ({ ...f, g })));

for (const d of ORDER) {
  test(`${d.id}: 每个敌人脚下都有地`, () => {
    const lv = ground(d);
    for (const f of people(lv)) {
      const y = lv.floorAt(f.x, (f.y || 0) + 4);
      assert.ok(y !== null && Math.abs(y - (f.y || 0)) < 6, `${f.k} x${f.x} y${f.y} 地面 ${y}`);
    }
  });
  test(`${d.id}: 擂台里的人都在圈内`, () => {
    for (const f of people(ground(d)))
      if (f.g.lock) assert.ok(f.x > f.g.lock[0] && f.x < f.g.lock[1], `${f.k} x${f.x} 不在 ${f.g.lock}`);
  });
  test(`${d.id}: 出生点有地，首领触发点在擂台内，梦的登记和关卡对得上`, () => {
    const lv = ground(d),
      B = lv.boss;
    assert.ok(lv.floorAt(lv.start[0], lv.start[1] + 10) !== null);
    assert.ok(lv.x0 < lv.x1 && lv.end <= lv.x1);
    assert.equal(!!B, !!d.boss, '有首领的梦要在 level 里写 boss，在 index 里写 boss');
    if (B) {
      assert.ok(B.at > B.lock[0] && B.at < B.lock[1]);
      assert.equal(lv.floorAt(B.at - 60, 10), 0);
      assert.ok(d.cues[B.cue], `没有登记首领曲 ${B.cue}`);
    }
    assert.ok(!d.music || d.cues[d.music], `没有登记曲子 ${d.music}`);
  });
  test(`${d.id}: 路是连着的（两块地之间，天灯把空当切到 480 以内）`, () => {
    const lv = ground(d),
      solid = [
        ...lv.plats.map((p) => [p.x0, p.x1]),
        ...lv.lamps.map(([x]) => [x - 20, x + 20]),
        ...lv.things.map((q) => [q.x - q.w / 2, q.x + q.w / 2]),
      ].sort((a, b) => a[0] - b[0]);
    let end = lv.start[0];
    for (const [a, b] of solid) {
      if (a > lv.end) break;
      assert.ok(a - end < 480, `空当 ${Math.round(end)} → ${Math.round(a)}`);
      end = Math.max(end, b);
    }
  });
  test(`${d.id}: 药瓶都放在地上，离首领有段路`, () => {
    const lv = ground(d);
    for (const [x, y] of lv.bottles) {
      assert.equal(lv.floorAt(x, y + 6), y, `${x}`);
      if (lv.boss) assert.ok(x < lv.boss.at - 100, `${x}`);
    }
  });
  test(`${d.id}: 用到的画、曲子和短片都在`, () => {
    const lv = d.level(),
      at = (p) => new URL('../assets/' + p, import.meta.url),
      art = (n) => assert.ok(ART[n] && existsSync(at(`art/${n}.webp`)), `没有画 ${n}`);
    for (const o of [...lv.props, ...lv.frames, ...lv.beasts]) art(o.n);
    for (const L of d.look.lights) for (const k of ['far', 'mid', 'tree', 'fore']) if (L[k]) art(L[k]);
    for (const c of Object.values(d.cues || {})) {
      assert.ok(existsSync(at(`music/${c.src}.mp3`)), `没有曲子 ${c.src}`);
      assert.ok(hasKey(c.key) && c.bpm > 40 && c.beat >= 0 && c.beat < 60 / c.bpm, `${c.src} 的调和节拍`);
    }
    if (d.words.film) assert.ok(existsSync(at(`film/${d.id}.mp4`)), `没有短片 ${d.id}`);
  });
}

test('梦的名字不重复，认不出的名字回到第一个梦', () => {
  assert.equal(new Set(ORDER.map((d) => d.id)).size, ORDER.length);
  assert.equal(dreamOf('没有这个梦'), ORDER[0]);
  assert.equal(AFTER.level().boss, undefined);
});

const ding = dreamOf('ding').level();
test('庖丁：每道金线都在石头里面，人够得着', () => {
  for (const q of ding.things) {
    const y = q.y + q.gap[1];
    assert.ok(q.gap[1] > 0 && q.gap[1] < q.h, `x${q.x}`);
    assert.ok(Math.abs(q.gap[0]) < q.w / 2);
    assert.ok(y < 420, `x${q.x} 线高 ${y}`);
  }
});

test('庖丁：七根肋一根接一根，隔得够近', () => {
  const R = ding.things.filter((q) => q.rib);
  assert.equal(R.length, 7);
  for (let i = 1; i < 7; i++) assert.ok(R[i].x - R[i - 1].x < 300);
});
