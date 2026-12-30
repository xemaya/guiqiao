// Exercise the same keys as the CLI. No forced moves, phase jumps or health changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { options, paired, summary } from '../tools/guard-scan.mjs';
import { practice } from '../tools/guard/hands.mjs';
import { fight } from '../tools/guard/bout.mjs';

const room = await practice();

test('首领名单跟随试招场，未知打法和零步长报错', () => {
  const ids = room.cast.map((c) => c.key);
  for (const id of [
    'ge',
    'lei',
    'four',
    'hai',
    'ding',
    'hou',
    'ze',
    'nong',
    'jing',
    'niao',
    'kun',
    'shuang',
    'qiao',
    'paper',
  ])
    assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
  assert.throws(() => options(['--who', 'bogus']));
  assert.throws(() => options(['--every', '0']));
  assert.throws(() => options(['--n', '1.5']));
  assert.equal(options(['--no-drink']).drink, false);
});

test('胜时只取胜场，药和受伤取全组，中位数与无机制胜保留零值', () => {
  const r = {
    key: 'lei',
    who: 'j',
    end: 'over',
    won: true,
    hp: 60,
    lost: 40,
    sips: 0,
    returned: 0,
    mechanism: 1,
    poise: 0,
    off: 0,
  };
  const s = summary([
    { ...r, seconds: 10, breaches: 0 },
    { ...r, seconds: 15 },
    { ...r, seconds: 180, end: 'timeout', won: false, bossHP: 5, sips: 3 },
    { ...r, seconds: 40, end: 'dead', won: false, bossHP: 300, sips: 2 },
  ]);
  assert.deepEqual(
    [s.wins, s.deaths, s.timeouts, s.seconds, s.left, s.noBreakWins, s.sips],
    [2, 1, 1, 12.5, 152.5, 1, 1],
  );
});

test('同种子双方都胜才比较用时、损血和剩余 HP', () => {
  const r = { key: 'lei', who: 'read', seed: 1, won: true, seconds: 13, lost: 10, hp: 90 };
  const [pair] = paired([
    r,
    { ...r, seed: 2, seconds: 7 },
    { ...r, who: 'j', seed: 2, won: false },
    { ...r, who: 'j', seconds: 26, lost: 67, hp: 78 },
  ]);
  assert.deepEqual([pair.matched, pair.bothWon, pair.secondsSaved, pair.lossSaved, pair.hpGain], [2, 1, 13, 57, 12]);
});

test('只按 J、长按 J、只穿归都没有混入其他攻击键', async () => {
  const go = (who) => fight(room, { key: 'lei', who, max: 12, drink: false });
  const j = await go('j'),
    held = await go('hold'),
    kl = await go('kl');
  assert.ok(j.input.atk > 1 && j.swings > 1);
  assert.equal(held.input.atk, 1);
  assert.ok(held.swings > 1);
  assert.ok(kl.dashes > 0 && kl.sheaths > 0);
  for (const r of [j, held, kl]) {
    assert.equal(r.end, 'timeout');
    assert.equal(r.won, false);
    assert.equal(r.sips, 0);
    assert.equal(r.input.drink, undefined);
  }
  assert.equal(j.dashes + j.sheaths + held.dashes + held.sheaths + kl.swings, 0);
});

test('实际回到雷公的音环才算反弹命中，短暂停顿和真破分开记录', async () => {
  const r = await fight(room, { key: 'lei', who: 'read', max: 90 });
  assert.ok(r.won);
  assert.ok(r.reflected >= r.returned && r.returned >= 2);
  assert.ok(r.mechanism >= 1);
  assert.equal(r.poise, 0);
  assert.equal(r.events.filter((e) => e.event === 'return').length, r.returned);
  assert.equal(r.events.filter((e) => e.event === 'open').length, r.opens);
  if (r.school) {
    assert.ok(r.breaches > 0);
    // Blade pressure is real but cannot replace a drum hit. Include the
    // last incomplete guard if this fight ended between two openings.
    assert.ok(r.guardedBladeLoss > 0);
    assert.ok(r.guardedBladeLoss <= r.bossMax * 0.035 * (r.breaches + 1) + 0.01);
  }
});

test('七窍战以进入断柱为终点，惠施破名不污染同种子下一场', async () => {
  const hui = () => fight(room, { key: 'paper', who: 'read', max: 40 });
  const before = await hui();
  assert.ok(before.events.some((e) => e.event === 'name'));
  const q = await fight(room, { key: 'qiao', who: 'read', max: 90 });
  assert.equal(q.end, 'pillar');
  assert.equal(q.special.nails, 7);
  assert.equal(q.special.mercy, 0);
  assert.equal(q.events.filter((e) => e.event === 'thread').length, 7);
  assert.equal(q.opens, 0);
  assert.equal(summary([q]).noBreakWins, '—');
  assert.deepEqual(await hui(), before);
});

test('试招场双脚本使用页面的 __try.ring，回合结束恢复原计数器', async () => {
  const { g } = await room.enter('lei', 20261224);
  const page = vm.createContext({ __g: g, __try: { ring: globalThis.ring } });
  page.window = page;
  for (const name of ['bot', 'duel'])
    vm.runInContext(await readFile(new URL('../tools/' + name + '.js', import.meta.url), 'utf8'), page);
  const parry = g.player.parried;
  let turns = 0;
  const meter = (g.player.parried = function (...args) {
    turns++;
    return parry.apply(this, args);
  });
  const r = page.duel('four', { mid: 'lei', who: 'read', max: 90 });
  assert.ok(r.over && !r.dead && !g.god);
  assert.equal(turns, r.foils);
  assert.ok(r.sheaths > 0);
  assert.equal(g.player.parried, meter);
  assert.throws(
    () =>
      page.duel('four', {
        mid: 'lei',
        watch() {
          throw Error('stop');
        },
      }),
    /stop/,
  );
  assert.equal(g.player.parried, meter);
});
