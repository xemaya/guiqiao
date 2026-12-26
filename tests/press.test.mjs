// 七窍魔和惠施会动、会追、会接招：新添的每一招走得开、K 得过、红白光照旧提前 0.34 秒，两下不会叠在一起；输过三次的人不挨这些
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { boot, RING } from '../tools/headless.mjs';

const G = await boot({ also: RING }),
  { g, bot } = G,
  { ring } = globalThis,
  p = g.player;
g.render = () => {};
vm.runInThisContext(await readFile(new URL('../tools/duel.js', import.meta.url), 'utf8'), { filename: 'duel.js' });

// 光什么时候亮，打什么时候到，结果怎样
let now = 0,
  lights = [],
  blows = [];
const hurt = p.hurt,
  signal = g.combat.signal;
p.hurt = function (d, dir, from, red) {
  const met = hurt.apply(this, arguments);
  blows.push({ t: now, d, red: !!red, met, hp: p.hp });
  return met;
};
g.combat.signal = function (e, red, lead = 0.34, ...a) {
  lights.push({ t: now, red: !!red, lead });
  return signal.call(this, e, red, lead, ...a);
};
const go = (sec, each, stop) => {
  for (let i = 0; i < sec * 60; i++) {
    if (each) each(i / 60);
    g.tick(1 / 60);
    now += 1 / 60;
    if (stop && stop()) return true;
  }
  return false;
};
// 只出这一招。at：她站在场子的哪里（0 左边，1 右边）；off：他在她哪一边多远
const only = (id, m, { at = 0.5, off = 260, tries = 0, marks = 0, phase = 1 } = {}) => {
  bot.set(0, 0);
  ring.enter(g, { who: [[id, 1]], dist: 300, phase, tries });
  const b = g.bossFoe,
    [l, r] = id === 'qiao' ? b.stage : b.lock;
  b.halt();
  g.haz = [];
  g.god = false;
  g.tries = tries;
  if (id === 'qiao') b.nails.slice(0, marks).forEach((q) => (q.done = true));
  else Object.assign(b, { named: true, toSay: null, quiet: true });
  p.reset(l + 60 + (r - l - 120) * at, 0);
  b.x = Math.max(l + 80, Math.min(r - 80, p.x + off));
  p.f = Math.sign(b.x - p.x) || 1;
  p.hp = 100;
  p.inv = 0;
  p.ctl = true;
  b.st = 'fight';
  b.force = m;
  b.next(0.02);
  now = 0;
  lights = [];
  blows = [];
  return b;
};
const hits = () => blows.filter((q) => q.met === 'hit').length;
const PLACES = [0.02, 0.3, 0.5, 0.7, 0.98];

test('翻身：站着不动挨一下；看见影子走开、或红光时 K 出去，都不挨', () => {
  for (const at of PLACES)
    for (const marks of [0, 5]) {
      const many = marks >= 4 ? 2 : 1,
        say = `${at} ${marks}`;
      let b = only('qiao', 'fan', { at, marks });
      go(0.3 + many * 1.7, null, () => b.move !== 'fan' && now > 0.5);
      assert.equal(lights.filter((q) => q.red).length, many, say);
      if (at > 0.2 && at < 0.8) assert.ok(hits() >= 1, '站着不动 ' + say);

      // 影子一停就往外走，哪边宽往哪边
      b = only('qiao', 'fan', { at, marks });
      go(0.3 + many * 1.7, () => {
        const R = b.roll,
          [l, r] = b.stage;
        if (!R || R.k || R.t < R.T - 0.76) return bot.set(0, 0);
        const s = Math.abs(p.x - R.x) > 20 ? Math.sign(p.x - R.x) : 1;
        bot.set((s > 0 ? r - R.x : R.x - l) < 330 ? -s : s, 0);
      });
      assert.equal(hits(), 0, '走开 ' + say);

      // 红光亮了 0.2 秒才按 K
      b = only('qiao', 'fan', { at, marks });
      let used = 0;
      go(0.3 + many * 1.7, () => {
        const q = lights[used];
        if (!q || now - q.t < 0.2) return bot.set(0, 0);
        used++;
        bot.set(p.x < (b.stage[0] + b.stage[1]) / 2 ? 1 : -1, 0);
        p.press('dash');
      });
      assert.equal(hits(), 0, 'K ' + say);
    }
  bot.set(0, 0);
});

test('滴墨：站着不动要挨，格不开；从红圈里走出去就没事', () => {
  for (const at of PLACES) {
    only('qiao', 'di', { at });
    let cut = 0;
    go(2.4, () => {
      const h = g.haz[0];
      if (h && !cut && h.wait - h.t < 0.08) ((cut = 1), p.press('atk'));
    });
    assert.ok(hits() >= 1, '站着等它落下来再挥刀 ' + at);
    assert.ok(!blows.some((q) => q.met === 'foil'));
    assert.equal(lights.length, 0, '地上的圈就是预告，不另亮光');

    const b = only('qiao', 'di', { at }),
      [l, r] = b.stage;
    go(2.4, () => {
      const L = g.haz.filter((h) => h.r && !h.hit),
        ok = (x) => x > l + 30 && x < r - 30 && L.every((h) => Math.abs(h.x - x) > h.r + 26);
      let to = 0;
      for (let d = 0; d < 460 && !ok(p.x + to * d); d += 10) {
        to = 0;
        for (const s of [Math.sign(p.vx) || 1, -(Math.sign(p.vx) || 1)]) if (!to && ok(p.x + s * d)) to = s;
        if (to) break;
      }
      bot.set(to, 0);
    });
    assert.equal(hits(), 0, '走开 ' + at);
  }
  bot.set(0, 0);
});

test('墨爪：钉去了三枚以后先红着探一下再抓；白的那一下朝哪边都格得开', () => {
  for (const f of [1, -1]) {
    const b = only('qiao', 'zhao', { marks: 3 });
    let used = 0;
    go(
      4,
      () => {
        const q = lights[used];
        if (q && now - q.t >= 0.24) {
          used++;
          if (q.red) {
            bot.set(-1, 0);
            p.press('dash');
          } else {
            p.f = f;
            p.press('atk');
          }
        } else bot.set(0, 0);
      },
      () => blows.some((q) => !q.red),
    );
    assert.deepEqual(lights.map((q) => q.red).slice(0, 2), [true, false]);
    assert.equal(blows.find((q) => !q.red).met, 'foil', '朝 ' + f);
    assert.equal(hits(), 0);
    assert.ok(b.lit || b.answered || lights[1].t - lights[0].t > 0.8);
  }
  only('qiao', 'zhao', { marks: 2 });
  go(3, null, () => blows.length);
  assert.equal(lights[0].red, false, '早先没有这一探');
});

test('过身：红的，从她身上穿到背后；K 迎着过去不挨，站着要挨，跟着的一下是白的', () => {
  for (const off of [260, -260])
    for (const at of PLACES) {
      let b = only('paper', 'guo', { at, off });
      const s = Math.sign(b.x - p.x);
      go(3, null, () => blows.length > 0);
      assert.equal(hits(), 1, `站着 ${at} ${off}`);
      assert.ok(blows[0].red);
      go(0.4);
      if (at > 0.2 && at < 0.8) assert.equal(Math.sign(b.x - p.x), -s, '到了她背后');

      b = only('paper', 'guo', { at, off });
      let used = 0;
      go(
        3.4,
        () => {
          const q = lights[used];
          if (!q || now - q.t < 0.22) return bot.set(0, 0);
          used++;
          if (q.red) {
            bot.set(Math.sign(b.x - p.x), 0);
            p.press('dash');
          } else {
            p.f = Math.sign(b.x - p.x);
            p.press('atk');
          }
        },
        () => blows.some((q) => !q.red),
      );
      assert.equal(hits(), 0, `K 再 J ${at} ${off}`);
      assert.deepEqual(
        lights.slice(0, 2).map((q) => q.red),
        [true, false],
      );
      assert.equal(blows.find((q) => !q.red).met, 'foil');
    }
  bot.set(0, 0);
});

test('过身：红光一亮他的朝向就定了；K 早按晚按都不挨，已经到他背后的人他不会转过来再刺', () => {
  for (const wait of [0.02, 0.06, 0.1, 0.14, 0.18, 0.22, 0.26, 0.3])
    for (const off of [120, -200, 260, -300]) {
      const b = only('paper', 'guo', { off });
      b.named = false; // 只看这一下，不接后面那一剑
      let used = 0,
        f = 0;
      go(
        3,
        () => {
          const q = lights[used];
          if (q) f = f || b.f;
          if (!q || now - q.t < wait) return bot.set(0, 0);
          used++;
          bot.set(Math.sign(b.x - p.x), 0);
          p.press('dash');
        },
        () => {
          if (lights.length && now - lights[0].t < 0.4) assert.equal(b.f, f || b.f, `亮光以后转了身 ${wait} ${off}`);
          return lights.length && now - lights[0].t > 0.8;
        },
      );
      assert.equal(hits(), 0, `${wait} ${off}`);
    }
  bot.set(0, 0);
});

test('过身的红光要是被归鞘盖住，他等她收完，再亮一次才来', () => {
  only('paper', 'guo');
  go(3, null, () => lights.length > 0);
  g.seq = { step() {}, done: false };
  go(0.7);
  g.seq = null;
  const t = now;
  go(3, null, () => blows.length > 0);
  assert.equal(lights.length, 2);
  assert.ok(lights[1].t >= t && blows[0].t - lights[1].t > 0.32, '重亮以后照样有 0.34 秒');
});

test('白光被归鞘盖住也一样重亮，重亮的那一下仍是近战的大白光，先有银弧，再有 0.34 秒', () => {
  for (const m of ['zheng', 'tui', 'tai']) {
    const b = only('paper', m),
      tell = () => g.combat.tells.get(b);
    go(4, null, () => lights.length > 0);
    assert.ok(tell().melee && !tell().red, m);
    g.seq = { step() {}, done: false };
    go(0.7);
    g.seq = null;
    let arcs = 0;
    go(
      3,
      () => tell()?.preparing && arcs++,
      () => lights.length > 1,
    );
    assert.equal(lights.length, 2, m);
    assert.ok(arcs >= 6, `${m} 重亮以前没有银弧`);
    assert.ok(tell().melee && !tell().red, `${m} 重亮的光画小了`);
    const t = now;
    go(1, null, () => blows.length > 0 || b.sleeve);
    assert.ok(now - t > 0.3, m);
  }
});

test('一直砍他的架势，他就不在那儿了；没格开过剑的人照样等得到交剑；输过三次的人他站着让砍', () => {
  const chop = (b) =>
      go(
        1.4,
        (t) => {
          if (Math.round(t * 60) % 10) return;
          p.f = Math.sign(b.x - p.x) || 1;
          if (Math.abs(b.x - p.x) < 170) p.press('atk');
        },
        () => b.rig.move !== 'v' && b.went,
      ),
    think = (tries, o = {}) => {
      const b = only('paper', 'zheng', { off: 100, tries });
      b.halt();
      Object.assign(b, { st: 'fight', force: null, went: 0 }, o);
      const gives = b.gives;
      b.gives = function* () {
        b.went = 1;
        yield* gives.call(this);
        b.far = Math.abs(b.x - p.x);
        b.went = 2;
      };
      b.next(1.4);
      return b;
    };
  let b = think(0);
  chop(b);
  go(0.5);
  assert.equal(b.went, 2);
  assert.ok(b.far > 230, '让出去 ' + b.far);
  b = think(3);
  chop(b);
  assert.equal(b.went, 0);
  b = think(0, { named: false, begun: 1 });
  b.hp = b.maxHp * 0.3;
  assert.ok(b.owes_);
  go(
    4,
    (t) => Math.round(t * 60) % 10 === 0 && Math.abs(b.x - p.x) < 170 && p.press('atk'),
    () => b.last === 'jia',
  );
  assert.equal(b.last, 'jia');
});

test('输过三次：没有过身，没有接招，翻身只翻一回，墨爪不先探', () => {
  let b = only('paper', 'zheng', { tries: 3 });
  for (let i = 0; i < 40; i++) {
    b.last = null;
    assert.notEqual(b.choose(), 'guo');
    assert.equal(b.goesOn, false);
  }
  b = only('qiao', 'fan', { tries: 3, marks: 5 });
  go(4, null, () => b.move !== 'fan' && now > 0.5);
  assert.equal(lights.length, 1);
  only('qiao', 'zhao', { tries: 3, marks: 5 });
  go(4, null, () => blows.length);
  assert.equal(lights[0].red, false);
});

test('整场打下来：每一下都在光亮以后 0.34 秒，两道光不叠，地上的圈和光也不同时到', () => {
  for (const id of ['qiao', 'paper'])
    for (const seed of [11, 12, 13, 14]) {
      now = 0;
      lights = [];
      const falls = [],
        seen = new Set();
      const out = duel(id, {
        who: 'read',
        seed,
        max: 200,
        watch: (f, G2) => {
          now = f / 60;
          for (const h of G2.haz)
            if (!seen.has(h) && ((h.r && h.hit) || (h.ch && h.down))) {
              seen.add(h);
              falls.push(now);
            }
        },
      });
      assert.ok(out.over, `${id} ${seed}`);
      const by = lights.filter((q) => q.lead > 0.3);
      assert.ok(
        by.every((q) => Math.abs(q.lead - 0.34) < 1e-9 || q.lead > 0.34),
        `${id} 的光没有变短`,
      );
      for (let i = 1; i < by.length; i++)
        assert.ok(by[i].t - by[i - 1].t > 0.33 || by[i].red === by[i - 1].red, `${id} ${seed} ${by[i].t} 两道光叠了`);
      const both = by.filter((q) => falls.some((t) => Math.abs(q.t + q.lead - t) < 0.12));
      assert.equal(both.length, 0, `${id} ${seed} 圈和光同时到 ${both.map((q) => q.t.toFixed(1))}`);
    }
});
