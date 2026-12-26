// 第二章自检：玉骨剑侍的壳、流金司炉的金池、玉骸的三道缝、重击推倒庖丁的石头、遭遇的先后。
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { dreamOf } from '../src/dreams/index.js';

const G = await boot({ also: RING }),
  { g, bot } = G,
  { ring } = globalThis;
g.render = () => {};
const p = g.player,
  go = (sec, each) => {
    for (let i = 0; i < sec * 60; i++) {
      if (each && each(i) === false) return;
      g.update(1 / 60);
    }
  },
  until = (f, sec = 20) => {
    go(sec, () => !f());
    assert.ok(f(), '等了 ' + sec + ' 秒也没等到：' + f);
  },
  key = (k, x = 0, y = 0, sec = 0.4) => {
    bot.set(x, y);
    p.press(k);
    go(sec);
    bot.set(0, 0);
  },
  // calm: he stands there and does only what he is told to
  meet = (k, dist = 230, o = {}) => {
    globalThis.__seed(7);
    ring.enter(g, { who: [[k, 1]], on: 'ding', dist, god: true, calm: true, ...o });
    g.god = true;
    go(0.3);
    return g.bossFoe || g.foes.find((e) => e.kind === k && !e.gone);
  },
  blow = (heavy = 0, dir = 1) => ({ dmg: heavy ? 78 : 11, push: 0, dir, heavy, committed: !!heavy, charged: !!heavy }),
  // S and J, held until it goes by itself; sec: let go earlier
  charge = (sec = 0.6) => {
    bot.set(0, -1);
    g.input.atk = true;
    p.press('atk');
    go(sec);
    g.input.atk = false;
    bot.set(0, 0);
    go(0.7 - Math.min(0.6, sec));
  },
  // the fourth cut, and 落斩
  fourth = (n = 60) => {
    for (let i = 0; i < n; i++) {
      if (i % 6 === 0) p.press('atk');
      go(1 / 60);
    }
  },
  slam = () => {
    key('jump', 0, 0, 0.3);
    bot.set(0, -1);
    p.press('atk');
    go(0.6);
    bot.set(0, 0);
  };

// ---- 玉骨剑侍
test('剑侍：轻砍三下裂纹连片，再一记重的壳就碎；没裂够，重的也只多一道', () => {
  const e = meet('jian');
  e.onHit(blow(1));
  assert.ok(e.shell && e.split === 1, '头一下重的就碎了');
  const hp = e.hp;
  for (const n of [2, 3]) {
    e.onHit(blow());
    assert.equal(e.split, n);
  }
  assert.equal(e.hp, hp, '有壳的时候轻砍伤到了他');
  for (let i = 0; i < 20; i++) e.onHit(blow());
  assert.ok(e.shell && e.hp === hp, '一直轻砍也碎了');
  e.onHit(blow(1));
  assert.ok(!e.shell && !e.gone);
  e.onHit(blow());
  assert.ok(e.hp < hp - 13, '没了壳还砍不动');
});

test('剑侍：4 秒不续，裂纹合上；精准格一次抵三道，普通格只算一道', () => {
  const e = meet('jian');
  e.onHit(blow());
  e.onHit(blow());
  go(3.8);
  assert.equal(e.split, 2);
  go(0.4);
  assert.equal(e.split, 0);
  e.onParry(p, false);
  assert.equal(e.split, 1);
  e.onParry(p, true);
  assert.equal(e.split, 3);
});

test('剑侍：刀痕挂不住，穿几遍再收都没用；满三道他往后撤一步，第四刀要自己追上去', () => {
  const e = meet('jian'),
    hp = e.hp;
  for (let i = 0; i < 3; i++) key('dash', Math.sign(e.x - p.x) || 1);
  p.press('sheath');
  go(1.4);
  assert.ok(e.shell && e.hp === hp && !e.marks.length);
  const b = meet('jian', 120),
    x = b.x;
  for (let i = 0; i < 3; i++) b.onHit(blow());
  assert.equal(b.st, 'wind');
  assert.ok(b.act.red);
  go(0.5);
  assert.ok(b.x > x + 150, `只撤了 ${b.x - x}`);
});

test('剑侍：只有蓄满的重击碎得了壳，从键盘上打得出来；落斩、第四刀、没蓄满的都不行', () => {
  for (const [how, does] of [
    ['蓄满', charge],
    ['没蓄满', () => charge(0.2)],
    ['落斩', slam],
    ['第四刀', () => fourth(42)],
  ]) {
    const e = meet('jian', 100);
    e.chip(3);
    does();
    assert.equal(!e.shell, how === '蓄满', how);
  }
});

test('空玉壳：没人在里面，不醒也不打人；碎了就没了', () => {
  bot.play(null, 'ding');
  g.god = true;
  for (const q of g.groups) if (q.at !== 10390) q.st = 'done';
  p.reset(10580, 0);
  go(0.2);
  const e = g.foes.find((v) => v.husk);
  assert.ok(e, '树洞口没有玉壳');
  g.arena = { lock: [10880, 11960], t: 0 }; // the next arena does not carry it along
  p.x = 10920;
  go(6);
  assert.ok(!e.awake && e.st === 'calm' && e.x === 10690);
  for (let i = 0; i < 3; i++) e.onHit(blow());
  go(1);
  assert.ok(e.shell && e.split === 3 && e.st === 'calm');
  e.onHit(blow(1));
  assert.ok(e.gone);
});

test('化蝶：玉壳一次裂满，玉骸自己找到该断的那道骨节', () => {
  const e = meet('jian', 200);
  e.onHit({ ...blow(), move: 'butterfly', dmg: 200 });
  assert.ok(e.shell && e.split === 3);
  const b = meet('hai', 420);
  go(0.3);
  assert.ok(b.onButterfly(1));
  assert.deepEqual({ ...b.has }, { leg: 1, neck: 2, spine: 2 });
  assert.ok(b.hp < b.maxHp);
});

// ---- 流金司炉
test('司炉：金池最多两片，5 秒后凉掉，边上永远留得出落脚处', () => {
  const e = meet('lu', 300, { calm: false, move: { lu: 'po' } }),
    P = () => g.haz.filter((h) => h.over && !h.cold),
    born = new Map();
  let most = 0;
  go(40, (i) => {
    p.x += Math.sin(i / 50) * 3;
    const L = P();
    most = Math.max(most, L.length);
    for (const q of L) if (q.hot && !born.has(q)) born.set(q, i);
    for (const [q, t] of born) if (!q.hot && t >= 0) (assert.ok(Math.abs((i - t) / 60 - 5) < 0.1), born.set(q, -1));
    const [l, r] = g.bounds(),
      S = L.map((q) => [q.x - q.w, q.x + q.w]).sort((a, b) => a[0] - b[0]);
    let x = l;
    for (const [a, b] of [...S, [r, r]]) {
      assert.ok(a - x >= 149, `只剩 ${a - x}`);
      x = b;
    }
  });
  assert.ok(e && born.size > 3 && most >= 1 && most <= 2, `${born.size} ${most}`);
});

test('司炉：金池烫站着的人，跳过去、冲过去不烫；先亮边 0.8 秒以上才落金', () => {
  const e = meet('lu', 300);
  e.po();
  const q = g.haz.find((h) => h.over),
    x = q.x;
  let t = 0;
  go(3, () => {
    t += 1 / 60;
    return !q.hot;
  });
  assert.ok(t > 0.8, `${t}`);
  const hurt = [];
  p.hurt = (d) => (hurt.push(d), null);
  p.x = x;
  go(0.1);
  assert.ok(hurt.length, '站在里面不疼');
  hurt.length = 0;
  p.reset(x - q.w - 60, 0);
  key('dash', 1, 0, 0.12);
  p.x = x;
  p.y = 160;
  p.ground = false;
  p.vy = 200;
  go(0.1);
  assert.equal(hurt.length, 0);
  delete p.hurt;
});

test('司炉：隔着他自己的金池引他直突，他粘住 2 秒，凝住的金子不烫人；没粘住时收刀打不断他', () => {
  const e = meet('lu', 500),
    hp = e.hp;
  e.onCut(1, [[e.x, e.cy, 0.2]], false, 0);
  assert.ok(e.hp < hp && e.hp > hp - 14 && e.st !== 'hurt');
  p.x = (e.x + p.x) / 2;
  e.po();
  const q = g.haz.find((h) => h.over);
  until(() => q.hot, 3);
  p.reset(q.x - q.w - 160, 0);
  until(() => e.st !== 'hit' && e.st !== 'wind', 3);
  e.tu();
  until(() => e.agape, 3);
  assert.ok(Math.abs(e.x - q.x) < q.w && e.st === 'hurt');
  assert.ok(!q.hot);
  let n = 0;
  go(4, () => {
    n++;
    return !!e.agape;
  });
  assert.ok(Math.abs(n / 60 - 2) < 0.15, `粘了 ${n / 60} 秒`);
  assert.ok(q.cold);
});

test('司炉：自己不往金池里走', () => {
  const e = meet('lu', 420, { calm: false });
  e.may = () => ['gou'];
  until(() => e.st === 'fight', 3);
  p.x = e.x - 420;
  e.lastMove = '';
  e.f = -1;
  e.po();
  const q = g.haz.find((h) => h.over);
  until(() => q.hot, 3);
  const side = Math.sign(e.x - q.x);
  go(4, () => {
    p.x = q.x - side * 300;
    assert.ok(!q.hot || !q.over(e.x, e.y), '走进去了');
  });
});

// ---- 玉骸
test('玉骸：砍哪儿都只响；三道缝各由一招露出来，亮 2.5 秒', () => {
  const b = meet('hai', 400),
    hp = b.hp;
  for (let i = 0; i < 10; i++) b.onHit(blow(i & 1));
  b.onCut(3, [], true, 1);
  assert.equal(b.hp, hp);
  assert.ok(!b.gap);
  const lit = (f) => {
    b.halt();
    b.onBreak();
    b.st = 'fight';
    p.reset(b.x - 330, 0);
    f();
    until(() => b.gap, 4);
    const k = b.gap.part;
    let n = 0;
    go(4, () => {
      n++;
      return !!b.gap;
    });
    assert.ok(Math.abs(n / 60 - 2.5) < 0.15, `${k} 亮了 ${n / 60} 秒`);
    return k;
  };
  assert.equal(
    lit(() => {
      b.move = 'chong';
      b.run(b.chong());
      until(() => b.going, 3);
      b.onFoiled();
    }),
    'leg',
  );
  assert.equal(
    lit(() => {
      b.move = 'shuai';
      b.onParry(p, false);
    }),
    'neck',
  );
  assert.equal(
    lit(() => {
      b.run(b.ta());
    }),
    'spine',
  );
});

test('玉骸：顺着缝穿再收，头一刀松开，第二刀掉下来；掉了前腿不冲改拖，掉了脊背不踏，先后随玩家', () => {
  // along each line from where she would come, with the keys
  const come = {
    leg: (b, q) => (p.reset(q.x - 220, 0), key('dash', 1, 0, 0.25)),
    neck: (b, q) => {
      p.reset(q.x - b.f * -24, 0);
      key('dash', 0, 1, 0.25);
    },
    spine: (b, q) => {
      p.reset(q.x - 230, 0);
      p.y = q.y - 82;
      p.ground = false;
      p.vy = 0;
      key('dash', 1, 0, 0.25);
    },
  };
  for (const order of [
    ['leg', 'neck', 'spine'],
    ['spine', 'leg', 'neck'],
    ['neck', 'spine', 'leg'],
  ]) {
    const b = meet('hai', 400);
    let left = 6;
    for (const k of order)
      for (const n of [1, 0]) {
        until(() => b.st === 'fight', 6);
        b.opens(k);
        go(0.1);
        assert.equal(b.gap.part, k);
        come[k](b, b.gap);
        assert.ok(
          p.seams.some((s) => s.gap && s.gap.part === k),
          `${k} 没穿进去`,
        );
        key('sheath', 0, 0, 0.9);
        assert.equal(b.has[k], n, `${order} ${k}`);
        assert.equal(Math.round((b.hp / b.maxHp) * 6), --left);
        if (!left) continue;
        const can = new Set(Array.from({ length: 12 }, (_, i) => ((b.t += i), (b.last = 'chong'), b.choose())));
        assert.equal(can.has('chong'), !!b.has.leg);
        assert.equal(can.has('tuo'), !b.has.leg);
        assert.equal(can.has('ta'), !!b.has.spine);
        assert.equal(can.has('shuai'), !!b.has.neck);
        assert.ok(!b.over);
      }
    assert.ok(b.over);
    go(6);
    assert.ok(!g.bossFoe && p.ctl);
    // it does not stay sitting by the road like the others: there is nothing left of it, no light either
    const own = {
      n: 0,
      glow() {
        this.n++;
      },
      quad() {
        this.n++;
      },
      tube() {
        this.n++;
      },
      d: {
        length: 0,
        set() {
          this.n++;
        },
      },
    };
    b.glow(own);
    b.rig.draw(own);
    b.overlay(own);
    assert.equal(own.n, 0, '散了还画着东西');
  }
});

test('玉骸：来回穿几遍，亮一次也只算一刀；只会砍的人砍够了，缝自己会亮一道', () => {
  const b = meet('hai', 400);
  b.opens('leg');
  go(0.1);
  for (const f of [1, -1]) {
    p.reset(b.gap.x - f * 220, 0, p.seams);
    key('dash', f, 0, 0.25);
  }
  key('sheath', 0, 0, 0.9);
  assert.equal(b.has.leg, 1);
  const c = meet('hai', 400);
  let n = 0;
  while (!c.lit_ && n < 60) {
    c.onHit(blow());
    n++;
    go(0.1);
  }
  assert.ok(n >= 15 && n <= 20, `砍了 ${n} 下`);
});

// ---- 庖丁的石头
test('庖丁：蓄满的重击推倒他立的石头，朝他那边倒，算他一次；别的都推不动；路上的石头谁也推不动', () => {
  for (const [how, does] of [
    ['蓄满', charge],
    ['落斩', slam],
    ['第四刀', fourth],
  ]) {
    const b = meet('ding', 560),
      R = g.rules.find((r) => r.raise),
      was = b.left;
    b.x = p.x + 340;
    const q = R.raise({ k: 'wall', n: 'pier', x: p.x + 90, y: -20, w: 84, h: 520, gap: [0, 106, 0], temp: 9 }),
      road = R.raise({ k: 'wall', n: 'pier', x: p.x - 90, y: -20, w: 84, h: 520, gap: [0, 106, 0] });
    q.up = 1;
    p.f = 1;
    does();
    go(1.6);
    assert.equal(q.open, how === '蓄满', how);
    assert.ok(!road.open);
    assert.equal(b.left, how === '蓄满' ? was - 1 : was, how);
  }
});

test('庖丁：立着两根的时候，一记重击只推倒近的一根', () => {
  meet('ding', 560);
  const R = g.rules.find((r) => r.raise),
    [near, far] = [70, 150].map((d) =>
      R.raise({ k: 'wall', n: 'pier', x: p.x + d, y: -20, w: 84, h: 520, gap: [0, 106, 0], temp: 9 }),
    );
  near.up = far.up = 1;
  p.f = 1;
  charge();
  assert.deepEqual([near.open, far.open], [true, false]);
});

// ---- 路
test('第二章：先后照文档，新敌人头一回都是单独一个，擂台不叠，没有天灯在里面', () => {
  const L = dreamOf('ding').level(),
    seq = [
      ...L.groups.flatMap((q) =>
        (q.waves || [q.foes]).map((w, i) => [q.at + i, w.map((f) => (f.husk ? '空壳' : f.k)).join('+')]),
      ),
      ...L.mids.map((m) => [m.at, m.k]),
    ].sort((a, b) => a[0] - b[0]),
    i = (s) => {
      const n = seq.findIndex((q) => q[1] === s);
      assert.ok(n >= 0, `没有 ${s}：${seq.map((q) => q[1])}`);
      return n;
    },
    order = [
      'chop',
      'hook',
      'lu',
      'lu+hook',
      '空壳',
      'jian',
      'jian+chop',
      'chop+hook+chop+hook',
      'hai',
      'jian+lu',
      'ward',
    ].map(i);
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
  const locks = [...L.groups, ...L.mids, L.boss].filter((q) => q.lock).map((q) => q.lock);
  locks.sort((a, b) => a[0] - b[0]);
  for (let n = 1; n < locks.length; n++)
    assert.ok(locks[n][0] >= locks[n - 1][1], `${locks[n - 1]} 和 ${locks[n]} 叠着`);
  for (const [x] of L.lamps) for (const [a, b] of locks) assert.ok(x < a || x > b);
  for (const q of [...L.groups, ...L.mids, L.boss])
    if (q.lock) assert.ok(q.at > q.lock[0] && q.at < q.lock[1], `${q.at} 不在 ${q.lock}`);
  // the fresh ground is ground, from the first step to the last
  for (const [a, b] of locks) for (let x = a; x <= b; x += 40) assert.ok(L.floorAt(x, 400) !== null, `${x} 没有地`);
  assert.deepEqual([L.slips.length, L.writing.length, L.bottles.length], [3, 4, 4]);
  const ribs = L.things.filter((q) => q.rib);
  assert.equal(ribs.length, 7);
  for (const q of ribs.slice(0, 6)) assert.equal(L.floorAt(q.x, 400), null);
});

test('第二章：路重新铺过，旧存档的位置要是成了水面，就醒在水前面最后一块地上', () => {
  // where the road used to put her: after a fight, past a stone, before the cook
  for (const x of [1000, 2700, 3700, 5200, 8200, 8700, 9100, 9840, 10500, 11060, 11610, 12900, 13900]) {
    bot.play({ x, y: 0 }, 'ding');
    g.load('ding', { x, y: 0 });
    g.mode = 'play';
    p.ctl = true;
    g.god = true;
    assert.ok(g.check.x <= x && g.check.x > x - 1600, `${x} -> ${g.check.x}`);
    go(1);
    assert.ok(p.ground && p.y >= 0, `${x} 醒来就落水 ${p.x},${p.y}`);
  }
});
