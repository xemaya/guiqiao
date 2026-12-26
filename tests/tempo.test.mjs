import test from 'node:test';
import assert from 'node:assert/strict';
import { practice } from '../tools/guard/hands.mjs';
import { fight } from '../tools/guard/bout.mjs';
import { Gap, armed, meter } from '../tools/tempo-meter.mjs';
import { options, sample, summarize } from '../tools/tempo.mjs';

test('计时以实际 world 步为准，空档分开算，等待落地的招式不会提前计入', () => {
  const span = new Gap();
  for (const [dt, on] of [
    [0.125, true],
    [0.125, true],
    [1, false],
    [0.125, true],
  ])
    span.step(dt, on);
  assert.equal(span.max, 0.25);
  assert.equal(armed({ wait: 1, t: 0.1 }, 'fall', 0.01), false);
  assert.equal(armed({ t: 1, go: 0 }, 'seat', 0.01), false);
  assert.equal(armed({ t: 1, calm: true }, 'ring', 0.01), false);
  assert.equal(armed({ t: 1, go: 1 }, 'seat', 0.01), true);
  assert.equal(armed({ t: 1, go: 1, gone: true }, 'seat', 0.01), false);
});

test('连续判定的同一刀只算一次，跳过对白、失控、长前摇与同帧地波的重复计数', () => {
  const b = {
    st: 'fight',
    hp: 100,
    phase: 1,
    x: 200,
    cy: 80,
    co: {},
    tick() {},
    strike() {
      return p.hurt(9, 1, b, false);
    },
  };
  const p = {
    x: 0,
    cy: 80,
    hp: 100,
    ctl: true,
    hurt() {
      return null;
    },
  };
  const g = {
    player: p,
    mode: 'play',
    talk: {},
    fx: { glint() {} },
    blows: { run() {}, step() {} },
    haz: [],
    update() {
      this.world(1 / 120);
      this.world(1 / 120);
    },
    world() {
      this.fx.glint(0, 0, [1, 0, 0]);
      if (this.attack) b.strike([], 9, false);
      if (this.wave) this.blows.run(this.wave, 1 / 120);
    },
  };
  const w = meter({ g, b }, 'mock', null, { moves: [] });
  for (let i = 0; i < 60; i++) {
    p.ctl = i >= 15;
    g.talk.on = i >= 15 && i < 30;
    g.attack = i < 30 || i >= 45;
    if (i === 45) g.wave = { t: 0 };
    w.tick(i);
  }
  const r = w.result();
  assert.equal(r.real, 1);
  assert.equal(r.world, 1);
  assert.equal(r.combat, 0.5);
  assert.equal(r.releases, 1);
  assert.equal(r.actions, 1);
  assert.equal(r.immune, 1);
  assert.equal(r.channels, 2);
  assert.equal(r.effective, 0);
  assert.equal(r.contacts.length, 1);
  assert.equal(r.attackGap, 0.25);
});

test('自动对照按同首领、同手法、同种子相减，拒绝无法配对的报告和非法步长', () => {
  assert.throws(() => options(['--every', '0']));
  assert.throws(() => options(['--n', '2.2']));
  assert.throws(() => options(['--who', 'mash']));
  const proto = { key: 'ge', who: 'j', end: 'dead' },
    old = [1, 2, 3].map((seed, i) => ({ ...proto, seed, hit: [3, 40, 5][i] }));
  const changed = old.map((r, i) => ({ ...r, hit: [10, 41, 4][i] })).reverse();
  const [value] = summarize(changed, { rows: old });
  assert.equal(value.delta.hit, 1);
  assert.throws(() => summarize(changed, { rows: old.slice(1) }));
});

const room = await practice();
const config = { every: 6, seconds: 30, max: 90, seed: 20261224 };

test('真实飞诏按一扇计，接触结果可追溯，整批没有加速或打开无敌', async () => {
  const report = await sample(room, { ...config, key: 'hou', who: 'idle', seconds: 4 });
  assert.ok(report.events.some((e) => e.source === 'sent' && e.units > 1));
  assert.ok(report.effective <= report.releases);
  assert.ok(report.contacts.every((c) => report.events[c.id].results.includes(c.outcome)));
  assert.equal(report.cuts, 0);
  assert.ok(report.combat <= report.world && report.combatReal <= report.real);
});
test('读招按键和原 boss 工具同轨，计量不改变血量或格挡判定', async () => {
  for (const [key, who] of [
    ['lei', 'j'],
    ['kun', 'read'],
    ['four', 'j'],
  ]) {
    const cfg = { ...config, seconds: 30, max: 12, key, who, drink: false };
    const ref = await fight(room, cfg),
      r = await sample(room, cfg);
    assert.equal(r.hp, ref.hp);
    assert.equal(r.left, Math.round(ref.bossHP));
    assert.equal(r.foil, ref.parries);
    assert.equal(r.hit, ref.hits);
    assert.equal(r.reflected, ref.reflected);
    assert.ok(r.combat <= r.world && r.combatReal <= r.real);
  }
});

test('翻身、滴墨、石臂、墨爪和过身都有自己的可伤判定，不把预告当落刀', async () => {
  const a = await sample(room, { ...config, key: 'qiao', who: 'idle' });
  const b = await sample(room, { ...config, key: 'qiao', who: 'read' });
  const c = await sample(room, { ...config, key: 'paper', who: 'idle' });
  for (const r of [a, b, c]) assert.equal(r.unclassified, 0, r.key);
  for (const name of ['roll', 'ink', 'arm', 'claw'])
    assert.ok(
      [...a.events, ...b.events].some((e) => e.source === name),
      name,
    );
  assert.ok(c.events.some((e) => e.move === 'guo' && e.source === 'dash' && e.color === 'red'));
});

test('同一招连续射击保留多个生效时点，招式轮数只加一次', () => {
  const p = { x: 0, cy: 50, hp: 100, ctl: true },
    b = {
      st: 'fight',
      phase: 1,
      hp: 100,
      x: 220,
      cy: 50,
      co: {},
      *fire() {
        yield 1;
        yield 2;
      },
    };
  const g = {
    player: p,
    mode: 'play',
    talk: {},
    fx: {},
    haz: [],
    blows: { arrow() {} },
    update() {
      this.world(1 / 60);
    },
    world() {
      this.blows.arrow({ t: 0 }, 1 / 60);
    },
  };
  const w = meter({ g, b }, 'mock', null, { moves: [{ id: 'fire' }] });
  const pattern = b.fire();
  pattern.next();
  for (let f = 0; f < 5; f++) w.tick(f);
  const r = w.result();
  assert.deepEqual([r.actions, r.releases, r.effectiveActions, r.missed], [1, 5, 0, 5]);
  assert.ok(r.events.every((e) => e.move === 'fire' && e.color === 'return'));
});

test('鼓的静区只计入安全音环，两边都无效时不算出招', () => {
  class Ring {
    t = 0;
    step() {
      this.calm = true;
    }
  }
  const p = { x: 0, cy: 80, hp: 100, ctl: true },
    b = { st: 'fight', phase: 1, x: 80, cy: 80, hp: 100, co: {} };
  const g = {
    player: p,
    mode: 'play',
    talk: {},
    fx: {},
    haz: [new Ring(), new Ring()],
    blows: {
      step(dt) {
        for (const h of g.haz) h.step(dt);
      },
    },
    update() {
      this.world(1 / 60);
    },
    world(dt) {
      this.blows.step(dt);
    },
  };
  const w = meter({ g, b }, 'lei', null, { moves: [] });
  for (let f = 0; f < 10; f++) w.tick(f);
  const r = w.result();
  assert.deepEqual([r.mutedRings, r.mutedVolleys, r.releases, r.effective], [2, 1, 0, 0]);
});
