import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fourSeasons, cloudSea, paperWorld } from '../src/levels.js';
const src = readFileSync(new URL('../src/yao.js', import.meta.url), 'utf8'), STAND = new Function('return ' + src.match(/STAND = (\{.*?\});/)[1])();
test('路边的药瓶都放在地上，离首领有段路', () => { for (const [id, make] of [['four', fourSeasons], ['kun', cloudSea], ['paper', paperWorld]]) { const L = make(); assert.ok(STAND[id].length >= 2); for (const [x, y] of STAND[id]) { assert.equal(L.floorAt(x, y + 6), y, `${id} ${x}`); assert.ok(x < L.boss.at - 100, `${id} ${x}`); } } });
