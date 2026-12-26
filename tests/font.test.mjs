// 玩家看得见的字，毛笔字体里都有：新写了词没有重做字体，这里会报出缺哪几个字。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ORDER, BEFORE, AFTER, REST } from '../src/dreams/index.js';
import { OPENING, TO } from '../src/story.js';

const has = new Set(readFileSync(new URL('../assets/font/mashan.txt', import.meta.url), 'utf8'));
const strings = (v) =>
  typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];

for (const [name, v] of [
  ...[BEFORE, ...ORDER, AFTER, REST].map((d) => [d.id, [d.name, d.sub, d.verse, d.words]]),
  ['开场', [OPENING, TO]],
])
  test(`${name}: 不掉字`, () => {
    const lost = [...new Set(strings(v).join(''))].filter((c) => !has.has(c) && c !== '|' && c !== '□');
    assert.equal(lost.join(' '), '', '跑一遍 node tools/font.mjs');
  });
