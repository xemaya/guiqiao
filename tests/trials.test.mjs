import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { trials, rosterStep } from '../src/trials.js';

const { g, store, bot } = await boot();
await g.paintings();
const { player: p } = g;
g.fast = true;
g.render = () => {};
const frame = () => g.update(1 / 60);
function waitFor(fn, frames = 950) {
  for (let n = 0; n < frames && !fn(); n++) frame();
  assert(fn(), String(fn));
}
function action(key) {
  const button = g.menu.btns?.find((b) => b.dataset.a === key);
  assert.ok(button, key + ' ' + g.mode);
  button.onclick();
}
function list(hard = false) {
  bot.set(0, 0);
  g.flow.home();
  action('trials');
  if (g.ui.titleScreen.trialHard !== hard) action('trialMode');
}
function enter(entry) {
  action('vs-' + entry);
  assert.equal(g.trial.entry.key, entry);
  assert.equal(g.mode, 'play');
  waitFor(() => g.bossFoe.st === 'fight' && p.ctl);
  return g.bossFoe;
}

test('首领试炼可按章节上下走，左右可以逐一选中十四位、难度和返回', () => {
  list();
  assert.equal(g.menu.btns.length, 16);
  assert.deepEqual(
    g.menu.btns.slice(0, 14).map((e) => e.dataset.a),
    trials.map((e) => 'vs-' + e.key),
  );
  let i = 0;
  const indexes = new Set();
  for (let n = 0; n < 16; n++) {
    indexes.add(i);
    i = rosterStep(i, 'r');
  }
  assert.equal(indexes.size, 16);
  assert.equal(i, 0);
  assert.equal(rosterStep(10, 'u'), 8);
  assert.equal(rosterStep(12, 'd'), 13);
  assert.equal(rosterStep(0, 'u'), 14);
  assert.equal(rosterStep(0, 'l'), 15);
  action('back');
  assert.equal(g.ui.titleScreen.page, 'home');
});

test('两档逐一进场，使用章节实际位置、首领和前置能力；重开、换人和逃出不写原档', () => {
  g.save.put({
    id: 'ze',
    reach: 'qiao',
    x: 6020,
    learnt: 1,
    told: { 'paper.named': -1 },
    combat: { heavy: true, butterfly: true, breath: 4, pillars: 31 },
  });
  g.book.drunk = 3;
  g.book.slips = { ze: 7 };
  g.book.showDashes = true;
  g.save.keep();
  const owner = g.save,
    previous = JSON.stringify(store),
    oldBook = JSON.stringify(owner.book);
  const profile = g.challenge;
  for (const hard of [false, true]) {
    list(hard);
    for (const entry of trials) {
      const b = enter(entry.key);
      assert.equal(g.dream.id, entry.dream);
      const site = entry.mid ? g.level.mids.find((q) => q.k === entry.mid) : g.level.boss;
      assert.deepEqual(b.lock, site.lock);
      assert(g.save.temporary && g.save !== owner && !g.beats && !g.lesson && !g.god);
      assert.equal(g.challenge, hard);
      assert.equal(g.tries, 0);
      assert.equal(p.hp, 100);
      assert.equal(p.mp, 100);
      assert.equal(p.flask, 3);
      assert.equal(g.combat.hasHeavy, entry.index >= 3);
      assert.equal(g.combat.hasButterfly, entry.index >= 10);
      if (entry.key === 'paper') assert.equal(b.named, false);
      if (entry.key === 'qiao') assert(g.level.inside);
      g.save.tell('paper.named', -1);
      g.save.name();
      g.save.findSlip('ze', 0);
      g.flow.store();
      g.key('pause');
      assert.equal(g.mode, 'pause');
      const t = g.trial.time;
      frame();
      assert.equal(g.trial.time, t);
      action('resume');
      frame();
      assert(g.trial.time > t);
      g.key('pause');
      action('choose');
      assert.equal(g.ui.titleScreen.page, 'trials');
      assert.equal(g.menu.sel, entry.index);
      assert.equal(g.save, owner);
      assert.equal(g.challenge, profile);
      assert.equal(g.trial, null);
      assert.equal(JSON.stringify(store), previous);
      assert.equal(JSON.stringify(owner.book), oldBook);
    }
  }
  action('back');
  assert.equal(g.save.game.x, 6020);
});

test('试炼阵亡四次仍是首次强度，击杀后接着换人；成绩和剧情互不串场', () => {
  list(true);
  let b = enter('kun');
  for (let n = 0; n < 4; n++) {
    p.hurt(160, 1, b, true, false, 'spit');
    waitFor(() => g.mode === 'pause');
    assert.equal(g.trial.won, false);
    assert.match(g.trial.report(), /剑羽 100/);
    assert.equal(g.trial.damage, 100);
    assert.equal(g.tries, 0);
    action('retry');
    b = g.bossFoe;
    assert.equal(b.maxHp, 5800);
    assert.equal(p.hp, 100);
    assert.equal(p.flaskMax, 3);
    assert.equal(g.trial.damage, 0);
    assert.equal(g.trial.time, 0);
    waitFor(() => b.st === 'fight');
  }
  b.finish();
  waitFor(() => g.mode === 'pause');
  assert(g.trial.won);
  action('next');
  assert.equal(g.trial.entry.key, 'shuang');
  assert.equal(g.challenge, true);
  assert(!g.seq && !g.dying);
  g.flow.pause();
  action('choose');
  assert.equal(g.menu.sel, 11);
});

test('战报只在手动点击时复制，按实际损血记录剑羽、地火和横掠，不把火算到下一招', async () => {
  list();
  const b = enter('kun');
  let writes = [];
  const before = navigator.clipboard;
  navigator.clipboard = { writeText: async (s) => writes.push(s) };
  try {
    b.last = 'claw';
    p.hurt(11, 1, b, true, true, 'spit');
    p.inv = 0;
    p.hurt(14, -1, null, true, false, 'fire');
    p.inv = 0;
    p.hurt(18, 1, b, true, false, 'sweep');
    p.graze(2);
    p.inv = 0;
    p.hurt(14, -1, b, false);
    g.flow.pause();
    assert.deepEqual(writes, []);
    action('copy');
    await Promise.resolve();
    assert.equal(writes.length, 1);
    for (const text of ['纸鸢', '普通', '受伤 59', '剑羽 11', '落火 14', '贴地冲 20', '爪 14'])
      assert(writes[0].includes(text), text + ' ' + writes[0]);
    action('choose');
    assert.equal(writes.length, 1);
  } finally {
    navigator.clipboard = before;
  }
});

test('七窍魔要手动收完最后一鞘，梦主解除兵刃后停在结算，不代选结局', () => {
  list();
  const b = enter('qiao');
  for (const q of b.nails) q.done = true;
  b.halt();
  b.run(b.last());
  waitFor(() => b.parting);
  for (let i = 0; i < 90; i++) frame();
  assert.equal(g.mode, 'play');
  assert.equal(g.trial.won, undefined);
  b.finish();
  waitFor(() => g.mode === 'pause');
  assert(g.trial.won);
  action('next');
  const h = g.bossFoe;
  waitFor(() => h.st === 'fight' && p.ctl);
  h.finish();
  frame();
  assert.equal(g.mode, 'play');
  waitFor(() => g.mode === 'pause');
  assert(g.trial.won && !g.book.end);
  assert.equal(g.mode, 'pause');
  assert.ok(!g.menu.btns.some((q) => q.dataset.a === 'next'));
  action('choose');
  action('back');
  assert(!g.book.end && !g.trial);
});

test('十四场战报按实际招式归因。追剑已起也不会把归鹤算成追剑', () => {
  for (const e of trials) {
    list();
    const b = enter(e.key);
    const [move, [name]] = Object.entries(b.constructor.is.moves)[0];
    p.inv = 0;
    p.hurt(7, 1, b, true, false, move);
    assert(g.trial.report().includes(name + ' 7'), e.key + ' ' + g.trial.report());
    if (e.key === 'paper') {
      b.action = 'return';
      p.inv = 0;
      p.hurt(9, 1, { originMove: 'yin' }, true);
      assert.match(g.trial.report(), /覆印 · 归鹤 9/);
    }
    g.flow.pause();
    action('choose');
  }
});
