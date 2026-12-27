// 第二章的路：话一句不少，光桥踩得住也踩得空，支离疏教会重击，玉骸和庖丁以后各有几句，庭院多一个人。
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { REST, dreamOf } from '../src/dreams/index.js';

const G = await boot(),
  { g, bot, store } = G,
  p = g.player,
  D = dreamOf('ding'),
  W = D.words.said,
  L0 = D.level(),
  [A, B] = L0.river;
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
const told = (id) => g.save.told('ding.' + id) === -1,
  all = (...k) => k.flatMap((q) => W[q].map((l) => l[1])),
  of = (...k) => said.filter((s) => all(...k).includes(s));
const begin = (x, { keep = false, calm = true, id = 'ding' } = {}) => {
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
const press = (i) => i % 20 === 0 && g.talk.on && g.talk.press('ok');

test('谷口和玉人道：她陪着走，慢下来，说完就放开；走到头话也说完了', () => {
  begin(L0.start[0]);
  bot.set(1, 0);
  assert.ok(go(20, null, () => told('gate')));
  assert.deepEqual(of('gate'), all('gate'));
  assert.ok(p.x < 600, `说完已经走到 ${p.x}`);
  assert.equal(p.stroll, 1);
  begin(5100);
  bot.set(1, 0);
  assert.ok(go(30, null, () => told('row')));
  assert.deepEqual(of('row'), all('row'));
  assert.ok(p.x < 6500, `说完已经走到 ${p.x}`);
  assert.deepEqual([p.stroll, p.ctl, g.cam.look], [1, true, null]);
});

test('排队的、半身玉像：走近了听得见，不停人', () => {
  for (const [x, key] of [
    [430, 'queue'],
    [L0.end - 900, 'half'],
  ]) {
    begin(x);
    g.save.tell('ding.gate', -1);
    begin(x, { keep: true });
    const L = D.words.aside[key].map((l) => l[1]);
    assert.ok(
      go(24, null, () => low.length > L.length),
      `${key}: ${low}`,
    );
    assert.deepEqual(low.slice(0, L.length), L);
    assert.ok(p.ctl);
  }
});

test('光桥：灯没挂上过不去；挂上以后，站着不动会被影子带下去，在近岸醒来，跳着影子走得过去', () => {
  begin(A - 700);
  bot.set(1, 0);
  let far = 0;
  go(1.6, (i) => {
    if (i % 9 === 0) p.press(i % 27 ? 'dash' : 'jump');
    far = Math.max(far, p.x);
  });
  assert.ok(far < A, `没有光也走到了 ${far}`);
  bot.set(0, 0);
  assert.ok(go(12, null, () => told('sun')));
  assert.deepEqual(of('sun'), all('sun'));
  assert.ok(p.ctl && !g.cam.look);
  // she stands still on the light, until a shadow comes
  p.reset(A - 100, 0);
  const lit = () => g.level.plats.filter((q) => q.move && !q.off);
  go(0.2);
  const q = lit().sort((a, b) => b.x0 - a.x0)[1];
  p.reset((q.x0 + q.x1) / 2, 0);
  const safe = (p.safeX = A - 100);
  go(0.3);
  assert.ok(p.ground && Math.abs(p.y) < 1, '亮的地方站不住');
  assert.equal(p.safeX, safe, '桥上不算落脚的地方');
  const hp = p.hp;
  assert.ok(
    go(5, null, () => p.hp < hp),
    '黑的地方没掉下去',
  );
  go(0.4);
  assert.ok(Math.abs(p.x - safe) < 60, `醒在 ${p.x}`);
  // and now over it: whenever the light ends in front of her, she jumps
  let falls = 0,
    was = p.hp;
  const over = go(
    14,
    () => {
      const dark = g.level.floorAt(p.x + 46, 10) === null;
      bot.set(1, 0, !p.ground);
      if (p.ground && dark && p.x > A - 30) p.press('jump');
      if (p.hp < was) falls++;
      was = p.hp;
    },
    () => p.x > B + 40 && p.ground,
  );
  assert.ok(over, `过不去，停在 ${p.x}`);
  assert.ok(falls < 2, `掉下去 ${falls} 次`);
});

test('光桥：最后一箭落地时正往回穿，滑出近岸也能看完挂灯并拿回操作', () => {
  begin(A - 180);
  g.shoot(A - 80, 40, -Math.PI / 2, 720, 8);
  bot.set(-1, 0);
  g.key('dash');
  assert.ok(
    go(0.5, null, () => !p.ctl && p.dashing),
    '演出应在穿行途中接管镜头',
  );
  bot.set(0, 0);
  go(0.5);
  assert.ok(p.x < A - 440 && !p.ctl, '余势把她带出挂灯范围');
  assert.ok(
    go(8, null, () => p.ctl),
    '光桥应照常铺开，不能等一个无法靠近的玩家',
  );
  assert.ok(!g.cam.look && g.level.plats.some((q) => q.move && !q.off));
  assert.ok(go(12, null, () => told('sun')));
  assert.deepEqual(of('sun'), all('sun'));
  go(1);
  assert.ok(g.beats.who.zhu.back, '退到远处后灯应回到身边');
  bot.set(1, 0);
  assert.ok(
    go(2, null, () => p.x > A - 180),
    '玩家能重新走到光桥前',
  );
});

test('光桥：从对岸醒来、死了再来、说过了再来，灯都会自己挂上去', () => {
  begin(B + 200);
  go(1);
  assert.ok(g.beats.who.zhu.back);
  begin(A - 700);
  g.save.tell('ding.sun', -1);
  begin(A - 200, { keep: true });
  assert.ok(go(8, null, () => g.level.plats.some((q) => q.move && !q.off)));
  assert.equal(of('sun').length, 0);
});

test('支离疏：说完才有重击；没压住说一次，碎了说一次', () => {
  begin(10200);
  assert.ok(!g.combat.hasHeavy);
  bot.set(1, 0);
  go(0.8);
  bot.set(0, 0);
  assert.ok(go(80, press, () => told('li')));
  assert.deepEqual(of('li').length > 0, true);
  assert.ok(g.combat.hasHeavy && g.combat.record.heavy && p.ctl);
  // every line, for whoever listens
  begin(10200);
  bot.set(1, 0);
  go(0.8);
  bot.set(0, 0);
  assert.ok(go(80, null, () => told('li')));
  assert.deepEqual(of('li'), all('li'));
  const e = g.stage.spawn({ k: 'jian', x: 10690, y: 0, f: -1, husk: 1 });
  p.reset(10580, 0);
  p.f = 1;
  go(1.2);
  const hit = (h) => e.onHit({ dir: 1, dmg: h ? 78 : 11, push: 0, heavy: h, charged: !!h, committed: !!h });
  for (let i = 0; i < 3; i++) hit(0);
  go(1);
  assert.equal(of('rash').length, 0, '还没压过，不该说急');
  hit(0);
  assert.ok(go(8, null, () => told('rash')));
  for (let i = 0; i < 3; i++) hit(0);
  hit(1);
  assert.ok(e.gone);
  assert.ok(go(8, null, () => told('crisp')));
  assert.deepEqual([of('rash'), of('crisp')], [all('rash'), all('crisp')]);
});

test('从树洞那边醒来，重击已经会了；第一章没有', () => {
  begin(11970);
  assert.ok(g.combat.hasHeavy);
  g.combat.restore({});
  g.load('four', { x: 300, y: 0 });
  assert.ok(!g.combat.hasHeavy);
});

test('玉骸散了以后三句，说完接着走', () => {
  begin(15000);
  g.save.tell('ding.li', -1);
  bot.set(1, 0);
  assert.ok(go(12, null, () => g.bossFoe && g.bossFoe.st === 'fight'));
  bot.set(0, 0);
  g.god = true;
  g.bossFoe.finish();
  assert.ok(go(40, null, () => told('ox')));
  assert.deepEqual(of('ox'), all('ox'));
  go(0.2);
  assert.ok(p.ctl && !g.arena);
});

test('庖丁散场：玉人摸脸，再说还刀；出谷进庭院，支离疏在，话说完进涸辙泽', () => {
  begin(L0.end - 420);
  bot.set(1, 0);
  go(1);
  bot.set(0, 0);
  go(16, press);
  g.god = true;
  const b = g.bossFoe;
  const mine = () => g.talk.L.some((l) => ['zhu', 'jade'].includes(l[0]));
  assert.ok(
    go(
      120,
      (i) => {
        if (!b.over && b.st === 'fight' && i % 60 === 0) b.hurtBy(1e6);
        if (i % 20 === 0 && g.talk.on && !mine()) g.talk.press('ok');
        if (!b.parting || !p.ctl) return bot.set(0, 0);
        const held = p.seams.some((s) => s.gap);
        bot.set(held ? 0 : Math.sign(b.road.x - p.x) || 1, 0);
        if (i % 12 === 0) p.press(held ? 'sheath' : 'dash');
      },
      () => told('home'),
    ),
  );
  assert.deepEqual(of('itch', 'home'), all('itch', 'home'));
  assert.ok(g.exit && g.beats.who.jade.wake > 0.9);
  bot.set(1, 0);
  assert.ok(go(30, null, () => g.level.id === 'yard'));
  said = [];
  go(2);
  bot.set(0, 0);
  assert.ok(g.beats.who.li, '支离疏没搬来');
  assert.ok(go(90, null, () => g.save.told('yard.ding') === -1));
  assert.deepEqual(
    said,
    REST.words.said.ding.map((l) => l[1]),
  );
  bot.set(1, 0);
  assert.ok(go(40, null, () => g.level.id === 'ze' && g.mode === 'play'));
});
