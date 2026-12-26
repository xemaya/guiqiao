import test from 'node:test';
import assert from 'node:assert/strict';
import { knockPose, knocks } from '../src/drawings/knocks.js';

function rehearsal(reply) {
  const notes = [], rings = [], visible = new Set();
  const room = {};
  const g = {
    t: 17.3, scn: room, player: { x: 60, y: 0 },
    ui: { el: { classList: { add: c => visible.add(c), remove: c => visible.delete(c) } } },
    fx: { ring: (...q) => rings.push(q) },
    sfx(name, power) {
      const t = this.t - room.insert.begin;
      notes.push({ name, power, t, pose: knockPose(t, reply) });
    },
  };
  const story = knocks(g, reply ? { k: 0 } : null);
  const start = g.t;
  const step = (s) => {
    g.t = start + s;
    return story.next().done;
  };
  step(0);
  return { g, room, notes, rings, visible, step };
}

for (const fps of [20, 30, 60, 120]) {
  test('风崖与白纸崖口的两轻一重 · ' + fps + ' fps', () => {
    for (const reply of [false, true]) {
      const { room, notes, rings, visible, step } = rehearsal(reply);
      assert.equal(room.insert.key, reply ? 'reply' : 'knock');
      assert.equal(room.insert.duration, reply ? 2.02 : 2.62);
      assert(visible.has('closeView'));
      for (let i = 1; i <= fps * 3; ++i) {
        if (step(i / fps)) break;
        step(i / fps); // two world updates may share the current frame
      }
      assert.equal(room.insert, null);
      assert.equal(visible.size, 0);
      assert.deepEqual(rings.map(q => q[2]), [14, 14, 28]);
      const events = notes.map(({ name, power }) => [name, power]);
      if (!reply) {
        assert.deepEqual(events, [['click', 0], ['click', 0], ['click', 1]]);
        for (const [i, { pose, t }] of notes.entries()) {
          assert(Math.abs(t - [0.9, 1.26, 1.62][i]) <= 1 / fps + 1e-6);
          assert.equal(pose.gap, 0);
          assert.deepEqual(pose.hand.slice(0, 2), [pose.x, pose.y]);
        }
      } else {
        assert.deepEqual(events, [
          ['pot', 0.6], ['click', 0], ['pot', 0.6], ['click', 0], ['pot', 1], ['click', 1],
        ]);
        for (const j of [0, 2, 4]) {
          const a = notes[j], b = notes[j + 1];
          const tip = 162 + 77 * Math.sin(a.pose.bend) + 20 * Math.cos(a.pose.bend);
          assert(Math.abs(tip - 201) < 1e-6);
          assert(Math.abs(b.t - a.t - 0.1) < 1 / fps + 1e-6);
          assert(a.pose.bowl > a.pose.heat && b.pose.heat > b.pose.bowl);
        }
      }
    }
  });
}

test('在接触前或回应前跳过，不补响，不遮住后续画面', () => {
  for (const reply of [true, false]) {
    const { room, notes, visible, step } = rehearsal(reply);
    step(reply ? 0.35 : 0.8);
    room.insert.skipped = true;
    assert(step(0.95));
    assert.deepEqual(notes.map(n => n.name), reply ? ['pot'] : []);
    assert(!room.insert && !visible.size);
  }
});

test('离开房间后旧镜头不能继续，也不能关掉新镜头', () => {
  const { g, room, notes, step } = rehearsal(false);
  g.scn = { insert: { key: 'next' } };
  assert(step(1.32));
  assert(!room.insert && g.scn.insert.key === 'next');
  assert.equal(notes.length, 0);
});
