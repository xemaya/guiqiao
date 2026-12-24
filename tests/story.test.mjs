// The three rules the writing keeps, and that everything written can be reached.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { FILMS, WORDS, SLIPS, SCRIBE, TALK, ninth, slipText, han, woke } from '../src/story.js';
import { PLACES } from '../src/slips.js';
const src = readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')).join('\n');
test('游戏不替玩家问出口，也不说哪边醒着', () => { for (const w of ['不知周之梦', '周之梦为', '胡蝶与', '胡蝶之梦', '现实', '物化']) assert.ok(!src.includes(w), w); });
test('庄子原文一字不差', () => {
  const T = '北冥有鱼，其名为鲲。鲲之大，不知其几千里也；化而为鸟，其名为鹏。鹏之背，不知其几千里也；怒而飞，其翼若垂天之云。……鹏之徙于南冥也，水击三千里，抟扶摇而上者九万里……朝菌不知晦朔，蟪蛄不知春秋';
  for (const [, , s, place] of FILMS.xu.caps) if (place === 'side') assert.ok(T.includes(s), s);
});
test('字幕不重叠，来得及读', () => { for (const [id, F] of Object.entries(FILMS)) { let e = 0; for (const [a, b, s] of F.caps) { assert.ok(a >= e, `${id} ${s}`); assert.ok(b - a >= 0.9 + [...s].length * 0.09, `${id} ${s} ${(b - a).toFixed(1)}s`); e = b; } } });
test('题跋按路的顺序立在前方', () => { for (const [id, L] of Object.entries(WORDS)) { let x = -1e9; for (const w of L) { assert.ok(w.at > x && w.x > w.at && w.x - w.at < 700, w.t); x = w.at; } } });
test('九枚旧简各挂一处，最后一枚走完才有字', () => { const all = Object.values(PLACES).flat().map((p) => p[0]).sort(); assert.deepEqual(all, [0, 1, 2, 3, 4, 5, 6, 7, 8]); assert.equal(SLIPS.length, 9); assert.equal(slipText(8, null), ''); assert.ok(ninth({ kills: 137, best: 9 }).includes('一百三十七')); assert.equal(han(110), '一百一十'); assert.equal(han(105), '一百零五'); });
test('对白只有她和对面的人，一列不超过十二字', () => { for (const B of Object.values(TALK)) { for (const k of ['in', 'out']) for (const [w, s] of B[k]) { assert.ok(w === 'me' || w === 'it'); assert.ok(s.split('|').every((c) => [...c].length <= 12), s); } assert.ok(B.p2 && B.p3); } assert.ok(Object.keys(SCRIBE).length > 10); assert.equal(woke(0), '一次也没有'); });
