// Compare the pressure of real attacks in the practice ring without a browser.
// node tools/tempo.mjs --root ../old --who idle,j,read --out .shots/tempo-old.json
// node tools/tempo.mjs --baseline .shots/tempo-old.json --out .shots/tempo-new.json
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { ROOT, practice } from './guard/hands.mjs';
import { meter } from './tempo-meter.mjs';

const usage = `node tools/tempo.mjs [lei,four,kun] [--who idle,j,read] [--seconds 30] [--max 90]
    [--every 6] [--n 1] [--from 20261224] [--root 另一工作树] [--baseline 旧报告.json] [--out 新报告.json]
--list 查看试招场名单。默认所有首领，idle 不动，j 贴身连按 J，read 按弱点打。关闭无敌，不主动喝药，首试，指定初距 560。
每局采样 --seconds 个可操作世界秒，或到玩家死亡、首领战结束、--max 模拟实秒。开窗和短停仍计入战斗秒。
轮数按真正发动攻击的招式计，出手按发生可伤判定或弹体生效的世界步去重。多帧同一刀、同时发出的同种弹幕、同一步落地和地波各只算一次。
有效指实际命中、格挡、穿过判定或主动打回的出手。反弹按枚计，会和格挡重叠。静止和空等的口径见 JSON 的 method。
--out - 仅输出 JSON。--baseline 继承旧报告的参数，可取同种子子集。变化量按每局新减旧，再取中位数。`;

const method = {
  clocks:
    'real 为 60 Hz 模拟实秒，world 为实际 world(dt) 累积。combatReal 与 combat 去除失去控制、对白和换相演出。freezeReal 是战斗实秒内的停顿。',
  actions:
    'actions 为至少形成一次可伤判定的招式执行次数。连续技按试招场登记的招式归组，未登记的伤害段回退到所属动作协程。effectiveActions 只取其中有有效接触的轮次。同一轮火雨可以有多个出手时点。',
  releases:
    '每个独立伤害段、每批同时生成的同类弹体在首次可伤时各记一个 event。以首次生效的 world 步合并成 releases。没有伤害判定的提示、换位、宁静音环不算。单一持续攻击多次实际命中可记多次 hit。',
  color:
    'white、red、deflectable 按 event 计，分别是白招、红招或地面危险、仍可被刀打回的红色飞行物。反弹数量包括格挡打回和刀直接打回，不与 foil 相加。contactOnly 为未匹配到已知路径的接触。',
  effective:
    '至少一次命中、格挡、穿过或反弹的出手。无敌导致未生效记 ignored。immune 指仅有无效接触，missed 为截至采样结束仍无接触，可包括仍在飞行的弹体。每10秒以 combat 为分母，提前死亡和通关的截断局请对照 end。',
  free: '非开窗、非短硬直的战斗时间。open 含真破、玉骸金缝和亮钉，off 是另有的短停。近身按中心距 <200，bodyNearPct 也含双剑同伴和纸鸢身段。',
  motion:
    'movePct 在 free 中统计本体中心速度超过 70 单位/秒的比例，单步跳变超过 70 单位另计 warps，排除击退硬直。移动由轨迹估计，含招式冲刺和主动退避，不能直接判定意图。',
  gaps: '各 Gap 为最长连续战斗世界秒，后缀 Real 为模拟实秒。attackGap 为 free 内没有新出手，可含在途攻击。noThreatGap 还排除仍有效的攻击。idleGap 在此基础上排除招式执行期，stillGap 排除显著移动，passiveGap 两者都排除。responseGap 为连续无有效接触的战斗秒，包含开窗和短停。演出打断连续计时。',
  pressure:
    'cuts 按实际挥刀触及的非灯目标去重，bodyCuts 排除纸人等替身。attackedGap 是 free 内最近 0.38 秒触及过本体且没有新出手的连续时间，pinnedGap 还要求静止且无在途攻击。unanswered 为未出手、无有效接触且未开窗短停期间累计的连续碰刀数。',
};

const series = [
  'real',
  'combatReal',
  'world',
  'combat',
  'free',
  'actions',
  'effectiveActions',
  'actionsPer10',
  'releases',
  'effective',
  'per10',
  'effectivePer10',
  'hit',
  'foil',
  'pass',
  'reflected',
  'lost',
  'attackGap',
  'responseGap',
  'attackGapReal',
  'responseGapReal',
  'missed',
  'immune',
  'passiveGap',
  'idleGap',
  'stillGap',
  'attackedGap',
  'pinnedGap',
  'unanswered',
  'distance',
  'nearPct',
  'bodyNearPct',
  'movePct',
  'openPct',
  'offPct',
  'mutedVolleys',
  'unclassified',
];
const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b),
    n = sorted.length;
  return n ? +((sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2).toFixed(2) : null;
};
const trial = (r) => [r.key, r.who, r.seed].join('/');
export function summarize(rows, baseline) {
  const groups = new Map(),
    previous = new Map(baseline?.rows.map((r) => [trial(r), r]));
  for (const r of rows) {
    const key = r.key + '/' + r.who;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
    if (baseline && !previous.has(trial(r))) throw Error('旧报告没有 ' + trial(r));
  }
  return Array.from(groups.values(), (L) => {
    const stats = (delta) =>
      Object.fromEntries(
        series.map((k) => [
          k,
          median(
            L.map((r) => {
              const prior = previous.get(trial(r))?.[k];
              return delta ? (Number.isFinite(prior) && Number.isFinite(r[k]) ? r[k] - prior : null) : r[k];
            }),
          ),
        ]),
      );
    return {
      key: L[0].key,
      who: L[0].who,
      n: L.length,
      dead: L.filter((r) => r.end === 'dead').length,
      won: L.filter((r) => r.end === 'win').length,
      cap: L.filter((r) => r.end === 'cap').length,
      ...stats(false),
      ...(baseline && { delta: stats(true) }),
    };
  });
}
export function options(args) {
  const { values: v, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: Object.fromEntries([
      ...['who', 'n', 'root', 'max', 'seconds', 'every', 'from', 'out', 'baseline'].map((k) => [k, { type: 'string' }]),
      ...['list', 'help'].map((k) => [k, { type: 'boolean' }]),
    ]),
  });
  const list = (value) => {
    const items = value.split(',');
    if (items.includes('') || new Set(items).size !== items.length) throw Error('重复或空白项');
    return items;
  };
  if (positionals.length > 1) throw Error(usage);
  const who = v.who === undefined ? undefined : list(v.who);
  if (who?.some((s) => !['idle', 'j', 'read'].includes(s))) throw Error('未知打法');
  for (const k of ['from', 'n', 'max', 'seconds', 'every'])
    if (v[k] !== undefined) {
      if (!/^\d+$/.test(v[k]) || !Number.isSafeInteger(+v[k]) || +v[k] < (k === 'from' ? 0 : 1))
        throw Error('无效参数 --' + k);
      v[k] = Number(v[k]);
    }
  return { ...v, who, keys: positionals[0] && list(positionals[0]), root: path.resolve(v.root ?? ROOT) };
}
const git = (cwd, ...args) => {
  try {
    return execFileSync('git', ['--no-optional-locks', ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
};
async function fingerprint() {
  const hash = createHash('sha256');
  for (const file of ['bot.js', 'guard/hands.mjs', 'tempo-meter.mjs', 'tempo.mjs'])
    hash.update(await readFile(new URL(file, import.meta.url)));
  return hash.digest('hex');
}
export async function sample(room, { key, who, seed, every, seconds, max }) {
  const cast = room.cast.find((c) => c.key === key);
  if (!cast) throw Error('未知首领 ' + key + '，用 --list 查看');
  const env = await room.enter(key, seed),
    { g, b, bot } = env,
    p = g.player,
    hand = who === 'idle' ? null : bot.tactics.hand({ key, who, every, drink: false }),
    m = meter(env, key, hand, cast);
  for (let f = 0; f < max * 60 && m.time < seconds - 1e-6 && !b.over && !b.parting && !p.dead; f++) m.tick(f);
  return {
    key,
    who,
    seed,
    end: p.dead ? 'dead' : b.over || b.parting ? 'win' : m.time >= seconds - 1e-6 ? 'sample' : 'cap',
    hp: Math.round(p.hp),
    left: Math.round(b.hp),
    phase: b.phase,
    ...m.result(),
  };
}
async function main(v) {
  if (v.help) return console.log(usage);
  const baseline = v.baseline && JSON.parse(await readFile(v.baseline, 'utf8'));
  if (v.out && v.out !== '-' && v.baseline && path.resolve(v.out) === path.resolve(v.baseline))
    throw Error('输出路径与旧报告相同');
  const room = await practice(v.root);
  if (v.list) return room.cast.forEach((c) => console.log(c.key, c.rank, c.name));
  const d = baseline?.params || {},
    params = {
      keys: v.keys ?? d.keys ?? room.cast.map((c) => c.key),
      who: v.who ?? d.who ?? ['idle', 'j'],
      from: v.from ?? d.from ?? 20261224,
      n: v.n ?? d.n ?? 1,
      every: v.every ?? d.every ?? 6,
      max: v.max ?? d.max ?? 90,
      seconds: v.seconds ?? d.seconds ?? 30,
    };
  const result = {
    schema: 1,
    root: git(v.root, 'rev-parse', 'HEAD'),
    changes: git(v.root, 'status', '--short', '--', 'src', 'tools'),
    pilot: git(ROOT, 'rev-parse', 'HEAD'),
    fingerprint: await fingerprint(),
    params,
    method,
    rows: [],
  };
  if (
    baseline &&
    (baseline.schema !== result.schema ||
      baseline.fingerprint !== result.fingerprint ||
      ['every', 'seconds', 'max'].some((k) => params[k] !== d[k]))
  )
    throw Error('采样口径或控制器版本不同，请用同一个扫描器重跑旧版本');
  if (
    ![params.n, params.seconds, params.every, params.max].every((n) => Number.isSafeInteger(n) && n > 0) ||
    !Number.isSafeInteger(params.from) ||
    params.from < 0 ||
    !params.who.every((w) => ['idle', 'j', 'read'].includes(w))
  )
    throw Error('采样参数错误');
  const matched = baseline && new Set(baseline.rows.map(trial));
  for (const key of params.keys)
    for (const who of params.who)
      for (let i = 0; i < params.n; i++) {
        const spec = { ...params, key, who, seed: params.from + i };
        if (matched && !matched.has(trial(spec))) throw Error('旧报告没有 ' + trial(spec));
        result.rows.push(await sample(room, spec));
      }
  result.summary = summarize(result.rows, baseline);
  if (baseline) result.baseline = { root: baseline.root, changes: baseline.changes };
  if (v.out !== '-') {
    console.log(
      '首领 打法 样本 死 胜 | 实秒 战斗秒 | 轮数 出手 有效 命中 格 弹回 | 最长出手间隔 无有效接触 空等 站定 受压 | 近身% 移动% 开% 停% | 最多挨刀',
    );
    for (const r of result.summary) {
      console.log(
        r.key,
        r.who,
        r.n,
        r.dead,
        r.won,
        '|',
        r.real,
        r.combat,
        '|',
        r.actions,
        r.releases,
        r.effective,
        r.hit,
        r.foil,
        r.reflected,
        '|',
        r.attackGap,
        r.responseGap,
        r.idleGap,
        r.stillGap,
        r.attackedGap,
        '|',
        r.nearPct,
        r.movePct,
        r.openPct,
        r.offPct,
        '|',
        r.unanswered,
      );
      if (r.delta)
        console.log(
          '  Δ 每10战斗秒轮数',
          r.delta.actionsPer10,
          '出手',
          r.delta.per10,
          '有效',
          r.delta.effectivePer10,
          '最长出手间隔',
          r.delta.attackGap,
          '受压',
          r.delta.attackedGap,
          '移动百分点',
          r.delta.movePct,
        );
    }
  }
  if (v.out === '-') console.log(JSON.stringify(result));
  else if (v.out) {
    await mkdir(path.dirname(v.out), { recursive: true });
    await writeFile(v.out, JSON.stringify(result, null, 2) + '\n');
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
