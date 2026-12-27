// 分章试打每次会重新载入关卡。这里从入梦走到底，只有游戏自己能切换关卡和写进度。
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { BEFORE, ORDER, REST } from '../src/dreams/index.js';

function prologue(g, bot) {
  const p = g.player;
  g.menu.close();
  g.fast = false;
  g.flow.start('new');
  assert.equal(g.level.id, BEFORE.id);
  let guard, reader;
  const glint = g.fx.glint;
  if (g.challenge) {
    g.fx.glint = function (x, y, c, r) {
      if (!this.mute) reader?.flash(x, y, c);
      return glint.call(this, x, y, c, r);
    };
  }
  for (let f = 0; f < 150 * 60 && g.level.id === BEFORE.id; f++) {
    const b = g.bossFoe;
    if (g.pro) {
      if (f % 30 === 0) g.key('sheath');
    } else if (g.talk.on || g.talk.reading) {
      if (f % 15 === 0) g.key('atk');
    } else if (g.challenge && b && !b.over) {
      // Ordinary play can eventually chip through the chest plate. On the
      // first challenge attempt answer the spear, then thread the open seam.
      if (guard !== b) {
        guard = b;
        reader = bot.tactics.hand({ key: 'ge' });
      }
      reader.step(f);
    } else {
      let x = 1;
      if (b && !b.over) {
        guard = b;
        const d = b.x - p.x;
        x = Math.abs(d) > 200 ? Math.sign(d) : 0;
        if (p.ctl && f % 22 === 0 && (p.ground || p.y < 200)) {
          if (p.seams.length > 1 || p.seams.some((s) => s.gap)) p.press('sheath');
          else {
            x = Math.sign(d) || 1;
            p.press(p.canDash ? 'dash' : 'atk');
          }
        }
      } else if (!b) {
        if (g.lesson?.on_ && !g.lesson.done && f % 56 === 0) g.key('ok');
        if (p.ground && g.level.floorAt(p.x + 96, 12) === null) p.press('jump');
        if (!p.ground && p.y > 60 && p.vy < 35 && p.jumps > 0) p.press('jump');
        if (f % 170 === 20) p.press('atk');
        if (f % 210 === 60) p.press('dash');
        if (f % 260 === 90) p.press('sheath');
      }
      bot.set(x, 0, true);
    }
    g.update(1 / 60);
  }
  if (g.challenge) g.fx.glint = glint;
  assert.ok(guard?.over, '没有打过断戈卫');
  if (g.challenge) assert.equal(guard.round, 4);
  assert.equal(g.save.game.learnt, 1);
}

function courtyard(g, bot, from) {
  assert.equal(g.level.id, REST.id);
  assert.equal(g.flow.from, from);
  bot.set(1, 0, false);
  for (let i = 0; i < 60 * 60 && g.level.id === REST.id; i++) {
    if ((g.talk.on || g.talk.reading) && i % 20 === 0) g.key('atk');
    g.update(1 / 60);
  }
  bot.set(0, 0, false);
  assert.notEqual(g.level.id, REST.id, '未走出庭院，上一章 ' + from);
}

for (const challenge of [false, true])
  test((challenge ? '挑战' : '普通') + '单档贯通：序幕、庭院、七章实战、断柱成长及结局存档', async () => {
    // Check real pose lookups, including transitions and projectiles, without
    // inserting extra renders (these would consume the world's seeded randoms).
    const miss = new Set();
    const { g, bot, auto, store } = await boot({
      also: `
    import {Figure} from './figure.js';
    const resolvePose=Figure.prototype.frame;
    Figure.prototype.frame=function(n=this.fr) {
      const frame=resolvePose.call(this,n);
      if(!frame)globalThis.__g?.missingPose?.(this.cast+'/'+this.who+(this.names[n]||n));
      return frame;
    };
  `,
    });
    g.missingPose = (n) => miss.add(g.level.id + ' ' + n);
    if (challenge) {
      g.flow.home();
      for (const a of ['options', 'challenge', 'back']) g.menu.btns.find((b) => b.dataset.a === a).onclick();
    }
    assert.equal(g.challenge, challenge);
    prologue(g, bot);
    let previous = BEFORE.id,
      pillars = 0;
    for (const { id, pillar } of ORDER) {
      if (REST.words.said[previous]) courtyard(g, bot, previous);
      assert.equal(g.level.id, id);
      assert.equal(g.challenge, challenge);
      const saved = JSON.parse(store['guiqiao.v1']);
      assert.equal(saved.id, id);
      assert.equal(saved.combat.pillars, pillars, id);
      assert.deepEqual(saved.combat, g.combat.record, id);
      const { log } = auto(id, { skill: 0.8, max: 700, fromHere: true });
      assert.match(log.at(-1) ?? '', /^通关/, id + ' ' + log.slice(-4).join(' / '));
      if (pillar) pillars |= 1 << (pillar - 1);
      assert.equal(g.combat.record.pillars, pillars, id);
      previous = id;
    }
    assert.equal(g.mode, 'end');
    const game = JSON.parse(store['guiqiao.v1']),
      book = JSON.parse(store['guiqiao.book']);
    assert.equal(game.reach, ORDER.at(-1).id);
    assert.equal(game.done, 1);
    assert.equal(game.combat.pillars, 0b111111);
    assert.equal(game.combat.heavy, true);
    assert.equal(game.combat.butterfly, true);
    assert.equal(book.runs, 1);
    assert.equal(!!book.challenge, challenge);
    assert.equal(book.end, 'l');
    assert.deepEqual([...miss], [], '转身、蓄势或倒地时有姿势未接图');
  });
