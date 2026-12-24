// The three rules the writing keeps, and that everything written can be reached.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ORDER, BEFORE, AFTER, dreamOf } from '../src/dreams/index.js';
import { OPENING, woke } from '../src/story.js';
import { cn } from '../src/util.js';

const root = new URL('../src/', import.meta.url);
const src = readdirSync(root, { recursive: true })
  .filter((f) => f.endsWith('.js'))
  .map((f) => readFileSync(new URL(f, root), 'utf8').replace(/\/\/.*$/gm, ''))
  .join('\n');
const PLACES = [BEFORE, ...ORDER, AFTER];

test('游戏不替玩家问出口，也不说哪边醒着', () => {
  for (const w of ['不知周之梦', '周之梦为', '胡蝶与', '胡蝶之梦', '现实', '物化']) assert.ok(!src.includes(w), w);
});

test('庄子原文一字不差', () => {
  const T =
    '北冥有鱼，其名为鲲。鲲之大，不知其几千里也；化而为鸟，其名为鹏。鹏之背，不知其几千里也；怒而飞，其翼若垂天之云。……鹏之徙于南冥也，水击三千里，抟扶摇而上者九万里……朝菌不知晦朔，蟪蛄不知春秋';
  for (const [, , s, place] of OPENING.caps) if (place === 'side') assert.ok(T.includes(s), s);
});

test('字幕不重叠，来得及读', () => {
  for (const [id, F] of [['xu', OPENING], ...PLACES.filter((d) => d.words.film).map((d) => [d.id, d.words.film])]) {
    let e = 0;
    for (const [a, b, s] of F.caps) {
      assert.ok(a >= e, `${id} ${s}`);
      assert.ok(b - a >= 0.9 + [...s].length * 0.09, `${id} ${s} ${(b - a).toFixed(1)}s`);
      e = b;
    }
  }
});

for (const d of PLACES) {
  test(`${d.id}: 题跋按路的顺序立在前方，处处有字`, () => {
    const L = d.level().writing;
    assert.equal(L.length, (d.words.writing || []).length);
    let x = -1e9;
    for (const w of L) {
      assert.ok(w.at > x && w.x > w.at && w.x - w.at < 700, `x${w.x}`);
      x = w.at;
    }
  });
  test(`${d.id}: 旧简各挂一处`, () => assert.equal(d.level().slips.length, (d.words.slips || []).length));
  if (d.words.talk)
    test(`${d.id}: 对白只有她和对面的人，一列不超过十二字`, () => {
      const B = d.words.talk;
      assert.ok(B.p2 && B.p3);
      for (const k of ['in', 'out'])
        for (const [w, s] of B[k]) {
          assert.ok(w === 'me' || w === 'it');
          assert.ok(
            s.split('|').every((c) => [...c].length <= 12),
            s,
          );
        }
    });
}

test('自己写的那枚旧简，走完才有字；数目写成汉字', () => {
  const ninth = dreamOf('paper').words.slips[2];
  assert.equal(ninth(null), '');
  assert.ok(ninth({ kills: 137, best: 9 }).includes('一百三十七'));
  assert.equal(cn(110), '一百一十');
  assert.equal(cn(105), '一百零五');
  assert.ok(Object.keys(dreamOf('paper').words.scribe).length > 10);
  assert.equal(woke(0), '一次也没有');
});
