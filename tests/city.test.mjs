// 第四章的路：水里那座桥才是真的；她烧掉自己一截；十个影子一次归鞘；影主借谁的相就怕谁怕过的，后来走的是她自己的痕
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { REST, dreamOf } from '../src/dreams/index.js';

const G = await boot({ also: RING }),
  { g, bot, store } = G,
  { ring } = globalThis,
  p = g.player,
  D = dreamOf('jing'),
  W = D.words.said,
  L0 = D.level();
const go = (sec, each, stop) => {
  for (let i = 0; i < sec * 60; i++) {
    if (each) each(i);
    if (g.talk.reading) g.key('atk'); // 捡到旧信：放回去
    g.tick(1 / 60);
    if (stop && stop()) return true;
  }
  return false;
};
const render = g.render;
let frames = 0;
g.render = function (real) {
  if (frames++ % 12 === 0) render.call(this, real);
};
let said = [],
  low = [];
const line = g.talk.line;
g.talk.line = function (who, s, foe, soft) {
  (soft ? low : said).push(s);
  return line.call(this, who, s, foe, soft);
};
const told = (id, d = 'jing') => g.save.told(d + '.' + id) === -1,
  all = (...k) => k.flatMap((q) => W[q].map((l) => l[1])),
  of = (...k) => said.filter((s) => all(...k).includes(s));
const begin = (x, { keep = false, calm = true, id = 'jing' } = {}) => {
  if (!keep) {
    g.save.game = {};
    delete store['guiqiao.v1'];
    g.combat.restore({});
  }
  bot.play(null, id);
  said = [];
  low = [];
  g.fast = false;
  g.god = false;
  g.tries = 0;
  g.load(id, { x, y: 0 });
  p.ctl = true;
  bot.set(0, 0);
  if (calm) for (const q of g.groups) q.st = 'done';
};
const press = (i) => i % 20 === 0 && g.talk.on && g.talk.press('ok'); // 跳过整段
const key = (k, x = 0, sec = 0.4) => {
  bot.set(x, 0);
  p.press(k);
  go(sec);
  bot.set(0, 0);
};

test('城门：报两次名都有人用了；话说完，门口的人不拦', () => {
  begin(L0.start[0]);
  bot.set(1, 0);
  assert.ok(go(40, null, () => told('gate')));
  assert.deepEqual(of('gate'), all('gate'));
  go(2);
  assert.ok(p.ctl && p.x > 300);
});

test('街上的影子自己说自己的，不停人', () => {
  for (const [x, y, k] of [
    [1300, 0, 'noble'],
    [7560, 0, 'seller'],
    [11190, 300, 'tea'],
  ]) {
    begin(x);
    p.reset(x, y);
    go(18, () => assert.ok(p.ctl));
    for (const [, s] of D.words.aside[k]) assert.ok(low.includes(s), `${k}: ${s}`);
  }
});

test('假桥踩不住；掉下去宵烛才开口；水里那六块板踩得住，踩过就现出来', () => {
  const [a, b] = L0.span,
    R = () => g.rules.find((r) => r.lie !== undefined);
  begin(a - 60);
  bot.set(1, 0);
  assert.ok(
    go(4, null, () => p.y < -20),
    '画在天上的桥站住了人',
  );
  bot.set(0, 0);
  assert.ok(go(9, null, () => told('boards')));
  assert.deepEqual(of('boards'), all('boards'));
  assert.ok(
    go(4, null, () => p.ctl && p.ground && p.x < a + 20),
    '没有回到岸上',
  );
  for (const q of R().L) {
    p.reset((q.x0 + q.x1) / 2, q.y);
    go(0.4);
    assert.ok(p.ground && Math.abs(p.y - q.y) < 3 && q.on && q.seen > 0.5, `${q.x0}`);
  }
  p.reset(b + 60, 0);
  go(1);
  assert.ok(p.ground);
});

test('假桥：站着不动她也会提醒一声；自己看出来走过去了，她就不说', () => {
  begin(L0.span[0] - 200);
  assert.ok(go(14, null, () => told('boards')));
  begin(L0.span[1] + 60);
  go(10);
  assert.ok(!told('boards') && !of('boards').length);
});

test('镜阵：合上来，她烧掉自己一截；手牵着走一段，到了茶楼松开', () => {
  begin(10000);
  const { zhu } = g.beats.who,
    pale = zhu.pale;
  bot.set(1, 0);
  assert.ok(go(9, null, () => !p.ctl));
  bot.set(0, 0);
  assert.ok(go(40, null, () => told('mirror')));
  assert.deepEqual(of('mirror'), all('mirror'));
  assert.ok(zhu.pale > pale && zhu.want < 1);
  assert.ok(p.ctl && g.cam.look === null);
  go(0.5);
  assert.ok(p.stroll < 1 && zhu.dist < 80, '没有牵着手');
  bot.set(1, 0);
  assert.ok(go(40, null, () => told('hand')));
  bot.set(0, 0);
  assert.equal(p.stroll, 1);
  assert.ok(zhu.dist > 100);
});

test('替名贵人：她不动，它就实；十个背对着她，一次穿过去归鞘，全倒', () => {
  begin(11300, { calm: false });
  for (const q of g.groups) if (q.at < 11400) q.st = 'done';
  bot.set(1, 0);
  assert.ok(go(4, null, () => g.foes.filter((e) => e.kind === 'ti').length === 10));
  const L = g.foes.filter((e) => e.kind === 'ti');
  assert.ok(L.every((e) => !e.awake));
  bot.set(0, 0);
  p.reset(L[0].x - 160, 0);
  go(1.2); // 她站定了
  for (let n = 0; n < 6 && L.some((e) => !p.seams.some((s) => s.hits.has(e))); n++) key('dash', 1, 0.3);
  p.press('sheath');
  go(2.5);
  assert.ok(L.filter((e) => e.gone).length >= 8, `倒了 ${L.filter((e) => e.gone).length}`);
});

const alone = (k, o = {}) => {
  ring.enter(g, { who: [[k, 1]], god: true, dist: 330, ...o });
  return g.foes.find((e) => e.kind === k);
};
test('影刺在水里打不着；横着穿断它的红路，它翻到水面上来', () => {
  const e = alone('ci', { move: { ci: 'lu' } });
  assert.ok(e.below && !g.targets().includes(e));
  assert.ok(
    go(9, null, () => e.road && e.road.k > 0.4),
    '没画红路',
  );
  bot.set(Math.sign(e.x - p.x), -1);
  p.press('dash');
  go(0.4);
  bot.set(0, 0);
  assert.ok(!e.below && g.targets().includes(e), '还在水里');
  assert.ok(
    go(6, null, () => e.below),
    '不回水里去了',
  );
});

test('执灯罔两：灯火打回去，灯就灭；灯灭了它照出来的那些一齐散', () => {
  const e = alone('deng', { move: { deng: 'huo' } });
  assert.ok(
    go(
      14,
      () => {
        const q = g.haz.find((h) => h.onParry && !h.back);
        if (q && Math.hypot(q.x - p.x, q.y - p.cy) < 170) q.onParry(p);
      },
      () => e.out > 0,
    ),
    '灯没灭',
  );
  assert.ok(!g.foes.some((q) => q.fake && !q.gone));
});

test('弄影：格开他本人碎两个皮影，格开皮影碎一个；碎光了他就露着', () => {
  ring.enter(g, { who: [['nong', 1]], god: true, dist: 420 });
  const b = g.bossFoe,
    paper = () => g.foes.filter((e) => e.paper && !e.gone);
  assert.equal(b.left, 6);
  assert.equal(paper().length, 6);
  b.onParry(p, false);
  assert.equal(b.left, 4);
  paper()[0].onParry(p, false);
  assert.equal(b.left, 3);
  p.fine = false;
  b.onParry(p, false);
  assert.equal(b.left, 1);
  paper()[0].onParry(p, false);
  b.onParry(p, false);
  assert.equal(b.left, 1, '一直按住 J 或只打纸人不能拆掉最后一层');
  assert.equal(paper().length, 1);
  p.fine = true;
  b.onParry(p, false); // a deliberate normal guard also counts
  assert.ok(b.open);
  assert.equal(paper().length, 0);
  assert.ok(go(12, null, () => !b.open));
  go(1);
  assert.equal(b.left, 6);
});

test('弄影散场：一张张脸往下摘，话说完，桥头的路放开', () => {
  begin(L0.mids[0].at - 60);
  bot.set(1, 0);
  assert.ok(go(4, null, () => g.bossFoe));
  bot.set(0, 0);
  const b = g.bossFoe;
  assert.ok(go(60, null, () => b.st === 'fight' && p.ctl));
  b.whole = true;
  b.hurtBy(1e6);
  assert.ok(go(60, null, () => b.st === 'gone' || b.gone));
  go(0.5);
  assert.ok(p.ctl && !g.arena && !g.cam.look);
  for (const [, s] of [...D.words.mid.nong.in, ...D.words.mid.nong.out]) assert.ok(said.includes(s), s);
});

const shadow = (o) => {
  ring.enter(g, { who: [['jing', 1]], god: true, ...o });
  return g.bossFoe;
};
test('影主借谁的相，就怕谁怕过的：伶人的袖子格开，庖丁的金线顺着穿，鲋鱼王迎着穿', () => {
  let b = shadow({ move: { jing: 'xiu' } });
  assert.ok(go(9, null, () => b.shape === 'ling' && b.sleeve));
  b.onParry(p, false);
  assert.ok(b.torn_.has('ling') && b.left === 2 && b.shape === 'die');

  b = shadow({ move: { jing: 'zhi' } });
  assert.ok(go(12, null, () => b.gap));
  p.reset(b.gap.x - 200, 0);
  key('dash', 1, 0.3);
  assert.ok(
    p.seams.some((s) => s.gap && s.gap.src === b),
    '没顺着金线穿过去',
  );
  p.press('sheath');
  assert.ok(go(2, null, () => b.torn_.has('pao')));

  b = shadow({ move: { jing: 'li' }, dist: 700 });
  assert.ok(go(9, null, () => b.charge && Math.abs(b.x - p.x) < 420));
  bot.set(Math.sign(b.x - p.x), 0);
  p.press('dash');
  assert.ok(
    go(1, null, () => b.hook > 0),
    '痕没留在它身上',
  );
  p.press('sheath');
  assert.ok(go(2, null, () => b.torn_.has('fu')));
});

test('影主第二相：走她自己刚走过的三道痕；鞘空了它就露着', () => {
  const b = shadow({ phase: 2, move: { jing: 'xun' } });
  for (let n = 0; n < 3; n++) key('dash', n % 2 ? -1 : 1, 0.4);
  assert.equal(b.steps.length, 3);
  assert.ok(go(9, null, () => b.trace));
  const T = b.trace.L.map((s) => [s.a[0], s.b[0]].map(Math.round));
  assert.ok(T.length >= 2 && T.length <= 3, `${T}`);
  assert.ok(go(9, null, () => b.roads.length || b.st === 'stun'));
  assert.ok(go(12, null, () => b.st === 'fight' && b.last === 'xun' && !b.home && !b.roads.length));
  assert.ok(b.y >= 0 && !b.gone);
});

test('影主散场：它认出了先生；旧信上的名字浮出来；出城，她换了称呼；庭院，再往下是北冥', () => {
  begin(L0.end - 420);
  assert.ok(!g.save.named);
  bot.set(1, 0);
  go(1);
  bot.set(0, 0);
  go(16, press);
  g.god = true;
  const b = g.bossFoe;
  assert.ok(
    go(
      200,
      (i) => {
        if (!b.over && b.st === 'fight' && i % 60 === 0) b.hurtBy(1e6);
        if (b.over && !b.parting && p.ctl) return bot.set(1, 0);
        if (!b.parting || !p.ctl) return bot.set(0, 0);
        const held = p.seams.some((s) => s.gap);
        bot.set(held ? 0 : Math.sign(b.road.x - p.x) || 1, 0);
        if (i % 12 === 0) p.press(held ? 'sheath' : 'dash');
      },
      () => told('home'),
    ),
  );
  for (const [, s] of D.words.talk.out) assert.ok(said.includes(s), s);
  assert.deepEqual(of('out'), all('out'));
  assert.ok(g.save.named && g.exit);
  bot.set(1, 0);
  assert.ok(go(40, null, () => g.level.id === 'yard'));
  said = [];
  go(2);
  bot.set(0, 0);
  assert.ok(go(90, null, () => told('jing', 'yard')));
  assert.deepEqual(
    said,
    REST.words.said.jing.map((l) => l[1]),
  );
  bot.set(1, 0);
  assert.ok(go(40, null, () => g.level.id === 'kun' && g.mode === 'play'));
});
