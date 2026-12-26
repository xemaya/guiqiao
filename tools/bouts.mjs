// Many fights with the bosses, by hands that keep to one way of fighting (tools/duel.js), and what came of it.
//   node tools/bouts.mjs four,paper --who two,chopL,read --n 20 --every 6 --from 1 --jobs 3   (from: the first seed)
//   node tools/bouts.mjs four@lei,learn@ge ...            against one of those on the way
//   node tools/bouts.mjs kun:dove+dove,paper:shade ...    the same against a handful of foes on flat ground instead of the boss
// Prints for each: how many were won, the middle time, the middle number of times she was hit, and how often she was not hit at all.
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import vm from 'node:vm';
import { ROOT, RING, boot } from './headless.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i < 0 ? d : process.argv[i + 1];
};
const mid = (L) => (L.length ? L.sort((a, b) => a - b)[Math.floor((L.length - 1) / 2)] : NaN);

if (process.argv.includes('--one')) {
  const [name, who, every, from, n, tries] = JSON.parse(arg('one')),
    [road, crowd] = name.split(':'),
    [id, mid] = road.split('@'),
    foes = crowd && crowd.split('+').map((k, i) => [k, (i & 1 ? -1 : 1) * (330 + (i >> 1) * 110)]),
    at = { four: 11300, ding: 17470, ze: 5600, jing: 9000, kun: 17800, qiao: 10000, paper: 4000 }[id],
    G = await boot({ also: RING });
  G.g.render = () => {};
  vm.runInThisContext(await readFile(path.join(ROOT, 'tools/duel.js'), 'utf8'), { filename: 'duel.js' });
  const L = [];
  for (let i = 0; i < n; i++)
    L.push({ ...globalThis.duel(id, { who, every, seed: from + i, tries, foes, at, mid }), id: name });
  console.log(JSON.stringify(L));
  process.exit(0);
}

const ids = (process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'four,ding,ze,jing,kun,qiao,paper').split(
    ',',
  ),
  hands = arg('who', 'two,chopL,mix,light,read').split(','),
  pace = arg('every', '6').split(',').map(Number),
  n = +arg('n', 20),
  tries = +arg('tries', 0),
  part = 10,
  todo = [],
  got = [];
for (const id of ids)
  for (const who of hands)
    for (const e of pace)
      for (let i = 0; i < n; i += part)
        todo.push([id, who, e, +arg('from', 20261224) + i, Math.min(part, n - i), tries]);
const run = promisify(execFile),
  worker = async () => {
    for (let t; (t = todo.shift());)
      got.push(
        ...JSON.parse(
          (
            await run(process.execPath, [path.join(ROOT, 'tools/bouts.mjs'), '--one', JSON.stringify(t)], {
              maxBuffer: 1 << 26,
            })
          ).stdout,
        ),
      );
  };
await Promise.all(Array.from({ length: +arg('jobs', 4) }, worker));
if (arg('out')) await writeFile(arg('out'), JSON.stringify(got));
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
