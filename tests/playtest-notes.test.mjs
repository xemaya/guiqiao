import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, RING } from '../tools/headless.mjs';
import { AIR } from '../src/look.js';
import { Display } from '../src/display.js';
import { BESIDE } from '../src/dreams/paper/place.js';

const { g, bot, seedWorld } = await boot({ also: RING });
g.menu.close();
g.render = () => {};
const p = g.player;
function tick(n) {
  for (let i = 0; i < n; i++) g.update(1 / 60);
}
function begin() {
  g.menu.close();
  g.fast = g.god = false;
  g.pro = null;
  g.mode = 'play';
  g.acc = g.slow = g.freeze = 0;
  g.ts = 1;
  g.input.device = 'keys';
  g.input.pad = {};
  g.input.h = {};
  bot.set();
  seedWorld(20261224);
}

test('界：空中收刀能过。没围出面积、少一痕、空收分开解释', () => {
  const attempt = (dy, second, delay) => {
    begin();
    g.load('learn', { x: 4080, y: 0 });
    p.ctl = true;
    tick(20);
    p.reset(4440, 0);
    p.ctl = true;
    if (dy !== null) {
      bot.set(1, dy);
      g.key('dash');
      tick(delay);
    }
    if (second) {
      bot.set(1, -dy);
      g.key('dash');
      tick(14);
    }
    bot.set();
    g.key('sheath');
    tick(52);
    return g.lesson;
  };
  assert(!attempt(1, false, 18).done);
  assert.match(g.ui.less.innerHTML, /只留了一道，连穿两次再收刀/);
  tick(80);
  assert.match(g.ui.less.innerHTML, /只留了一道，连穿两次再收刀/);
  const previous = g.input.ps5;
  g.input.ps5 = true;
  g.input.device = 'pad';
  tick(1);
  assert.match(g.ui.less.innerHTML, /只留了一道，连穿两次再收刀/);
  assert.match(g.ui.less.innerHTML, /L2/);
  g.input.ps5 = previous;
  g.input.device = 'keys';
  tick(118);
  assert.match(g.ui.less.innerHTML, /一次圈断三个/);
  assert(!attempt(0, true, 20).done);
  assert.match(g.ui.less.innerHTML, /两道痕没张开，先斜上，再斜下/);
  assert(!attempt(null, false, 0).done);
  assert.match(g.ui.less.innerHTML, /先穿两次，再收刀/);
  assert(attempt(1, true, 24).done);
});

test('半寸：从续梦回到桥头不重开战斗界面或切回章曲', () => {
  begin();
  g.save.game = { id: 'paper', x: BESIDE, y: 0, told: { 'paper.named': -1, 'paper.kneels': -1 } };
  const music = g.snd.music;
  const tracks = [];
  g.snd.music = (name) => tracks.push(name);
  try {
    g.ui.show(true);
    g.flow.start('go');
    tick(6);
    assert(g.scn.choice?.on);
    assert.equal(+g.ui.hp.style.opacity, 0);
    assert.equal(+g.ui.yao.style.opacity, 0);
    assert.equal(tracks.at(-1), null);
  } finally {
    g.snd.music = music;
    g.save.game = {};
  }
});

test('半寸：交接余键不会选中或确认，久等和战斗键不替人决定', () => {
  for (const side of ['l', 'r']) {
    begin();
    g.flow.start('half');
    tick(5);
    const h = g.scn.choice;
    const x = p.x;
    g.key(side);
    g.key('ok');
    assert(!h.free && h.on && h.selected === null && h.ok.disabled);
    tick(30);
    g.key('dash');
    g.key('sheath');
    assert(!h.free && h.on);
    tick(40);
    assert(h.free && h.on && !g.hintNow);
    g.key(side);
    for (const k of ['sheath', 'dash', 'drink', 'jump', 'atk', 'guard', 'heavy', 'ult']) g.key(k);
    bot.set(side === 'r' ? 1 : -1);
    tick(400);
    bot.set();
    assert(h.on && !g.hintNow && p.x === x);
    assert.equal(h.selected, side === 'r' ? 'k' : 'l');
    const old = h.ok;
    g.key('ok');
    assert(!h.on && !h.box);
    old.onclick();
    assert.equal(g.beats.live.filter((q) => q.b.on?.startsWith('end:')).length, 1);
  }
});

test('半寸：一直握住旧键不接受，噪声停止之后可用，不预存被挡掉的刀', () => {
  begin();
  g.flow.start('half');
  g.input.h.sheath = 1;
  tick(115);
  const h = g.scn.choice;
  assert(!h.free && h.on);
  g.input.h.sheath = 0;
  tick(4);
  assert(h.free && h.on);
  g.key('sheath');
  assert(h.on && h.selected === null);
  g.key('l');
  g.key('ok');
  assert(!h.on);
});

test('半寸：改选和退出都不写入，失效的鼠标按钮不能在重开后提交', () => {
  begin();
  const old = { id: 'ding', reach: 'kun', x: 3750, combat: { heavy: true } };
  g.save.game = old;
  const last = (g.book.end = 'k');
  const runs = g.book.runs;
  g.flow.start('half');
  tick(80);
  const h = g.scn.choice;
  h.ok.onclick();
  assert(h.on && !h.selected);
  h.options[1].onclick();
  h.options[0].onclick();
  assert(h.selected === 'l' && h.on && g.book.end === last && g.book.runs === runs);
  const stale = h.ok;
  g.flow.home();
  assert(!h.on && !h.box && g.mode === 'title');
  assert.deepEqual(g.save.game, old);
  g.menu.close();
  g.flow.start('half');
  tick(75);
  const next = g.scn.choice;
  stale.onclick();
  assert(next.on && !next.selected && !g.hintNow);
  assert.equal(g.book.end, last);
  assert.equal(g.book.runs, runs);
  g.flow.home();
});

test('监河侯：只在持续追辇时提示退开，拉开距离或返诏后就收起', () => {
  begin();
  const b = ring.enter(g, { who: [['hou', 1]], challenge: false, god: true, dist: 400 }).boss;
  b.halt();
  b.st = 'fight';
  g.hintNow = null;
  b.x = b.mid;
  p.reset(b.x + 108, 0);
  tick(30);
  assert(!b.keepBack);
  tick(60);
  assert.equal(g.hintNow?.big, '先退开几步');
  p.x = b.x + 416;
  tick(2);
  assert.notEqual(g.hintNow?.big, '先退开几步');
  g.hintNow = null;
  p.x = b.x + 100;
  tick(180);
  assert.notEqual(g.hintNow?.big, '先退开几步');
});

test('环境花瓣：仅小怪出手附近减弱，远处、战斗弹体和粒子数据不动', () => {
  begin();
  bot.play(3520, 'four');
  g.fx.airA = 1;
  const e = { x: 800, cy: 92, rig: { j: { tip: [934, 90] } } };
  const q = { kind: AIR.petals, x: 934, y: 90, z: 1, a: 1, h: 0.3, s: 1 };
  g.fx.air = [q, { ...q, x: 1724 }];
  const copy = JSON.stringify(g.fx.air);
  const shots = [...g.haz];
  const draw = () => {
    const l = [];
    g.fx.drawAmbient({ quad: (x, y, w) => l.push(w) });
    return l;
  };
  g.combat.tells.clear();
  const normal = draw();
  g.combat.tells.set(e, { melee: true });
  const raised = draw();
  assert(raised[0] < normal[0] * 0.2);
  assert.equal(normal[1], raised[1]);
  assert.equal(JSON.stringify(g.fx.air), copy);
  assert.deepEqual(shots, g.haz);
  g.combat.tells.clear();
  assert.deepEqual(draw(), normal);
});

test('慢帧：渲染计时可区分 12 和 18 FPS，物理步长仍封顶，后台长停不参与', () => {
  const d = Object.create(Display.prototype);
  const updates = [],
    costs = [];
  d.g = {
    mode: 'play',
    input: { x: 1 },
    player: {},
    pace: { step: (t) => costs.push(t) },
    update: (t) => updates.push(t),
    render() {},
  };
  d.request = () => {};
  d.reset();
  for (const t of [0, 83, 139, 1139]) d.frame(t);
  assert.deepEqual(costs, [0.083, 0.056]);
  assert.equal(Math.max(...updates), 0.05);
});
