import assert from 'node:assert/strict';
import test from 'node:test';
import { Batch, STRIDE } from '../src/batch.js';
import { paperDetail } from '../src/dreams/paper/detail.js';
import { Transfer } from '../src/dreams/paper/parting.js';
import { HERE } from '../src/dreams/paper/half.js';
import { MOUTH, SEAT } from '../src/dreams/paper/place.js';
import { boot } from '../tools/headless.mjs';

test('归鞘后提刀，刀镡与鞘口随同一只手转向，投影不分离', () => {
  const p = { x: HERE - 7, y: 0, f: 1, rig: { t: 0 } };
  const page = { g: { player: p }, at: () => 60, t: 0 };
  const move = new Transfer(page, 'rise');
  const b = new Batch(512);
  let prior, min = 1;
  for (let i = 0; i <= 138; ++i) {
    page.t = p.rig.t = i / 120;
    move.update();
    const q = move.sword();
    min = Math.min(min, q.depth);
    if (!prior) assert.deepEqual(q.wrist, [MOUTH - 26, 60]);
    else assert(Math.hypot(prior[0] - q.wrist[0], prior[1] - q.wrist[1]) < 1);
    prior = q.wrist;
    // Project the actual rendered vertices back onto the long axis.
    const project = (x, y) => (x - q.x) * Math.cos(q.angle) + (y - q.y) * Math.sin(q.angle);
    for (const front of [false, true]) {
      b.reset();
      move.drawWeapon(b, front);
      assert(b.n > 0 && b.n < b.max);
      let start = Infinity, end = -Infinity;
      for (let j = 0; j < b.n * STRIDE; j += STRIDE) {
        const at = project(b.d[j], b.d[j + 1]);
        start = Math.min(start, at);
        end = Math.max(end, at);
      }
      assert(start <= 0 && end >= 0);
      if (!front) assert(start < project(...q.wrist) && project(...q.wrist) < end);
    }
    if (i === 138) {
      assert(Math.abs(q.x - p.x - 14) < 0.01);
      assert(Math.abs(q.y - 84) < 0.01);
      assert.equal(q.length, 110);
    }
  }
  assert(min > 0.15 && min < 0.18);
});

test('桥头重看两路，选择后才开始移交，灯先落再坐且不再切回飞姿', async () => {
  const { g, bot } = await boot();
  bot.play(null, 'paper');
  g.fast = false;
  g.menu.close();
  bot.set(0, 0);
  const saved = JSON.stringify(g.save.game);
  for (const kind of ['k', 'l']) {
    g.flow.start('half');
    const p = g.player, page = g.scn.page;
    const zhu = g.beats.who.zhu;
    g.advance(1);
    assert(p.ctl && !page.transfer && !g.scn.grip && !g.hintNow);
    if (kind === 'k') {
      bot.set(1, 0);
      for (let i = 0; p.x < 4890 && i < 110; ++i) g.update(1 / 60);
      bot.set(0, 0);
    }
    g.key(kind === 'k' ? 'dash' : 'sheath');
    const moves = new Set();
    let sat = false, lampY = null, spoke = false;
    for (let i = 0; i < 78 * 60 && g.mode === 'play'; ++i) {
      if (g.talk.on && i % 38 === 0) g.key('ok');
      g.update(1 / 60);
      if (page.transfer) {
        assert(!p.ctl);
        moves.add(page.transfer.gettingUp ? 'rise' : page.transfer.atTear ? 'stay' : 'reach');
        if (i % 3 === 1) g.render(1 / 60);
      }
      if (kind === 'k' && g.talk.on && g.talk.L[g.talk.i][0] === 'it') {
        spoke = true;
        for (const x of [p.x, SEAT]) {
          const u = g.cam.project(g.r, x, 60)[0];
          assert(u > 0.045 && u < 0.955);
        }
      }
      if (zhu.sits) {
        const y = zhu.lamp()[1];
        if (lampY !== null) assert(Math.abs(y - lampY) < 3.5);
        lampY = y;
        if (sat) assert.equal(zhu.pose, 'sit');
        if (zhu.pose === 'sit') sat = true;
      }
    }
    assert.equal(g.mode, 'end');
    assert.equal(g.book.end, kind);
    assert.deepEqual([...moves], kind === 'k' ? ['stay'] : ['reach', 'rise']);
    assert.equal(sat && spoke, kind === 'k');
    assert.equal(JSON.stringify(g.save.game), saved);
    assert(!page.transfer);
  }
});

test('切入合鞘时对准全景的铜口，原位合拢并跟着镜头退出', () => {
  const page = { at: x => x === MOUTH ? 59 : NaN };
  const g = { scn: { page }, mode: 'play', t: 0 };
  const detail = paperDetail(g, 'home', 1.2);
  const plate = { tex: {} }, shader = {};
  let anchor, gap, view = [0.46, 0.39];
  const r = {
    tex: { insert_palm: plate, 'opening/grip': plate, 'haoliang/sword': plate },
    bg: plate,
    asp: 16 / 9,
    paperDetails: { close: shader },
    cam: {
      project(_, x, y) {
        assert.deepEqual([x, y], [MOUTH, 59]);
        return view;
      },
    },
    full(current, params) {
      assert.equal(current, shader);
      anchor = params.uAnchor;
      gap = params.uAction[0];
    },
  };
  g.scn.insert.draw(r, 0.15);
  assert.deepEqual(anchor, [0.46, 0.61]);
  assert(gap > 0);
  g.t = 0.27;
  detail.touch();
  view = [0.48, 0.42];
  g.scn.insert.draw(r, 0.75);
  assert.deepEqual(anchor, [0.48, 1 - 0.42]);
  assert.equal(gap, 0);
  detail.end();
  assert(!g.scn.insert);
});
