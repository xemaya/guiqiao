// Many fights with the bosses, by hands that keep to one way of fighting (tools/duel.js), and what came of it.
//   node tools/bouts.mjs four,paper --who two,chopL,read --n 20 --every 6 --from 1 --jobs 3   (from: the first seed)
//   node tools/bouts.mjs four@lei,learn@ge ...            against one of those on the way
//   node tools/bouts.mjs kun:dove+dove,paper:gong ...    the same against a handful of foes on flat ground instead of the boss
// Prints for each: how many were won, the middle time, the middle number of times she was hit, and how often she was not hit at all.
import { execFile } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { ROOT } from './headless.mjs';
import { boutRoom, mid } from './bout-room.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i < 0 ? d : process.argv[i + 1];
};
// --tries sets the failure count independently of Hui's story state.
// --named starts paper with the name already broken. All other progress is fresh.
const named = process.argv.includes('--named');
if (process.argv.includes('--help')) {
  console.log(`node tools/bouts.mjs [four,paper] [--who two,chopL,read] [--n 20] [--from 20261224] [--every 6] [--jobs 2]
    [--tries 0] [--named] [--out 结果.json]
普通档每个种子从独立游戏进场，自动玩家可喝药。--tries 只设败退次数，七窍旧钉清空。
惠施默认未破名，--named 切换到已破名。用时只计胜局，偶数样本取上中位。`);
  process.exit(0);
}

if (process.argv.includes('--one')) {
  const [name, who, every, from, n, tries = 0, known = named] = JSON.parse(arg('one')),
    [road, crowd] = name.split(':'),
    [id, mid] = road.split('@'),
    foes = crowd && crowd.split('+').map((k, i) => [k, (i & 1 ? -1 : 1) * (330 + (i >> 1) * 110)]),
    at = { four: 11300, ding: 17470, ze: 5600, jing: 9000, kun: 17800, qiao: 10000, paper: 4000 }[id],
    play = await boutRoom();
  const L = [];
  for (let i = 0; i < n; i++)
    L.push({ ...(await play(id, { who, every, seed: from + i, tries, foes, at, mid }, known)), id: name });
  await new Promise((done) => process.stdout.write(JSON.stringify(L) + '\n', done));
  process.exit(0);
}

const ids = (
    process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'four,ding,ze,jing,kun,qiao,paper'
  ).split(','),
  hands = arg('who', 'two,chopL,mix,light,read').split(','),
  pace = arg('every', '6').split(',').map(Number),
  n = +arg('n', 20),
  tries = +arg('tries', 0),
  part = 10,
  todo = [],
  batches = [];
for (const id of ids)
  for (const who of hands)
    for (const e of pace)
      for (let i = 0; i < n; i += part)
        todo.push([id, who, e, +arg('from', 20261224) + i, Math.min(part, n - i), tries, named]);
const run = promisify(execFile);
let next = 0;
async function worker() {
  while (next < todo.length) {
    const i = next++;
    const { stdout } = await run(
      process.execPath,
      [path.join(ROOT, 'tools/bouts.mjs'), '--one', JSON.stringify(todo[i])],
      {
        maxBuffer: 1 << 26,
      },
    );
    batches[i] = JSON.parse(stdout);
  }
}
await Promise.all(Array.from({ length: +arg('jobs', 4) }, worker));
const got = batches.flat();
if (arg('out')) await writeFile(arg('out'), JSON.stringify(got) + '\n');
const visit = ids.includes('paper') ? '，惠施' + (named ? '已破名' : '未破名') : '';
console.log('预设败退 ' + tries + ' 次' + visit + '。偶数样本取上中位。');
console.log('梦 打法 节拍 | 归零 | 用时 | 受击 | 零受击 | 掉血 | 格 精格 无厚 | 破 | 保护 归鞘 | 药');
for (const id of ids)
  for (const who of hands)
    for (const e of pace) {
      const L = got.filter((r) => r.id === id && r.who === who && r.every === e),
        W = L.filter((r) => r.over);
      console.log(
        `${id.padEnd(Math.max(5, ...ids.map((k) => k.length)))} ${who.padEnd(6)} ${String(e).padEnd(2)} | ${W.length}/${L.length} | ${mid(W.map((r) => r.t))} | ${mid(L.map((r) => r.hits))} | ${W.filter((r) => !r.hits).length} | ${mid(L.map((r) => r.lost))} | ${['foils', 'fines', 'passes'].map((k) => mid(L.map((r) => r[k]))).join(' ')} | ${mid(L.map((r) => r.opens))} | ${mid(L.map((r) => r.safe))} ${mid(L.map((r) => r.seq))} | ${mid(L.map((r) => r.sips))}${L.some((r) => r.nan) ? ' 坐标坏了' : ''}`,
      );
    }
