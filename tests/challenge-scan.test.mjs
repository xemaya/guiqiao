import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, openings, scan, summarize } from '../tools/challenge-scan.mjs';

// Synthetic events isolate bookkeeping, including a strike arriving in the exact update that removes guard.
function fixture(cap = 50) {
  const b = {
    hp: 1000,
    maxHp: 1000,
    phase: 1,
    breachCount: 0,
    x: 300,
    cy: 0,
    segs: [
      { x: 60, cy: 0 },
      { x: 10, cy: 0, gone: true },
    ],
    breach() {
      this.breachCount++;
      this.breakFloor = this.hp - 250;
    },
    hurtBy(d) {
      this.hp -= d;
    },
  };
  const g = {
    player: { ctl: true, x: 0, cy: 0 },
    challenge: true,
    combat: {},
    talk: {},
    world(dt, work) {
      work?.();
    },
  };
  const first = [];
  const log = openings({ g, b }, cap, (hp) => first.push(hp));
  return { g, b, first, log };
}

test('一窗共享本体血量，分清同帧开破前后、归鞘慢时钟与世界暂停时的化蝶结算', () => {
  const { g, b, first, log } = fixture(25);
  log.tick(1, () =>
    g.world(0.01, () => {
      b.hurtBy(60);
      b.breach();
      b.open = true;
      b.hurtBy(80);
      b.hurtBy(50);
    }),
  );
  log.tick(2, () => g.world(0.01));
  g.seq = {};
  log.tick(3, () => g.world(0.005));
  g.seq = null;
  g.combat.ultimate = {};
  log.tick(61, () => b.hurtBy(120));
  g.combat.ultimate = null;
  log.tick(121, () =>
    g.world(0.01, () => {
      b.open = false;
    }),
  );
  const [w] = log.finish('timeout');
  assert.deepEqual(first, [940]);
  assert.deepEqual([w.before, w.same, w.u, w.damage, w.largest, w.nearest], [60, 130, 120, 250, 120, 60]);
  assert.deepEqual([w.pct, w.atCap, w.excess, w.allowed, w.over], [25, true, 0, 250, 0]);
  assert.equal(w.usable, 0.01);
  assert.ok(Math.abs(w.world - 0.025) < 1e-9);
  assert.equal(w.real, 2);
});

test('开破后单独收紧阶段额度，区分纸鸢坠击与落地后追刀', () => {
  const { g, b, log } = fixture();
  log.tick(1, () => {
    b.breach();
    b.open = true;
    b.breakFloor = 845;
    b.hurtBy(55);
  });
  log.tick(20, () => g.world(0.25, () => b.hurtBy(100)));
  const [w] = log.finish('timeout');
  assert.deepEqual([w.same, w.damage, w.allowed, w.over, w.delay, w.follow], [55, 155, 155, 0, 0, 0.25]);
});

test('普通短停不算破守，开破前已到阶段地板的窗可用时间为零，下一相独立计超额', () => {
  const { g, b, log, first } = fixture();
  log.tick(0, () => {
    b.off = true;
    g.world(0.5);
  });
  b.off = false;
  b.turns = [0.7];
  log.tick(1, () =>
    g.world(0.01, () => {
      b.hurtBy(300.5);
      b.breach();
      b.open = true;
    }),
  );
  log.tick(2, () =>
    g.world(0.01, () => {
      b.phase++;
    }),
  );
  log.tick(3, () =>
    g.world(0.01, () => {
      b.breach();
      b.hurtBy(520);
    }),
  );
  const windows = log.finish('timeout');
  assert.equal(windows.length, 2);
  assert.deepEqual(first, [699.5]);
  const [a, c] = windows;
  assert.deepEqual([a.allowed, a.usable, a.damage, a.reason], [0, 0, 0, 'phase']);
  assert.deepEqual([c.phase, c.pct, c.excess, c.over, c.reason], [2, 52, 2, 270, 'timeout']);
});

test('试招实跑沿用同一玩家与种子，首试/重试、特殊条例分组，旧版拒绝冒充挑战版', async (t) => {
  const room = await arena();
  const run = (key, options) =>
    scan(
      room,
      room.cast.find((c) => c.key === key),
      options,
    );
  const idle = await run('hou', { who: 'idle', max: 3 });
  assert.equal(idle.end, 'timeout');
  assert.deepEqual(idle.life, { first1: null, framePct: 0, secondPct: 0 });
  assert.deepEqual([idle.pre.hero.J, idle.pre.hero.K, idle.pre.hero.L, idle.windows.length], [0, 0, 0, 0]);
  const r = await run('shuang', { who: 'readU', seed: 20261225 });
  assert.ok(r.windows.length && r.pre.actions && r.pre.hero.K && r.pre.hero.J);
  assert.ok(Math.abs(r.windows.reduce((sum, w) => sum + w.damage, r.outside) - (r.maxHp - r.bossHp)) < 1e-6);
  assert.deepEqual(await run('shuang', { who: 'readU', seed: 20261225 }), r);
  const q = await run('qiao', {});
  assert.ok(q.special.nails > 0 && !q.windows);
  for (const { life } of [r, q]) {
    assert.ok(life.first1 > 0 && life.framePct > 0 && life.secondPct > life.framePct);
  }
  // One answer and the matching nail are both paid within one second.
  assert.ok(Math.abs(q.life.secondPct - 100 / 7) < 1e-6);
  assert.ok(Math.abs(q.life.framePct - 65 / 7) < 1e-6);
  const retry = await run('qiao', { tries: 3, max: 1 });
  assert.equal(retry.special.nails, 0);
  assert.equal(summarize([q, retry, r, idle]).length, 4);
  if (ring.BLANK.challenge === undefined) await assert.rejects(run('hou', { mode: 'challenge', max: 1 }), /未启用/);
  else {
    const hard = await run('shuang', { who: 'readU', seed: 20261225, mode: 'challenge' });
    const across = await run('nong', { mode: 'challenge', tries: 3, seed: 20261224, every: 6 });
    assert.ok(across.windows.length && across.windows.every((w) => w.damage > 0), '弄影整场每次真破都有追击');
    await t.test('弄影真破后离开目标范围，read 从左右两岸都会折返并在同一窗口近身命中', async () => {
      for (const seed of [20261224, 20261226]) for (const side of [-1, 1]) await chaseAcross(room, side, seed);
    });
    const lesson = await run('ge', { mode: 'challenge', who: 'idle', max: 50 });
    assert(lesson.total.hero.regained > 0 && !lesson.won && lesson.hp > 0);
    assert.ok(hard.windows.length && hard.windows.every((w) => w.over < 1e-6 && w.usable <= w.world + 1e-6));
  }
});

// The order of the puppets varies between JS engines. Set up the distance
// with player inputs, independently of which puppet happens to flash first.
async function chaseAcross(room, side, seed) {
  const { g, b, bot } = await room.enter('nong', seed, 'challenge', 3);
  const p = g.player,
    answered = new Set();
  // Draw the real sword to one bank. Dodge the puppets until the first
  // successful parry, then turn the remaining white blades.
  for (let f = 0; f < 1200 && !p.dead && !b.open; f++) {
    bot.set(-side, 0);
    for (const [actor, cue] of g.combat.tells) {
      if (cue.red || cue.preparing || cue.left > 0.08 || answered.has(cue)) continue;
      answered.add(cue);
      const parry = actor === b || b.left < b.G.n;
      bot.set(parry ? side : -side, 0);
      g.key(parry ? 'atk' : 'dash');
    }
    g.update(1 / 60);
  }
  assert.ok(b.open && b.breachCount === 1 && !p.dead && !g.god, '需要真实破守');
  // Cross the stage and spend any cut through the body before handing
  // control to read. A remote sheath from the setup must not score.
  const gap = () => side * (p.x - b.x);
  const pending = () => p.seams.some((s) => s.hits.has(b));
  for (let f = 0; f < 180 && b.open && (gap() < 970 || p.dashing); f++) {
    bot.set(side, 0);
    if (!g.seq && !p.dashing) {
      if (pending()) g.key('sheath');
      else if (p.canDash && gap() < 800) g.key('dash');
    }
    g.update(1 / 60);
  }
  assert.ok(b.open && gap() >= 970 && !g.targets().some((e) => !e.lamp), '交接时本体必须在选敌距离外');
  assert.ok(!g.seq && !pending(), '没有准备阶段留下的命中');
  const read = bot.tactics.hand({ key: 'nong', who: 'read', every: 6, drink: false });
  for (let f = 0; f < 180 && b.open; f++) {
    const hp = b.hp;
    read.step(f);
    if (!f) assert.equal(g.input.x, -side, '没有近处目标也要立即转向本体');
    g.update(1 / 60);
    if (b.open && b.hp < hp && p.atk?.hits?.has(b) && Math.abs(gap()) < 200) return;
  }
  assert.fail('read 未在本次破守结束前近身挥刀命中');
}
