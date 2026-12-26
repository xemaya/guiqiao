// 罔两城: the shadow at the gate, for whom every name is taken; the bridge in the water; the mirrors, and what the light costs her who made it; and out of the city, by another name.
import { playDetail } from '../../drawings/insert.js';
import { bond } from '../../drawings/touch.js';
import { Zhu } from '../../people/zhu.js';
import { Boards } from './boards.js';
import { Glasses, Knocker, Lotus, Shadow } from './folk.js';

const PALE = [0.46, 0.56, 0.66], // what three pillars have cost her; what the mirrors do; and the fourth
  WICK = 0.78, // half the oil is gone
  GLASS = 10280, // where the mirrors close
  WALK = 10980, // so far they go hand in hand
  STROLL = 0.32;

export default (S) => {
  const { g, level: lv, words } = S,
    p = g.player,
    END = lv.end,
    LEAVE = END + 1180,
    { noble, seller, tea } = g.dream.words.aside;
  g.rule(Boards);
  const gate = S.cast('gate', new Shadow(g, 40, { like: 'spear', f: -1, robe: 3 }));
  S.cast('noble', new Shadow(g, 1480, { like: 'fan', f: 1, robe: 0, hue: 1 }));
  S.murmur(noble, { near: 420 });
  S.put(new Knocker(g, lv.span[0] - 120));
  S.cast('seller', new Shadow(g, 7780, { like: 'bow', f: -1, robe: 2, sells: 1 }));
  S.murmur(seller, { near: 420 });
  S.cast('shadeA', new Shadow(g, 11120, { y: 290, like: 'spear', f: 1, robe: 1, side: -1 }));
  S.cast('shadeB', new Shadow(g, 11260, { y: 290, like: 'fan', f: -1, robe: 2 }));
  S.murmur(tea, { near: 460 });
  const glass = S.put(new Glasses(g, GLASS));
  S.put(new Lotus(14300, lv.x1 + 900, 230, lv.boss?.lock));
  const zhu = S.cast('zhu', new Zhu(g, { pale: PALE[0] })),
    walk = () => {
      zhu.side = 0;
      zhu.follow();
    },
    let_go = () => {
      p.stroll = 1;
      zhu.dist = 146;
      zhu.ask(false);
    },
    spent = () => {
      zhu.pale = Math.max(zhu.pale, PALE[1]);
      zhu.want = WICK;
    };
  S.put({
    enter() {
      zhu.follow(true);
    },
    update() {},
    draw() {},
  });
  return [
    {
      id: 'gate',
      at: gate.x - 230,
      to: 700,
      *run() {
        yield* S.talk(words.gate);
      },
      after() {},
    },
    {
      // only when she has gone through the painted one, or has stood there for a while
      id: 'boards',
      on: 'boards:ask',
      *run() {
        yield 0.5;
        yield* S.say(words.boards);
      },
      after(before) {
        if (!before) walk();
      },
    },
    {
      id: 'mirror',
      at: GLASS - 30,
      to: GLASS + 420,
      when: () => !g.arena && !S.busy,
      *run() {
        if (S.mute) return;
        p.ctl = false;
        p.vx = 0;
        glass.x = p.x;
        glass.to = 1;
        g.sfx('shing');
        g.cam.look = [p.x, 0.9];
        g.cam.tz = 1.12;
        yield 1;
        zhu.come(p.x - 74, 30);
        g.sfx('faces');
        yield 1.5;
        p.ctl = true;
        yield* S.talk(words.mirror.slice(0, 1));
        p.ctl = false;
        // light, and nothing else
        zhu.want = 2.2;
        g.sfx('lamp');
        for (let t = 0; t < 0.5; t += 0.03) {
          glass.hole = t * 2;
          yield 0.03;
        }
        g.v.flash = 1.4;
        g.shake(22);
        g.sfx('gong');
        g.sfx('break');
        glass.burst();
        glass.hole = 0;
        zhu.y += 150;
        spent();
        zhu.want = 0.3;
        yield 1.9;
        zhu.want = WICK;
        g.sfx('lamp');
        yield 0.9;
        p.ctl = true;
        yield* S.talk(words.mirror.slice(1, 2));
        p.ctl = false;
        // her hand is behind her back. 蝶 takes it
        yield 0.9;
        p.f = -1;
        zhu.come(p.x - 50, 24);
        g.cam.look = [p.x - 26, 1, 60];
        g.cam.tz = 1.5;
        yield 0.8;
        p.rig.play('reach', [
          [0.5, 'guard', { x: 0 }, { x: 5 }],
          [1.2, 'guard', { x: 5 }, { x: 4 }],
        ]);
        yield* playDetail(g, 'insert_bond', 1.7, 0.68, () => g.sfx('silk'), bond);
        p.rig.stop();
        p.ctl = true;
        yield* S.talk(words.mirror.slice(2));
      },
      after(before) {
        glass.gone = true;
        spent();
        if (before) return;
        p.ctl = true;
        g.cam.look = null;
        g.cam.tz = 1;
        walk();
        if (!S.mute) g.beat('hand');
      },
    },
    {
      // and on they go. Nobody says anything
      id: 'hand',
      on: 'hand',
      *run() {
        p.stroll = STROLL;
        zhu.dist = 52;
        zhu.follow();
        zhu.ask(true);
        for (let t = 0; p.x < WALK && t < 30; t += 0.1) yield 0.1;
      },
      after() {
        let_go();
      },
    },
    {
      id: 'home',
      on: 'over',
      *run() {
        g.save.name();
        g.exit = null;
        zhu.pale = PALE[2];
        if (S.mute) return;
        walk();
        for (let t = 0; p.x < LEAVE && t < 60; t += 0.1) yield 0.1;
        p.stroll = STROLL;
        zhu.come(p.x - 118, 28);
        yield 0.8;
        yield* S.talk(words.out.slice(0, 1));
        // this time she does not ask whom that was meant for
        p.ctl = false;
        yield 1.5;
        p.ctl = true;
        yield* S.talk(words.out.slice(1));
      },
      after(before) {
        zhu.pale = PALE[2];
        g.save.name();
        if (before) return;
        p.stroll = 1;
        p.ctl = true;
        g.cam.look = null;
        g.exit = { t: 0, x: lv.x1 - 150 };
        walk();
      },
    },
  ];
};
