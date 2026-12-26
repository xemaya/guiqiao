// 扶摇海: they can fly, and they are hanging; the vane she lights at the third try; a bridge one has to go on holding; the shadow of the fish; and at the edge 蝶 knocks on her scabbard, because she wants to.
// At the end somebody says: look round at her.
import { Zhu } from '../../people/zhu.js';
import { Bridge } from './bridge.js';
import { Winds } from './winds.js';
import { Brink, Hung, Many, Shade } from './folk.js';

const PALE = [0.66, 0.84], // what four pillars have cost her, and what the fifth does
  WICK = [0.62, 0.4], // how high she still burns
  STROLL = 0.32,
  BONES = 3560,
  SPINE = 16520,
  KNOCKS = [
    [0.36, 0],
    [0.36, 0],
    [1, 1],
  ];

export default (S) => {
  const { g, level: lv, words } = S,
    p = g.player,
    END = lv.end,
    EDGE = lv.edge,
    SIT = END + 480,
    winds = g.rule(Winds),
    bridge = g.rule(Bridge),
    { smile, small, hard } = g.dream.words.aside;
  const many = S.put(new Many(g, lv.x0, lv.x1));
  for (const [x, o] of [
    [-300, { like: 'fan', f: 1, pose: 'dance', hop: 40 }],
    [140, { like: 'bow', f: -1, hop: 60 }],
    [3700, { like: 'fan', f: -1, pose: 'dance', hop: 30 }],
  ])
    S.put(new Hung(g, x, o));
  S.cast('smileA', new Hung(g, 3180, { y: 75, like: 'fan', f: 1, hop: 0, side: -1 }));
  S.cast('smileB', new Hung(g, 3290, { y: 75, like: 'fan', f: 1, hop: 0, side: 1, tint: [0.8, 0.96, 1, 1] }));
  S.murmur(smile, { near: 420 });
  S.cast('smallA', new Hung(g, 7650, { y: 435, like: 'bow', f: 1, hop: 46, scale: 0.58, side: -1 }));
  S.cast('smallB', new Hung(g, 7760, { y: 435, like: 'fan', f: -1, hop: 26, scale: 0.58, side: 1 }));
  S.murmur(small, { near: 420 });
  // those who came over the bridge, once they are over
  for (const [name, i, side] of [
    ['hardA', 1, 1],
    ['hardB', 0, -1],
  ]) {
    const q = bridge.folk[i];
    S.cast(name, {
      get x() {
        return q.x;
      },
      get gone() {
        return !bridge.done;
      },
      y: 0,
      w: 34,
      side,
      top: '19vh',
      update() {},
      draw() {},
    });
  }
  S.murmur(hard, { near: 1150 });
  const shade = S.put(new Shade(g, SPINE)),
    brink = S.put(new Brink(g, SIT)),
    zhu = S.cast('zhu', new Zhu(g, { pale: PALE[0] })),
    walk = () => {
      zhu.side = 0;
      zhu.follow();
    },
    learnt = () => {
      g.combat.unlock('butterfly');
      winds.open();
    },
    // what she looks like from here on
    fades = () => {
      zhu.pale = PALE[1];
      zhu.want = WICK[1];
    };
  S.put({
    enter() {
      zhu.follow(true);
      zhu.want = WICK[0];
    },
    update() {
      const b = g.bossFoe;
      if (many.on && b && b.axle && b.axle.down) many.loose();
    },
    draw() {},
  });
  return [
    {
      id: 'see',
      at: lv.start[0] + 10,
      to: 700,
      *run() {
        if (!S.mute) p.stroll = STROLL;
        yield S.mute ? 0 : 1.2;
        yield* S.say(words.see.slice(0, 1), () => {
          if (!S.mute) g.cam.look = [p.x + 330, 0.6, 200];
        });
        // 蝶 only points at their backs
        if (!S.mute) {
          p.rig.play('point', [
            [0.3, 'guard', { x: 0 }, { x: 5 }],
            [0.9, 'guard', { x: 5 }, { x: 4 }],
          ]);
          yield 1.3;
        }
        yield* S.say(words.see.slice(1));
      },
      after(before) {
        p.stroll = 1;
        if (!before) g.cam.look = null;
      },
    },
    {
      id: 'bones',
      at: BONES,
      to: BONES + 420,
      when: () => !g.arena && !S.busy,
      *run() {
        yield* S.talk(words.bones, (i) => {
          g.cam.look = i < 2 ? [p.x, 0.9, -160] : null;
        });
      },
      after(before) {
        if (before) return;
        g.cam.look = null;
        walk();
      },
    },
    {
      // she tries three times before it burns
      id: 'vane',
      at: lv.updraft.x - 210,
      to: lv.updraft.b + 500,
      when: () => !g.arena && !S.busy,
      *run() {
        if (S.mute) return;
        const { x, y0 } = lv.updraft;
        zhu.come(x - 92, y0 + 74);
        g.cam.look = [x, 0.7, 60];
        p.stroll = STROLL;
        yield 1.5;
        for (let i = 0; i < 3; i++) {
          zhu.want = 1.1;
          g.sfx(i < 2 ? 'empty' : 'lamp');
          g.fx.ring(x, y0 + 170, 26 + i * 16, [1, 0.72, 0.36, 1], 0.6, 0.4);
          g.fx.spark(x, y0 + 170, 1.5, 5, [1, 0.72, 0.36, 1], 300, 0.6);
          yield 0.45;
          zhu.want = i < 2 ? 0.3 : WICK[0];
          yield i < 2 ? 0.95 : 0.3;
        }
        winds.blow();
        yield 0.9;
        walk(); // or the wind leaves her behind
        p.stroll = 1;
        g.cam.look = null;
        yield* S.say(words.vane);
      },
      after(before) {
        winds.up.on = true;
        zhu.want = WICK[0];
        p.stroll = 1;
        if (before) return;
        g.cam.look = null;
        walk();
      },
    },
    {
      // who is waiting over there. What to do about it nobody says
      id: 'far',
      at: bridge.at.from - 420,
      to: bridge.x,
      when: () => !g.arena && !S.busy && !bridge.done && !bridge.seam,
      run: () => S.say(words.far),
      after(before) {
        if (!before) walk();
      },
    },
    { id: 'count', on: 'bridge:one1', run: () => S.say(words.bridge) },
    {
      id: 'arm',
      on: 'bridge:down',
      *run() {
        yield S.mute ? 0 : 0.9;
        yield* S.talk(words.arm);
      },
      after(before) {
        if (!before) walk();
      },
    },
    {
      id: 'spine',
      at: SPINE,
      to: SPINE + 800,
      when: () => !g.arena && !S.busy,
      *run() {
        if (S.mute) return;
        shade.pass();
        g.cam.look = [p.x + 160, 0.5, 170];
        p.stroll = 0.5;
        yield 3.4;
        g.cam.look = null;
        yield* S.say(words.spine);
      },
      after(before) {
        p.stroll = 1;
        if (!before) g.cam.look = null;
      },
    },
    {
      // two light, one heavy. Nobody asked her to
      id: 'cliff',
      at: EDGE - 430,
      to: EDGE + 200,
      when: () => !g.arena && !S.busy,
      *run() {
        if (S.mute) return;
        p.ctl = false;
        p.vx = 0;
        p.f = 1;
        g.cam.look = [EDGE - 180, 0.8, 20];
        g.cam.tz = 1.14;
        g.sfx('wind');
        yield 1.7;
        g.cam.look = [p.x, 1, 30];
        g.cam.tz = 1.4;
        yield 0.9;
        for (const [w, v] of KNOCKS) {
          g.sfx('click', v);
          g.fx.ring(p.x - p.f * 24, p.y + 74, 14 + v * 14, [0.8, 0.95, 1, 1], 0.7, 0.25);
          yield w;
        }
        // something in her has come loose
        g.combat.unlock('butterfly');
        g.combat.focus = 100;
        g.sfx('wing');
        g.fx.petals(
          p.x,
          p.cy,
          26,
          [
            [0.55, 0.9, 1, 1],
            [1, 1, 1, 1],
          ],
          420,
          0.8,
        );
        yield 1.1;
        g.cam.look = null;
        g.cam.tz = 1;
        p.ctl = true;
        // and here they come, with the wind
        const crowd = g.groups.find((q) => q.cliff);
        crowd.at = p.x - 1;
        const say = { k: [['U'], '按一下，剩下的她自己来'], big: '左上角的蝶亮了' };
        let used = false;
        for (let t = 0; t < 120 && crowd.st !== 'done'; t += 0.05) {
          if (g.combat.ultimate) used = true;
          g.hintNow = used ? null : say;
          yield 0.05;
        }
        g.hintNow = null;
        while (g.combat.ultimate) yield 0.05;
        winds.open();
        g.sfx('open');
        yield 0.7;
        yield* S.say(words.cliff);
      },
      after(before) {
        learnt();
        if (before) return;
        p.ctl = true;
        g.hintNow = null;
        g.cam.look = null;
        g.cam.tz = 1;
        walk();
      },
    },
    {
      // she is behind, as thin as mist, and cannot float along any more. Go back to her, and they sit down for a while; go on, and she comes after, slowly, and says the same
      id: 'home',
      on: 'over',
      *run() {
        g.exit = null;
        g.hintNow = null;
        fades();
        if (S.mute) return;
        const at = Math.max(lv.boss.lock[0] + 200, p.x - 430),
          x0 = p.x;
        zhu.come(at, 20);
        yield 0.6;
        let near = false;
        for (let t = 0; t < 60; t += 0.05) {
          if (Math.abs(p.x - zhu.x) < 150 && zhu.alpha > 0.5) {
            near = true;
            break;
          }
          if (p.x > x0 + 620 || p.x > SIT) break;
          yield 0.05;
        }
        if (!near) {
          // nobody looked round
          p.stroll = 0.6;
          zhu.follow();
          zhu.dist = 210;
          zhu.ask(true);
          yield* S.say(words.back);
          yield* S.say(words.brink);
          return;
        }
        yield* S.talk(words.back);
        // side by side, on the edge
        p.stroll = STROLL;
        zhu.dist = 84;
        zhu.follow();
        zhu.ask(true);
        const seat = Math.min(SIT, Math.max(p.x + 260, END - 120));
        brink.x = seat;
        for (let t = 0; p.x < seat && t < 30; t += 0.05) yield 0.05;
        p.ctl = false;
        p.vx = 0;
        p.f = 1;
        zhu.come(p.x - 62, 2);
        p.rig.play('seat', [
          [0.7, 'land', { y: 0 }, { y: -8 }],
          [1e4, 'land', { y: -8 }, { y: -8 }],
        ]);
        g.cam.look = [p.x + 70, 1, 60];
        g.cam.tz = 1.34;
        brink.want = 1;
        yield 1.6;
        zhu.sits = true;
        g.scn.seated = true;
        yield 1.2;
        p.ctl = true;
        yield* S.talk(words.brink);
        // as long as anybody likes. She is the first to get up
        p.ctl = false;
        yield 0.4;
        while (!g.input.x && !g.input.jump && !g.fast) yield 0.05;
        g.scn.seated = false;
        zhu.sits = false;
        yield 0.7;
        p.rig.stop();
        yield 0.3;
      },
      after(before) {
        fades();
        g.scn.seated = false;
        zhu.sits = false;
        if (before) return;
        p.rig.stop();
        p.stroll = 1;
        p.ctl = true;
        zhu.dist = 146;
        zhu.ask(false);
        g.cam.look = null;
        g.cam.tz = 1;
        g.exit = { t: 0, x: lv.x1 - 150 };
        walk();
      },
    },
  ];
};
