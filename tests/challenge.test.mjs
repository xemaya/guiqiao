// 挑战难度的六位（弄影、影主、鲁侯、双剑、七窍魔、惠施）：先追打，再露破绽。
// 这里只管三件事：先手的次序；每一下白光 J 都防得住（防住不等于拆掉）；破绽看得见，过了还会再来。普通档一概不动。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { boot, RING } from '../tools/headless.mjs';

const G = await boot({ also: RING }),
  { g, bot } = G,
  p = g.player;
g.render = () => {};
const { enter } = globalThis.ring;
let on = true;
// 试招场有的版本认 challenge，有的不认：两样都给
globalThis.ring = {
  ...globalThis.ring,
  enter: (q, o) => {
    q.challenge = on;
    return enter(q, { ...o, challenge: on });
  },
};
vm.runInThisContext(await readFile(new URL('../tools/duel.js', import.meta.url), 'utf8'), { filename: 'duel.js' });

let now = 0,
  lights = [],
  blows = [];
const hurt = p.hurt,
  signal = g.combat.signal;
p.hurt = function (d, dir, from, red) {
  const met = hurt.apply(this, arguments);
  if (met) blows.push({ t: now, d, red: !!red, met, from });
  return met;
};
g.combat.signal = function (e, red, lead = 0.34, ...a) {
  lights.push({ t: now, red: !!red, lead, e });
  return signal.call(this, e, red, lead, ...a);
};
const SIX = ['nong', 'jing', 'niao', 'shuang', 'qiao', 'paper'];
const meet = (id, { tries = 0, phase = 1, dist = 300, hard = true } = {}) => {
  on = hard;
  bot.set(0, 0);
  if (id === 'qiao') g.tries = 0;
  globalThis.ring.enter(g, { who: [[id, 1]], dist, phase, tries });
  const b = g.bossFoe;
  g.god = false;
  g.tries = tries;
  p.hp = p.maxHp = 100;
  p.ctl = true;
  b.quiet = true;
  now = 0;
  lights = [];
  blows = [];
  return b;
};
const go = (sec, each, stop) => {
  for (let i = 0; i < sec * 60; i++) {
    if (each) each();
    g.tick(1 / 60);
    now += 1 / 60;
    if (stop && stop()) return true;
  }
  return false;
};
// 他一招一招出了什么
const moves = (b) => {
  const L = [];
  for (const k in b.constructor.is.moves) {
    const f = b[k];
    if (typeof f === 'function')
      b[k] = function (...a) {
        L.push(k);
        return f.apply(this, a);
      };
  }
  return L;
};
// 站着，只应白光：灯亮后 wait 秒，转向亮灯的那个，按一下 J。红光一概当没看见，只是不死
const calm = (wait) => {
  let used = lights.length;
  return () => {
    p.hp = 100;
    const q = lights[used];
    if (!q) return;
    if (q.red) return void used++;
    if (now - q.t < wait || g.seq || p.st === 'hurt') return;
    used++;
    p.f = Math.sign(q.e.x - p.x) || p.f;
    p.press('atk');
  };
};

test('普通档：六位都照原来的来', () => {
  for (const id of SIX) {
    const b = meet(id, { hard: false });
    assert.equal(b.hard, false, id);
    assert.equal(!!b.challengeWindow, false, id);
    assert.equal(!!b.blocksUltimate, false, id);
  }
});

test('先手：先追打，再出能拆的那一招', () => {
  const first = (id, n, sec = 40) => {
    const b = meet(id),
      L = moves(b);
    b.next(0.2);
    if ('begun' in b) b.begun = false;
    go(
      sec,
      () => ((p.hp = 100), (p.inv = 1)),
      () => L.length >= n,
    );
    return L.slice(0, n).join(' ');
  };
  assert.equal(first('nong', 4), 'bi lun huan lun');
  assert.equal(first('jing', 6, 60), 'pu xiu zhi pi wei li');
  assert.match(first('niao', 4), /^(yan|fu) (zuo|fu) long zuo$/);
  assert.equal(first('shuang', 3), 'fan zhen jiao');
  assert.match(first('qiao', 2), /^fan /);
  assert.equal(first('paper', 3), 'zheng guo zheng');
});

test('白光 J 都防得住：不掉血，两边来的、纸人出的、第一只袖子也一样', () => {
  for (const [id, m, wait, phase] of [
    ['nong', 'lun', 0.2],
    ['jing', 'xiu', 0.2],
    ['jing', 'pi', 0.24],
    ['jing', 'wei', 0.24],
    ['niao', 'fu', 0.2],
    ['shuang', 'dian', 0.2],
    ['shuang', 'fan', 0.2],
    ['shuang', 'jiao', 0.2],
    ['paper', 'zheng', 0.27],
    ['paper', 'tui', 0.27],
  ])
    for (const dist of [150, 280]) {
      const b = meet(id, { dist, phase });
      b.halt();
      g.haz = [];
      b.st = 'fight';
      b.force = m;
      b.next(0.05);
      const hand = calm(wait);
      go(7, hand, () => b.st === 'fight' && now > 1 && b.last !== m && lights.some((q) => !q.red));
      const white = blows.filter((q) => !q.red);
      assert.ok(white.length, `${id} ${m} ${dist} 没有打到她`);
      assert.deepEqual(
        white.map((q) => q.met).filter((v) => v !== 'foil'),
        [],
        `${id} ${m} ${dist}`,
      );
    }
});

test('弄影：格纸人只是防住，格真身才撕，而且一次撕三张；输过三次，格纸人也撕', () => {
  for (const tries of [0, 3]) {
    const b = meet('nong', { tries });
    b.halt();
    b.st = 'fight';
    const q = b.standing[0];
    q.onParry(p, false);
    assert.equal(b.left, tries ? 5 : 6);
    b.st = 'fight';
    const was = b.left;
    b.onParry(p, true);
    assert.equal(b.left, was - 3);
  }
});

test('影主：格开一只袖子还差一只；踏得准，一只就够；输过三次，一只也够', () => {
  for (const [tries, fine, need] of [
    [0, false, 2],
    [0, true, 1],
    [3, false, 1],
  ]) {
    const b = meet('jing', { tries });
    b.halt();
    b.st = 'fight';
    Object.assign(b, { last: 'pi', shape: 'ling' });
    b.onParry(p, false);
    assert.equal(b.torn_.size, 0, '别的招格开，袖子不裂');
    b.last = 'xiu';
    let n = 0;
    while (!b.torn_.has('ling') && n < 5) {
      n++;
      b.st = 'fight';
      b.onParry(p, fine);
    }
    assert.equal(n, need, `${tries} ${fine}`);
  }
});

test('鲁侯：笼子合上没有金缝，椅子撞了栏杆才有；过一阵合上，再撞再开', () => {
  const b = meet('niao'),
    c = b.cage,
    L = moves(b);
  b.next(0.2);
  const gold = () => g.gaps().some((q) => q.src === c);
  let opened = 0,
    was = false,
    early = false,
    hit = 0;
  const spring = c.spring;
  c.spring = function () {
    hit++;
    return spring.call(this);
  };
  go(40, () => {
    p.hp = 100;
    p.inv = 1;
    const v = gold();
    if (v && !was) opened++;
    if (v && !hit) early = true;
    assert.equal(b.challengeWindow, v && b.st === 'fight');
    was = v;
  });
  assert.equal(early, false, '还没撞就有金缝');
  assert.ok(opened >= 2, `开了 ${opened} 次`);
  assert.ok(L.indexOf('long') >= 2, L.join(' '));
  // 输过三次：合上就有
  const e = meet('niao', { tries: 3 });
  e.next(0.2);
  assert.ok(
    go(
      30,
      () => ((p.hp = 100), (p.inv = 1)),
      () => e.cage.w && !e.cage.from && g.gaps().some((q) => q.src === e.cage),
    ),
  );
});

test('双剑：分开夹击时绳子松着，一刀穿两个不算；并拢了才算；没穿到会再分开、再并拢', () => {
  const b = meet('shuang'),
    L = moves(b);
  b.next(0.2);
  b.begun = false;
  let loose = 0,
    tight = 0,
    was = true;
  go(45, () => {
    p.hp = 100;
    p.inv = 1;
    if (b.st !== 'fight' || !b.move) return;
    if (b.pincer && !loose) {
      loose = 1;
      assert.ok(b.loose > 0);
      const left = b.left;
      b.clash();
      assert.equal(b.left, left, '绳子松着不算');
    }
    if (!b.pincer && was) tight++;
    if (!b.pincer) assert.equal(b.loose, 0);
    was = !!b.pincer;
  });
  assert.ok(loose && tight >= 2, `${loose} ${tight} ${L.join(' ')}`);
  // 并拢时撞得上
  go(
    30,
    () => ((p.hp = 100), (p.inv = 1)),
    () => !b.pincer && b.st === 'fight' && b.move,
  );
  const left = b.left;
  b.clash();
  assert.equal(b.left, left - 1);
  assert.ok(b.pincer > 0, '撞过一次又分开');
});

test('双剑：格开夹击的那一下也算做完了一招，不会永远夹下去', () => {
  const b = meet('shuang'),
    L = moves(b);
  b.next(0.2);
  b.begun = false;
  const hand = calm(0.2);
  assert.ok(
    go(30, hand, () => L.includes('jiao')),
    L.join(' '),
  );
  assert.ok(L.indexOf('jiao') <= 3, L.join(' '));
});

test('双剑重劈：小的守在另一边时，迎着红光 K 过去仍然不挨', () => {
  for (const dist of [160, 260, 380])
    for (const s of [1, -1]) {
      const b = meet('shuang', { dist });
      b.halt();
      b.big.x = p.x + s * dist;
      b.x = p.x - s * 250;
      b.st = 'fight';
      b.force = 'pi';
      b.next(0.05);
      let used = false;
      go(
        5,
        () => {
          const q = lights.find((v) => v.red);
          if (!q || used || now - q.t < 0.2) return;
          used = true;
          bot.set(Math.sign(b.big.x - p.x) || 1, 0);
          p.press('dash');
        },
        () => used && now > 3,
      );
      bot.set(0, 0);
      assert.ok(used);
      assert.ok(!blows.some((q) => q.red && q.met === 'hit'), `${dist} ${s}`);
    }
});

test('七窍魔：每个窍之前先翻身；没有金的时候不收 U', () => {
  const b = meet('qiao'),
    L = moves(b);
  b.next(0.2);
  go(30, () => {
    p.hp = 100;
    p.inv = 1;
    assert.equal(b.blocksUltimate, !b.lit);
  });
  const holes = L.filter((m) => !['fan', 'di'].includes(m));
  assert.ok(holes.length >= 2, L.join(' '));
  L.forEach((m, i) => {
    if (!['fan', 'di'].includes(m)) assert.ok(['fan', 'di'].includes(L[i - 1]), L.join(' '));
  });
});

test('惠施：第一次格开正剑名字还在，再见到一次才破；同一招里两剑只算一次；输过三次一格就破', () => {
  for (const tries of [0, 3]) {
    const b = meet('paper', { tries });
    b.halt();
    Object.assign(b, { named: false, st: 'fight', phase: 1, last: 'zheng', turn_n: 1 });
    b.onParry(p, false);
    assert.equal(b.named, tries === 3);
    if (tries) continue;
    b.onParry(p, false);
    assert.equal(b.named, false, '同一招');
    Object.assign(b, { last: 'guo', turn_n: 2 });
    b.onParry(p, false);
    assert.equal(b.named, false, '过身之后那一剑只防');
    Object.assign(b, { last: 'zheng', turn_n: 3 });
    b.onParry(p, false);
    assert.equal(b.named, true);
  }
});

test('惠施：一次破绽最多掉两成二的血；末相照旧，血不再动', () => {
  const b = meet('paper');
  b.halt();
  Object.assign(b, { named: true, st: 'fight', phase: 1 });
  b.hp = b.maxHp;
  b.stagger(2.3);
  for (let i = 0; i < 40; i++) b.hurtBy(200);
  assert.ok(b.hp >= b.maxHp * 0.779, `${b.hp / b.maxHp}`);
  assert.ok(b.stunT <= 0.13);
  b.phase = 3;
  const hp = b.hp;
  b.hurtBy(500);
  assert.equal(b.hp, hp);
});

test('整场打得完：头一次破开前先挨过几轮追打；光比打先到，两下不叠', () => {
  for (const id of SIX) {
    let opens = 0,
      was = false,
      first = 0,
      n = 0;
    now = 0;
    lights = [];
    on = true;
    const r = globalThis.duel(id, {
      who: 'read',
      every: 6,
      seed: 7,
      max: 260,
      watch: (f) => {
        now = f / 60;
        const b = g.bossFoe;
        if (!b || b.st === 'intro') return;
        if (b.move !== undefined && b.move && b.move !== was.m) n++;
        const open = !!(b.open || (b.nails && b.lit));
        if (open && !was.o) {
          opens++;
          first ||= now;
        }
        was = { m: b.move, o: open };
      },
    });
    assert.ok(r.over && !r.dead, `${id} ${r.t} ${r.lost}`);
    assert.ok(first > (id === 'qiao' ? 4 : 9), `${id} 头一次 ${first}`);
    assert.ok(opens >= 1, id);
    // 同一个人两次亮光隔得够久，看得过来
    const L = lights.map((q) => q.t);
    for (let i = 1; i < L.length; i++) assert.ok(L[i] - L[i - 1] < 0.03 || L[i] - L[i - 1] > 0.5, `${id} ${L[i]}`);
    assert.ok(lights.every((q) => q.lead >= 0.33));
  }
});
