// Run the same keyboard hands against a target checkout, without a browser, persistent saves, manual drinks or an invincibility cheat.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import vm from 'node:vm';
import { ROOT } from './guard/hands.mjs';
import { meter } from './tempo-meter.mjs';

const usage = `node tools/challenge-scan.mjs [hou,shuang,niao] [--root 游戏树] [--mode normal,challenge]
    [--who idle,j,read,readU] [--tries 0,3] [--n 1] [--from 20261224] [--every 6] [--max 120] [--cap 50] [--out 报告.json]
默认普通首试、全员、idle 站立 / j 贴近连按 / read 针对手，不按 H，保留游戏原有的拾药、击杀回血和序幕保底。可另选 readU 开窗后有气按 U、kl 穿归、one 穿归夹 J。
每局全新试招，重试仅设失败次数，七窍不继承钉。--max 为模拟实秒。--cap 只设统计阈值（含等号），不改游戏。--out - 仅输出 JSON。`;
const method = {
  life: '从交手开始按 60 帧一秒采样，含演出和顿帧。first1 为累计扣到总血 1% 的秒数，未到为 null。framePct 与 secondPct 分别为单帧和滑动 60 帧的最大净损血百分比，含跨破守和多个部位的落刀。与整轮追击 maxPct 分开看。',
  recovery:
    '未主动喝药。hero.regained 为逐帧玩家血量净增加之和（拾取、击杀、教学保底均计入，同帧受击回血可能抵消）。total.lost 是攻击实际扣除总量。',
  pre: '至第一次 breachCount 增长的世界步末，bossLost 截到开破前。未真破和特殊战统计到本局结束。首领出招、有效接触和位移沿用 tempo-meter。英雄 J 含重击，K 起穿，L 启动归鞘，U 成功起手。英雄 path 为实移路程，含击退，忽略单步跳变超过 70 的位移。steer 为给方向的战斗秒。',
  damage:
    '仅计首领本人总血的实际下降。开破之前同帧已扣的 before 另记，开破后同帧 same 和化蝶 u 均已包含在 damage 内。pct、excess 按本局首领满血计百分点。outside 为所有窗外净扣血。',
  summary:
    '按难度、预设失败次数、手法和机制分组。winReal 只对胜场计均值。empty 为零伤窗数，atCap 为达到 --cap 的窗数，over 为越过实际血线的窗数，longest 为最长 usable。',
  budget:
    'allowed 为开破时扣除阶段线与本窗下限后的血量，over 为越过下限的实际血量。gap 和 nearest 取首领本体、纸鸢身段或双剑任一人的中心距离，分别记录开破瞬间和窗内最近值。delay 为首次实扣前经过的世界秒，follow 为开破帧过后第一次实扣距开破的世界秒。largest 为单笔最大实扣。',
  time: 'real 按 60Hz 模拟实秒。world 为实际 world(dt) 累计，含归鞘慢动作，停帧和化蝶不走。usable 为真破中可控且仍有可扣血量的世界秒，含走近与出招动作，排除归鞘演出、受伤、换相地板和挑战上限后的收势。',
};
const fields =
  'real world combat actions effectiveActions releases white red deflectable effective hit foil pass reflected lost path movePct bodyCuts offPct'.split(
    ' ',
  );
const round = (n) => Math.round(n * 1000) / 1000;
const observe = (obj, key, fn) => {
  const original = obj[key];
  if (original)
    obj[key] = function (...args) {
      return fn(args, () => original.apply(this, args));
    };
};

// Like guard/hands, keep this checkout's controller fixed. Enter the requested difficulty *before* boss construction.
export async function arena(root = ROOT) {
  const { boot, RING } = await import(pathToFileURL(path.resolve(root, 'tools/headless.mjs')));
  const base = await boot({ also: RING });
  const bot = new vm.Script(await readFile(new URL('./bot.js', import.meta.url), 'utf8'), { filename: 'bot.js' });
  async function fresh(seed) {
    for (const k of Object.keys(base.store)) delete base.store[k];
    base.reseed();
    base.seedWorld(seed);
    const g = (globalThis.__g = new base.g.constructor(base.g.canvas, base.g.r.detail));
    bot.runInThisContext();
    while (g.mode === 'boot') await new Promise((resolve) => setImmediate(resolve));
    await g.paintings();
    base.seedWorld(seed);
    return g;
  }
  return {
    cast: ring.cast().filter((c) => c.sort !== 'foe'),
    async enter(key, seed, mode, tries) {
      const challenge = mode === 'challenge',
        spec = { who: [[key, 1]], dist: 560, phase: 1, challenge, tries };
      // Dun.got is shared across games. A genuine first visit clears it before an independent retry.
      if (key === 'qiao' && tries) ring.enter(await fresh(seed), { ...spec, tries: 0 });
      const g = await fresh(seed);
      const { boss: b } = ring.enter(g, spec);
      if (!!g.challenge !== challenge) throw Error(key + ' 试招场未启用 ' + mode + '，请检查 --root');
      if (
        g.god ||
        g.tries !== tries ||
        !b ||
        b.hp !== b.maxHp ||
        g.player.hp !== g.player.maxHp ||
        (key === 'qiao' && b.marks_)
      )
        throw Error(key + ' 入场条件不符');
      return { g, b, bot: globalThis.bot };
    },
  };
}

// A stagger alone is not a breach. Observe the owner's balance, including damage settled outside world() by U or L.
export function openings({ g, b }, cap, first) {
  const p = g.player,
    windows = [],
    pct = (d) => (d * 100) / b.maxHp;
  let w,
    f,
    frameHp,
    world = 0,
    lastHp,
    pending = false;
  const floor = () => Math.max(0, (b.turns?.[b.phase - 1] || 0) * b.maxHp - 0.5, b.breakFloor || 0);
  const gap = () => {
    const dist = (e) => Math.hypot(e.x - p.x, e.cy - p.cy);
    let d = dist(b);
    if (typeof b.big === 'object' && b.big) d = Math.min(d, dist(b.big));
    for (const part of b.segs || []) if (!part.gone) d = Math.min(d, dist(part));
    return Math.round(d);
  };
  function settle(reason) {
    if (!w) return;
    // Individual expose() implementations may tighten the shared limit after breach() and before their first hit.
    if (w.phase === b.phase && reason !== 'next') w.allowed = Math.min(w.allowed, Math.max(0, w.hp - floor()));
    const drop = lastHp - b.hp;
    if (drop > 0) {
      if (f === w.frame) w.same += drop;
      else w.follow ??= world - w.start;
      if (g.combat.ultimate) w.u += drop;
      w.delay ??= world - w.start;
      w.largest = Math.max(w.largest, drop);
    }
    lastHp = b.hp;
    if (!reason)
      reason = b.over || b.parting ? 'won' : b.phase !== w.phase ? 'phase' : b.off ? 'off' : !b.open ? 'closed' : '';
    if (!reason) return;
    const damage = w.hp - b.hp,
      share = pct(damage);
    Object.assign(w, {
      reason,
      real: (f - w.frame) / 60,
      world: world - w.start,
      damage,
      pct: share,
      over: Math.max(0, damage - w.allowed),
      atCap: share + 1e-9 >= cap,
      excess: Math.max(0, share - cap),
    });
    w = null;
  }
  observe(b, 'breach', (_, go) => {
    const n = b.breachCount,
      hp = b.hp;
    const result = go();
    if (b.breachCount > n) {
      if (w) settle('next');
      pending ||= !windows.length;
      lastHp = hp;
      const distance = gap();
      w = {
        frame: f,
        phase: b.phase,
        start: world,
        hp,
        allowed: Math.max(0, hp - floor()),
        gap: distance,
        nearest: distance,
        bank: b.banked,
        before: frameHp - hp,
        same: 0,
        u: 0,
        largest: 0,
        usable: 0,
      };
      windows.push(w);
    }
    return result;
  });
  observe(b, 'hurtBy', (_, go) => {
    const result = go();
    settle();
    return result;
  });
  function after() {
    settle();
    if (pending) {
      first(windows[0].hp);
      pending = false;
    }
  }
  observe(g, 'world', ([dt], go) => {
    if (w) w.nearest = Math.min(w.nearest, gap());
    if (
      w &&
      b.open &&
      b.phase === w.phase &&
      !b.off &&
      b.hp > floor() + 1e-7 &&
      p.ctl &&
      !p.dead &&
      !g.seq &&
      !g.talk.on &&
      !['hurt', 'drink'].includes(p.st)
    )
      w.usable += dt;
    world += dt;
    const result = go();
    after();
    return result;
  });
  return {
    tick(frame, go) {
      f = frame;
      frameHp = b.hp;
      go();
      after();
    },
    finish(end) {
      settle(end);
      return windows;
    },
  };
}

function progress(key, b) {
  if (key === 'ge') return { chest: b.round };
  if (key === 'hai') return { jointsLeft: b.has };
  if (key === 'qiao') return { nails: b.marks_ };
  if (key === 'paper') return { named: b.named, scenes: [...b.broken], contacts: b.met_ };
  if (!b.G?.school) throw Error(key + ' 未识别的守护机制');
  return null;
}

export async function scan(
  room,
  cast,
  { who = 'read', seed = 20261224, mode = 'normal', tries = 0, every = 6, max = 120, cap = 50 } = {},
) {
  const { key } = cast,
    env = await room.enter(key, seed, mode, tries),
    { g, b, bot } = env,
    p = g.player;
  const control =
    who === 'idle' ? null : bot.tactics.hand({ key, who: who === 'readU' ? 'read' : who, every, drink: false });
  const m = meter(env, key, control, cast),
    hero = { J: 0, heavy: 0, K: 0, L: 0, U: 0, path: 0, steer: 0, regained: 0 };
  observe(p, 'swing', ([a], go) => {
    hero.J++;
    if (a.heavy) hero.heavy++;
    return go();
  });
  observe(g, 'onDash', (_, go) => {
    hero.K++;
    return go();
  });
  observe(g, 'sheath', (_, go) => {
    hero.L++;
    return go();
  });
  observe(g.combat, 'activate', (_, go) => {
    const ok = go();
    if (ok) hero.U++;
    return ok;
  });
  observe(g, 'drank', () => {
    throw Error(key + ' 意外喝药');
  });
  observe(g, 'world', (_, go) => {
    const x = p.x,
      y = p.cy,
      t = m.time,
      steering = g.input.x || g.input.y,
      result = go(),
      d = Math.hypot(p.x - x, p.cy - y);
    if (steering) hero.steer += m.time - t;
    if (m.time > t && d <= 70) hero.path += d;
    return result;
  });
  const snapshot = (hp) => {
    const stats = m.result(),
      first = stats.events[0],
      out = { hero: { ...hero }, bossLost: b.maxHp - hp, firstMove: first?.move ?? null, firstAt: first?.at ?? null };
    for (const field of fields) out[field] = stats[field];
    return out;
  };
  let pre;
  const log = openings(env, cap, (hp) => {
    pre = snapshot(hp);
  });
  // Life is observable for all fourteen fights, including those without
  // breach windows. Capture at frame boundaries so multi-part contacts
  // and attacks straddling a transition are measured together.
  const startHp = b.hp;
  const lastSecond = new Float64Array(60).fill(startHp);
  const life = { first1: null, framePct: 0, secondPct: 0 };
  for (let f = 0; f < max * 60 && !b.over && !b.parting && !p.dead; f++) {
    const previous = b.hp;
    log.tick(f, () => {
      if (who === 'readU' && b.open && g.combat.canPrepare()) g.key('ult');
      const hp = p.hp;
      m.tick(f);
      hero.regained += Math.max(0, p.hp - hp);
    });
    const index = f % lastSecond.length;
    if (life.first1 === null && startHp - b.hp >= 0.01 * b.maxHp - 1e-6) life.first1 = (f + 1) / 60;
    life.framePct = Math.max(life.framePct, (100 * (previous - b.hp)) / b.maxHp);
    life.secondPct = Math.max(life.secondPct, (100 * (lastSecond[index] - b.hp)) / b.maxHp);
    lastSecond[index] = b.hp;
  }
  const end = p.dead ? 'dead' : b.parting ? 'pillar' : b.over ? (key === 'paper' ? 'kneel' : 'win') : 'timeout';
  const special = progress(key, b),
    windows = log.finish(end),
    total = snapshot(b.hp);
  if (!special && windows.length !== b.breachCount) throw Error(key + ' 破守计数不一致');
  const row = {
    key,
    mode,
    tries,
    who,
    seed,
    end,
    won: !!(b.over || b.parting) && !p.dead,
    hp: p.hp,
    bossHp: b.hp,
    maxHp: b.maxHp,
    life,
    pre: pre || total,
    total,
  };
  if (special) return { ...row, special };
  const outside = b.maxHp - b.hp - windows.reduce((a, w) => a + w.damage, 0);
  return {
    ...row,
    school: b.G.school,
    outside,
    windows,
    longest: Math.max(0, ...windows.map((w) => w.usable)),
    maxPct: Math.max(0, ...windows.map((w) => w.pct)),
    atCap: windows.filter((w) => w.atCap).length,
  };
}

function describe(r) {
  const { actions, releases, effective, hit, hero } = r.pre;
  const head = [r.key, r.mode, '重试' + r.tries, r.who, r.seed, r.end, round(r.total.real) + 's'].join(' ');
  const actionsTaken = [actions, releases, effective, hit].join('/') + ' J/K/L ' + [hero.J, hero.K, hero.L].join('/');
  const windows = r.windows
    ?.map((w) => w.phase + '相 ' + round(w.pct) + '%' + (w.atCap ? '!' : '') + (w.u ? 'U' : ''))
    .join(', ');
  const tail = r.special ? JSON.stringify(r.special) : '逐窗 ' + (windows || '无') + ' 最长 ' + round(r.longest) + 's';
  const { first1, framePct, secondPct } = r.life;
  const pace = [
    '首扣1%',
    first1 === null ? '—' : round(first1) + 's',
    '峰值(帧/秒)',
    round(framePct) + '%/' + round(secondPct) + '%',
  ];
  return [head, windows ? '首破前' : '全场', '轮/出/接/伤', actionsTaken, tail, ...pace].join(' ');
}

export function summarize(rows) {
  const groups = new Map();
  for (const r of rows) {
    const name = [r.mode, r.tries, r.who, r.special ? 'special' : 'guard'].join('/');
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(r);
  }
  return Array.from(groups, ([name, list]) => {
    const wins = list.filter((r) => r.won),
      windows = list.flatMap((r) => r.windows || []);
    const winReal = wins.length ? round(wins.reduce((s, r) => s + r.total.real, 0) / wins.length) : null;
    const row = { name, bouts: list.length, wins: wins.length, winReal };
    return list[0].special
      ? row
      : {
          ...row,
          windows: windows.length,
          empty: windows.filter((w) => !w.damage).length,
          atCap: windows.filter((w) => w.atCap).length,
          over: windows.filter((w) => w.over > 1e-6).length,
          maxPct: round(Math.max(...list.map((r) => r.maxPct))),
          longest: round(Math.max(...list.map((r) => r.longest))),
        };
  });
}

async function main() {
  const options = { help: { type: 'boolean' } };
  for (const key of ['root', 'mode', 'who', 'tries', 'n', 'from', 'every', 'max', 'cap', 'out'])
    options[key] = { type: 'string' };
  const { values: v, positionals } = parseArgs({ options, allowPositionals: true });
  if (v.help) return console.log(usage);
  const list = (s, allowed) =>
    [...new Set(s.split(','))].map((k) => {
      if (!allowed.includes(k)) throw Error(k + ' 不在可选项内 ' + allowed.join(','));
      return k;
    });
  const cfg = {
    root: path.resolve(v.root || ROOT),
    mode: list(v.mode ?? 'normal', ['normal', 'challenge']),
    who: list(v.who ?? 'idle,j,read', ['idle', 'j', 'kl', 'one', 'read', 'readU']),
    tries: list(
      v.tries ?? '0',
      Array.from({ length: 10 }, (_, n) => String(n)),
    ).map(Number),
    drink: false,
  };
  for (const [k, d] of Object.entries({ from: 20261224, n: 1, every: 6, max: 120, cap: 50 })) {
    const n = Number(v[k] ?? d);
    if (!Number.isSafeInteger(n) || n < (k === 'from' ? 0 : 1) || (k === 'cap' && n > 100))
      throw Error('无效参数 --' + k);
    cfg[k] = n;
  }
  const room = await arena(cfg.root),
    keys = room.cast.map((c) => c.key),
    rows = [];
  cfg.keys = positionals.length ? list(positionals.join(','), keys) : keys;
  for (const key of cfg.keys) {
    const cast = room.cast.find((c) => c.key === key);
    for (const mode of cfg.mode)
      for (const tries of cfg.tries)
        for (const who of cfg.who)
          for (let i = 0; i < cfg.n; i++) {
            const r = await scan(room, cast, { ...cfg, mode, tries, who, seed: cfg.from + i });
            rows.push(r);
            if (v.out !== '-') console.log(describe(r));
          }
  }
  const summary = summarize(rows);
  if (v.out !== '-') console.table(summary);
  if (v.out) {
    const json = JSON.stringify({ cfg, method, summary, rows }, (_, v) => (typeof v === 'number' ? round(v) : v), 2);
    if (v.out === '-') return console.log(json);
    await mkdir(path.dirname(v.out), { recursive: true });
    await writeFile(v.out, json + '\n');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
