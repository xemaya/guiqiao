// 加一个梦只要一个文件夹和顺序表里的一个名字：把 tools/empty-dream 放进一份拷贝里，不碰别的文件，从标题走进去、走出来，路过它的人也照常往下走。
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { ROOT } from '../tools/headless.mjs';
import { ORDER } from '../src/dreams/index.js';

const run = promisify(execFile);

// 标题选第三个梦走到底；再从它前面那个梦的门出去，看是不是落进它
const walk = `
import { boot } from './tools/headless.mjs';
import { ORDER, REST } from './src/dreams/index.js';
import { ALL } from './src/save.js';
const G = await boot(), { g } = G, at = ORDER.findIndex((d) => d.id === 'empty'), log = {};
const go = (sec) => { for (let i = 0; i < sec * 60; i++) g.tick(1 / 60); };
g.fast = false; g.god = true;
g.save.put({ reach: 'empty', learnt: 1 }); g.flow.title(); log.title = g.ui.title.innerHTML.includes('空');
g.flow.start(String(at)); log.from = g.dream.id;
for (let n = 0; n < 60 && g.dream.id === 'empty'; n++) { G.bot.set(1, 0); if (n === 3) log.foes = g.foes.length; go(0.5); }
log.to = g.dream.id;
g.load(ORDER[at - 1].id); g.mode = 'play';
g.save.tell(REST.id + '.' + ORDER[at - 1].id, ALL); // 庭院今晚已经说过了，不绕过去
g.flow.leave(); go(4);
log.into = [g.mode, g.dream.id];
console.log(JSON.stringify(log)); process.exit(0);
`;

test('空的梦：只加一个文件夹和一个名字，就能走进去、走到底、走出来', { timeout: 60000 }, async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'guiqiao-'));
  try {
    for (const d of ['src', 'tools', 'tests', 'package.json'])
      cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
    for (const d of ['assets', 'docs', 'node_modules']) symlinkSync(path.join(ROOT, d), path.join(dir, d));
    cpSync(path.join(ROOT, 'tools/empty-dream'), path.join(dir, 'src/dreams/empty'), { recursive: true });
    const list = path.join(dir, 'src/dreams/index.js'),
      was = readFileSync(list, 'utf8'),
      now =
        "import empty from './empty/index.js';\n" + was.replace(/ORDER = \[(\w+), (\w+), /, 'ORDER = [$1, $2, empty, ');
    assert.match(now, /ORDER = \[\w+, \w+, empty, /, '顺序表换了写法，这个测试也要跟着换');
    writeFileSync(list, now);

    const { NODE_TEST_CONTEXT: _, ...env } = process.env; // left in, a test inside a test is skipped without a word
    const node = (...a) => run(process.execPath, a, { cwd: dir, env, maxBuffer: 1 << 26 });
    const [seen, auto, checks] = await Promise.all([
      node('--input-type=module', '-e', walk).then((r) => JSON.parse(r.stdout)),
      node('tools/runs.mjs', 'empty-稳').then((r) => JSON.parse(r.stdout)),
      node('--test', 'tests/levels.test.mjs', 'tests/story.test.mjs', 'tests/save.test.mjs'),
    ]);
    assert.deepEqual(seen, { title: true, from: 'empty', foes: 2, to: ORDER[2].id, into: ['play', 'empty'] });
    assert.match(JSON.stringify(auto.result.log), /通关/);
    assert.match(checks.stdout, /empty: 每个敌人脚下都有地/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
