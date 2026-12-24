// 关卡数据自检：每个人都站在地上、首领区间合理、断桥之间有路可走。
import test from 'node:test';
import assert from 'node:assert/strict';
import { fourSeasons, cloudSea, paperWorld, sleeperRoom } from '../src/levels.js';
const DREAMS = { four: fourSeasons, kun: cloudSea, paper: paperWorld };
const all = (lv) => lv.groups.flatMap((g) => (g.waves || [g.foes]).flat().map((f) => ({ ...f, g })));
for (const [id, make] of Object.entries(DREAMS)) {
  test(`${id}: 每个敌人脚下都有地`, () => { const lv = make(); for (const f of all(lv)) { const y = lv.floorAt(f.x, (f.y || 0) + 4); assert.ok(y !== null && Math.abs(y - (f.y || 0)) < 6, `${f.k} x${f.x} y${f.y} 地面 ${y}`); } });
  test(`${id}: 擂台里的人都在圈内`, () => { const lv = make(); for (const f of all(lv)) if (f.g.lock) assert.ok(f.x > f.g.lock[0] && f.x < f.g.lock[1], `${f.k} x${f.x} 不在 ${f.g.lock}`); });
  test(`${id}: 首领触发点在擂台内，出生点有地`, () => { const lv = make(), B = lv.boss; assert.ok(B.at > B.lock[0] && B.at < B.lock[1]); assert.equal(lv.floorAt(B.at - 60, 10), 0); assert.ok(lv.floorAt(lv.start[0], lv.start[1] + 10) !== null); });
  test(`${id}: 路是连着的（两块地之间，天灯把空当切到 480 以内）`, () => {
    const lv = make(), solid = lv.plats.map((p) => [p.x0, p.x1]).concat(lv.lamps.map(([x]) => [x - 20, x + 20])).sort((a, b) => a[0] - b[0]); let end = lv.start[0]; for (const [a, b] of solid) { if (a > lv.end) break; assert.ok(a - end < 480, `空当 ${Math.round(end)} → ${Math.round(a)}`); end = Math.max(end, b); }
  });
}
test('尾声的房间能建起来', () => { assert.equal(sleeperRoom().id, 'room'); });
