// Compare boss encounters in the actual practice ring. See docs/敌人/首领战对照.md.
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { practice, ROOT } from './guard/hands.mjs';
import { fight } from './guard/bout.mjs';

const hands = ['j', 'kl', 'read', 'hold', 'one'];
const usage = `node tools/guard-scan.mjs [lei,niao,qiao] [--who j,kl,read] [--from 20261224] [--n 1]
    [--every 6] [--max 180] [--no-drink] [--out 结果.json] [--root 另一工作树] [--list]
j 贴近连按 J，kl 只穿一次就归，read 针对，hold 按住 J，one 一穿一归且没气时补 J。
默认全体。--max 按秒，--every 按 60 Hz 帧，--out - 只输出 JSON。`;

export function options(args) {
  const { values: v, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: Object.fromEntries([
      ...['who', 'from', 'n', 'every', 'max', 'out', 'root'].map((k) => [k, { type: 'string' }]),
      ...['help', 'list', 'no-drink'].map((k) => [k, { type: 'boolean' }]),
    ]),
  });
  const number = (k, d) => {
    const n = Number(v[k] ?? d);
    if (!Number.isSafeInteger(n) || n < (k === 'from' ? 0 : 1)) throw Error('无效参数 --' + k);
    return n;
  };
  if (positionals.length > 1) throw Error(usage);
  const who = (v.who ?? 'j,kl,read').split(',');
  if (who.some((w) => !hands.includes(w))) throw Error(usage);
  return {
    keys: positionals[0]?.split(','),
    who,
    from: number('from', 20261224),
    n: number('n', 1),
    every: number('every', 6),
    max: number('max', 180),
    drink: !v['no-drink'],
    root: path.resolve(v.root ?? ROOT),
    out: v.out,
    help: v.help,
    list: v.list,
  };
}

function median(values) {
  if (!values.length) return '—';
  const sorted = values.sort((a, b) => a - b),
    i = (sorted.length - 1) / 2;
  return +((sorted[Math.floor(i)] + sorted[Math.ceil(i)]) / 2).toFixed(1);
}

function progress(rows) {
  switch (rows[0].key) {
    case 'ge':
      return '胸缝' + median(rows.map((r) => r.special.chest)) + '/3';
    case 'hai':
      return '关节剩' + median(rows.map((r) => Object.values(r.special.jointsLeft).reduce((a, b) => a + b, 0))) + '/6';
    case 'qiao':
      return '钉' + median(rows.map((r) => r.special.nails)) + '/7 兜' + median(rows.map((r) => r.special.mercy));
    case 'paper':
      return (
        '景' + median(rows.map((r) => r.special.scenes.length)) + '/3 兜' + median(rows.map((r) => r.special.mercy))
      );
    default:
      return null;
  }
}

export function summary(rows) {
  const special = progress(rows),
    won = rows.filter((r) => r.won),
    failed = rows.filter((r) => !r.won),
    dead = failed.filter((r) => r.end === 'dead').length;
  return {
    key: rows[0].key,
    who: rows[0].who,
    wins: won.length,
    deaths: dead,
    timeouts: failed.length - dead,
    seconds: median(won.map((r) => r.seconds)),
    hp: median(rows.map((r) => r.hp)),
    lost: median(rows.map((r) => r.lost)),
    sips: median(rows.map((r) => r.sips)),
    left: median(failed.map((r) => r.bossHP)),
    returned: median(rows.map((r) => r.returned)),
    mechanism: special ? '—' : median(rows.map((r) => r.breaches ?? r.mechanism)),
    poise: median(rows.map((r) => r.poise)),
    off: median(rows.map((r) => r.off)),
    noBreakWins: special ? '—' : won.filter((r) => !(r.breaches ?? r.mechanism)).length,
    special,
  };
}

// Compare only common wins, paired by seed. A quick death is never a fast kill.
export function paired(rows) {
  const read = new Map(rows.filter((r) => r.who === 'read').map((r) => [r.key + '/' + r.seed, r]));
  const groups = new Map();
  for (const r of rows) {
    const ref = read.get(r.key + '/' + r.seed);
    if (!ref || r.who === 'read') continue;
    const group = r.key + '/' + r.who;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push([r, ref]);
  }
  return Array.from(groups.values(), (pairs) => {
    const both = pairs.filter(([r, ref]) => r.won && ref.won);
    return {
      key: pairs[0][0].key,
      who: pairs[0][0].who,
      matched: pairs.length,
      bothWon: both.length,
      secondsSaved: median(both.map(([r, ref]) => r.seconds - ref.seconds)),
      lossSaved: median(both.map(([r, ref]) => r.lost - ref.lost)),
      hpGain: median(both.map(([r, ref]) => ref.hp - r.hp)),
    };
  });
}

async function main(o) {
  if (o.help) return console.log(usage);
  const room = await practice(o.root);
  if (o.list) return room.cast.forEach((c) => console.log(c.key, c.rank, c.name));
  const keys = o.keys ?? room.cast.map((c) => c.key);
  if (keys.some((key) => !room.cast.some((c) => c.key === key))) throw Error('无效首领，--list 查看名单');
  if (new Set(keys).size !== keys.length || new Set(o.who).size !== o.who.length) throw Error('首领或打法重复');
  const git = (cwd, ...args) => {
    try {
      return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
      return null;
    }
  };
  const report = {
    revision: git(o.root, 'rev-parse', 'HEAD'),
    changes: git(o.root, 'status', '--short', '--', 'src', 'tools'),
    scannerRevision: git(ROOT, 'rev-parse', 'HEAD'),
    scannerChanges: git(ROOT, 'status', '--short', '--', 'tools/bot.js', 'tools/guard-scan.mjs', 'tools/guard'),
    node: process.version,
    rows: [],
    summary: [],
  };
  if (o.out !== '-')
    console.log(
      '首领 打法 胜 死 超时 | 胜时秒 血 损 药 败余敌血 | 反弹命中 机制破防 失衡 短停 | 未走机制取胜 特殊进度',
    );
  for (const key of keys)
    for (const who of o.who) {
      const group = [];
      for (let i = 0; i < o.n; i++) group.push(await fight(room, { ...o, key, who, seed: o.from + i }));
      const s = summary(group);
      report.rows.push(...group);
      report.summary.push(s);
      if (o.out !== '-')
        console.log(
          key,
          who,
          s.wins,
          s.deaths,
          s.timeouts,
          '|',
          s.seconds,
          s.hp,
          s.lost,
          s.sips,
          s.left,
          '|',
          s.returned,
          s.mechanism,
          s.poise,
          s.off,
          '|',
          s.noBreakWins,
          s.special || '',
        );
    }
  report.pairs = paired(report.rows);
  if (o.out === '-') console.log(JSON.stringify(report));
  else if (o.out) {
    await mkdir(path.dirname(o.out), { recursive: true });
    await writeFile(o.out, JSON.stringify(report, null, 2) + '\n');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await main(options(process.argv.slice(2)));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
