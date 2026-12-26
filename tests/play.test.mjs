// 真打一遍：每个梦由自动玩家走到底，再走一遍标题、学步、对白、转场和尾页，再走一遍跌落、死去、续梦。不开窗口。
import test from 'node:test';
import assert from 'node:assert/strict';
import { playAll } from '../tools/compare.mjs';
import { RUNS } from '../tools/runs.mjs';
import { ORDER, REST } from '../src/dreams/index.js';

const all = await playAll();
for (const { name, result } of all)
  test(`${name}: 走得完，不报错，不卡住`, () => {
    const log = JSON.stringify(result.log);
    assert.ok(!/崩溃|卡住|超时|NaN|坐标坏了/.test(log), log);
    if (name === '起落') {
      const at = (k) => result.log.find((q) => q[0] === k);
      assert.deepEqual([at('学完')[2], at('学完').at(-1)], ['four', 1], log);
      assert.equal(at('醒来').at(-1), 1, log);
      assert.deepEqual(at('续梦').slice(1, 4), ['play', 'ding', 3700], log);
      return;
    }
    if (name !== '流程') {
      assert.ok(/通关/.test(log), log);
      return;
    }
    const line = [...ORDER.map((d) => d.id), 'paper'];
    for (const [i, id] of ORDER.map((d) => d.id).entries()) {
      const to = line[i + 1],
        by = REST.words.said[id]
          ? [
              [id, REST.id],
              [REST.id, to],
            ]
          : [[id, to]]; // through the courtyard, if anything is said there
      for (const [a, b] of by)
        assert.ok(
          result.log.some((q) => q[0] === a && q[2] === true && q[3] === b),
          `${a} 没有走到 ${b} ${log}`,
        );
    }
    // both endings, one after the other, the second from 桥头
    assert.deepEqual(result.log.at(-3), ['end', 'paper', 'l', true], `第一个结局 ${log}`);
    assert.deepEqual(result.log.at(-1), ['end', 'paper', 'k', true], `第二个结局 ${log}`);
  });
test('每一遍都跑了', () => assert.equal(all.length, Object.keys(RUNS).length));
