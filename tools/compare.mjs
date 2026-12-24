// Is this build still the same game?
//   node tools/compare.mjs --save   plays every run and keeps the numbers in .shots/compare.json
//   node tools/compare.mjs          plays them again and says, for each, whether movement, picture, page and sound are still identical
// Use it around a change that must not be felt. After a change that is meant to be felt, save again.
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { ROOT } from './headless.mjs';
import { RUNS } from './runs.mjs';

const run = promisify(execFile),
  file = path.join(ROOT, '.shots/compare.json');
export async function playAll(names = Object.keys(RUNS)) {
  const long = ['流程', '起落'],
    out = {},
    todo = [...names.filter((n) => long.includes(n)), ...names.filter((n) => !long.includes(n))]; // the two long ones start first
  const worker = async () => {
    for (let n; (n = todo.shift()); )
      out[n] = JSON.parse(
        (await run(process.execPath, [path.join(ROOT, 'tools/runs.mjs'), n], { maxBuffer: 1 << 26 })).stdout,
      );
  };
  await Promise.all(Array.from({ length: Math.min(6, Math.max(1, availableParallelism() - 2)) }, worker));
  return names.map((n) => out[n]);
}

if (process.argv[1] && process.argv[1].endsWith('compare.mjs')) {
  const now = await playAll();
  if (process.argv.includes('--save')) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(now));
    for (const r of now) console.log(r.name.padEnd(12), JSON.stringify(r.result.log));
    console.log('存下了', file);
  } else {
    const was = Object.fromEntries(JSON.parse(await readFile(file, 'utf8')).map((r) => [r.name, r]));
    let bad = 0;
    for (const r of now) {
      const w = was[r.name];
      if (!w) {
        console.log(r.name.padEnd(12), '新增');
        continue;
      }
      const off = r.keys
        .map((k, i) => {
          const at = w.trail.findIndex((t, j) => !r.trail[j] || t[i] !== r.trail[j][i]);
          return at < 0 && w.trail.length === r.trail.length
            ? null
            : `${k}（第 ${Math.max(0, at) * 5}–${Math.max(0, at) * 5 + 5} 秒起）`;
        })
        .filter(Boolean);
      if (off.length) bad++;
      console.log(
        r.name.padEnd(12),
        off.length ? '变了：' + off.join('、') + '  ' + JSON.stringify(r.result.log) : '一样',
      );
    }
    console.log(bad ? `${bad} 段变了` : '全部一样');
    process.exit(bad ? 1 : 0);
  }
}
