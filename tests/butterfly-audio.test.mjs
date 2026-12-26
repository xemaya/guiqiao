import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../tools/headless.mjs';
import { TUNE } from '../src/combat/tuning.js';

const { g, bot } = await boot();
const sound = g.snd;

// Record the targets sent by the real mixer. The cue has more than enough
// time left that feed() should neither restart it nor need another source.
function param(value) {
  return { value, setTargetAtTime(v) { this.value = v; } };
}

function start() {
  g.combat.restore({ butterfly: true });
  bot.play(20010, 'kun');
  const foe = g.spawn({ k: 'brute', x: g.player.x + 290, y: 0, f: -1 }, true);
  foe.hp = foe.maxHp = 1000;
  foe.awake = true;
  g.combat.focus = 100;
  sound.muted = sound.ducked = false;
  sound.ctx = { currentTime: 1 };
  sound.main = { gain: param(1) };
  sound.mus = { gain: param(0) };
  sound.lp = { frequency: param(0) };
  sound.heat = 0.85;
  const cue = (sound.cue = { src: 'kun', v: 0.62, runs: [0], next: 90 });
  sound.update(0, g);
  const gain = sound.mus.gain.value, cutoff = sound.lp.frequency.value;
  assert(gain > 0.6 && cutoff > 12000);
  g.key('ult');
  assert(g.combat.ultimate);
  return { cue, gain, cutoff };
}

function advance(dt) {
  sound.ctx.currentTime += dt;
  g.update(dt);
}

for (const fps of [30, 60, 120]) {
  test('化蝶三穿、白线停顿和合鞘保持同一战斗曲与正常混音 · ' + fps + ' fps', () => {
    const { cue, gain, cutoff } = start();
    for (let i = 0; i < Math.round(fps * TUNE.ultimate.duration); i++) {
      advance(1 / fps);
      assert.equal(sound.cue, cue);
      assert.equal(sound.mus.gain.value, gain);
      assert.equal(sound.lp.frequency.value, cutoff);
    }
    assert.equal(g.combat.ultimate, null);
    assert.equal(sound.ducked, false);
  });
}

test('化蝶时静音仍生效，暂停不偷跑，继续后仍是原曲', () => {
  const { cue, gain, cutoff } = start();
  advance(1 / 60);
  g.key('mute');
  g.key('pause');
  const t = g.combat.ultimate.t;
  advance(0.1);
  assert.equal(g.combat.ultimate.t, t);
  g.menu.btns.find((b) => b.dataset.a === 'r').onclick();
  advance(1 / 60);
  assert(g.combat.ultimate.t > t);
  assert.equal(sound.main.gain.value, 0);
  g.key('mute');
  assert.equal(sound.main.gain.value, 1);
  assert.equal(sound.cue, cue);
  assert.equal(sound.mus.gain.value, gain);
  assert.equal(sound.lp.frequency.value, cutoff);
});

test('结束或切章取消化蝶时，保留期间由其他场景发出的降音指令', () => {
  for (const cancel of [true, false]) {
    const { gain } = start();
    sound.duck(true);
    advance(1 / 60);
    assert.equal(sound.mus.gain.value, gain * 0.25);
    assert.equal(sound.lp.frequency.value, 420);
    if (cancel) g.load('qiao');
    else for (let i = 1; i < Math.round(TUNE.ultimate.duration * 60); i++) advance(1 / 60);
    assert.equal(g.combat.ultimate, null);
    assert.equal(sound.ducked, true);
  }
});
