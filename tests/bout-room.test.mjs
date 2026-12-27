import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { boutRoom, mid } from '../tools/bout-room.mjs';
import { ROOT } from '../tools/headless.mjs';

test('批量试打与首领断言都取上中位，报告顺序不因排序改变', () => {
  const sample = [91, 77.2, 90.2, 78.3];
  assert.equal(mid(sample), 90.2);
  assert.equal(mid([3, 8, 2]), 3);
  assert.ok(Number.isNaN(mid([])));
  assert.deepEqual(sample, [91, 77.2, 90.2, 78.3]);
});

test('破名存档、败退次数与七窍旧钉彼此独立，倒序重放不改变同种子结果', async () => {
  const play = await boutRoom();
  const opt = { who: 'read', seed: 20261234, every: 6, tries: 0 };
  const first = await play('paper', opt);
  const known = await play('paper', opt, true);
  assert.equal(first.namedAtStart, false);
  assert.equal(known.namedAtStart, true);
  const retry = { ...opt, tries: 3 };
  const nails = await play('qiao', retry);
  const repeated = await play('paper', retry);
  assert.equal(repeated.tries, 3);
  assert.equal(repeated.namedAtStart, false);
  assert.deepEqual(await play('qiao', retry), nails);
  assert.deepEqual(await play('paper', opt, true), known);
  assert.deepEqual(await play('paper', opt), first);
});

test('同一组首遇种子连续试打或分两个进程逐项相同，--one 仍接受六元参数', async (t) => {
  const run = promisify(execFile);
  const dir = await mkdtemp(path.join(tmpdir(), 'bout-room-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const out = path.join(dir, 'result.json');
  const cli = path.join(ROOT, 'tools/bouts.mjs');
  const { stdout } = await run(process.execPath, [cli, '--one', JSON.stringify(['paper', 'read', 6, 20261224, 11, 0])]);
  await run(process.execPath, [
    cli,
    'paper',
    '--who',
    'read',
    '--n',
    '11',
    '--from',
    '20261224',
    '--jobs',
    '2',
    '--out',
    out,
  ]);
  const paired = JSON.parse(await readFile(out, 'utf8'));
  assert.equal(paired.length, 11);
  assert.deepEqual(paired, JSON.parse(stdout));
  assert.ok(paired.every((r, i) => r.seed === 20261224 + i && r.namedAtStart === false));
});
