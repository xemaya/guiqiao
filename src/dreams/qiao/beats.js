// 七窍京: everything stands. 宵烛 reads a dead man's name off a stone; she finds the gourd that nobody has split; and at the bronze door she stops, because beyond it is white, and a lamp is no use there.
// What is left of her light goes along in 蝶's lapel. Where the land ends somebody has been waiting, and lets go as well.
import { playDetail } from '../../drawings/insert.js';
import { Zhu } from '../../people/zhu.js';
import { Yin } from '../../people/yin.js';
import { knocks } from '../../drawings/knocks.js';
import { FLAME, lapel } from '../../people/wick.js';
import { rnd } from '../../util.js';
import { Door } from './door.js';
import { Still } from './still.js';
import { Bird, Brim, Gourd, Held, Rules, spill, Stele } from './folk.js';

const PALE = [0.86, 0.93], // what five pillars have cost her; and what the city takes
  WICK = [0.4, 0.3], // how high she still burns
  STROLL = 0.32,
  SEAT = 560; // from the end of the fight to where the old man sits

export default (S) => {
  const { g, level: lv, words } = S,
    p = g.player,
    door = g.rule(Door),
    still = g.rule(Still),
    { door: DOOR, inner: IN, end: END, stele: STONE, gourd: HUSK } = lv,
    EDGE = END + SEAT;
  for (const [frame, [x, o]] of [
    [-420, { like: 'fan', f: 1, cloth: 1 }],
    [150, { like: 'spear', pose: 'walk1', f: -1, cloth: 0 }],
    [250, { like: 'fan', pose: 'guard', f: -1, cloth: 2 }],
    // the queue for porridge
    [700, { like: 'bow', f: 1, cloth: 3 }],
    [780, { like: 'fan', f: 1, cloth: 0, scale: 0.8 }],
    [852, { like: 'spear', f: 1, cloth: 1 }],
    [1090, { like: 'fan', f: -1, cloth: 2 }],
    [3080, { like: 'brute', f: 1, cloth: 0, scale: 0.8 }],
    // he found the shoe and is running after whoever lost it
    [3560, { like: 'spear', pose: 'walk1', f: 1, cloth: 3, shoe: 1 }],
    [3760, { like: 'fan', pose: 'dance', f: 1, cloth: 1 }],
    [5660, { like: 'bow', f: -1, cloth: 0 }], // the porter, over his book
  ].entries())
    S.put(new Held(g, x, { ...o, frame }));
  for (const [x, y, f] of [
    [1210, 408, 1],
    [1330, 452, 1],
    [6300, 470, -1],
    [11900, 460, 1],
  ])
    S.put(new Bird(g, x, y, f));
  S.put(new Stele(g, STONE));
  S.put(new Gourd(g, ...HUSK));
  S.put(new Rules(g, 8700, 11500));
  const brim = S.put(new Brim(g, EDGE)),
    yin = S.cast('yin', Object.assign(new Yin(g, { x: EDGE, y: 2 }), { loud: 0 })),
    zhu = S.cast('zhu', new Zhu(g, { pale: PALE[0] })),
    walk = () => {
      zhu.side = 0;
      zhu.follow();
    },
    // she has left them: nobody is seen any more
    leaves = () => {
      yin.here = 0;
      yin.loud = 0;
      brim.out = true;
    };
  S.put({
    enter(at) {
      zhu.follow(true);
      zhu.want = WICK[0];
      if (at.x > IN - 100) zhu.here = 0;
    },
    update() {
      // on this side of the door nobody carries a lamp
      if (lv.inside && zhu.alpha > 0) zhu.alpha = zhu.here = 0;
      const b = g.bossFoe;
      if (b && b.loose > 3.2) still.fall();
    },
    draw() {},
  });
  return [
    {
      id: 'still',
      at: lv.start[0] + 10,
      to: 900,
      *run() {
        if (!S.mute) p.stroll = STROLL;
        yield S.mute ? 0 : 1.4;
        yield* S.say(words.still, (i) => {
          if (!S.mute) g.cam.look = i ? null : [p.x + 260, 0.6, 120];
        });
      },
      after(before) {
        p.stroll = 1;
        if (!before) g.cam.look = null;
      },
    },
    {
      id: 'stele',
      at: STONE - 170,
      to: STONE + 340,
      when: () => !g.arena && !S.busy,
      *run() {
        if (!S.mute) {
          p.stroll = STROLL;
          zhu.come(STONE + 96, 40);
          g.cam.look = [STONE - 20, 0.8, 30];
          yield 2.6; // as long as it takes to read a stone
          g.cam.look = null;
        }
        yield* S.talk(words.stele);
      },
      after(before) {
        p.stroll = 1;
        if (before) return;
        g.cam.look = null;
        walk();
      },
    },
    {
      id: 'gourd',
      at: HUSK[0] - 210,
      to: HUSK[0] + 420,
      when: () => !g.arena && !S.busy,
      *run() {
        if (!S.mute) {
          zhu.come(HUSK[0] + 120, HUSK[1] - 70);
          g.cam.look = [HUSK[0], 0.75, 60];
          p.stroll = STROLL;
          yield 1.1;
        }
        yield* S.say(words.gourd);
      },
      after(before) {
        p.stroll = 1;
        if (before) return;
        g.cam.look = null;
        walk();
      },
    },
    {
      // her feet cannot be seen any more
      id: 'gate',
      at: DOOR - 330,
      to: DOOR + 60,
      when: () => !g.arena && !S.busy && !g.bossFoe,
      *run() {
        zhu.want = WICK[1];
        zhu.pale = PALE[1];
        if (S.mute) return;
        p.stroll = STROLL;
        // she comes round to the front for once
        zhu.come(DOOR - 128, 16);
        zhu.side = 1;
        for (let t = 0; p.x < DOOR - 252 && t < 9; t += 0.05) yield 0.05;
        door.parting = true;
        // One shot across all three pieces of speech. The normal dialogue
        // setup still controls timing, facing, resume progress and skip.
        // Hold both the bars and the lens through the half-second between
        // each insert and the line that follows it.
        const frame = function* (lines, lens) {
          g.ui.show(false);
          for (const wait of S.talk(lines)) {
            if (!p.ctl) {
              g.cam.look = [p.x + 57, 0.95, 8];
              g.cam.tz = lens;
              g.scn.grip = door;
            }
            yield wait;
          }
          g.ui.show(false);
          g.talk.bars.classList.add('on');
        };
        yield* frame(words.gate.slice(0, 3), 1.67);
        p.ctl = false;
        p.vx = 0;
        p.f = 1;
        // a hand to the brow of the mask; what lies on it is snow
        g.cam.look = [p.x + 57, 0.95, 8];
        g.cam.tz = 1.73;
        zhu.come(p.x + 113, 18);
        yield* playDetail(g, 'brow', 3.26, 1.7, () => {
          spill(g, p.x + 6, p.y + 164, 10);
          g.sfx('drip');
        });
        p.ctl = true;
        yield* frame(words.gate.slice(3, 5), 1.73);
        p.ctl = false;
        g.cam.look = [p.x + 57, 0.95, 8];
        g.cam.tz = 1.79;
        zhu.want = 0.12;
        yield* playDetail(g, 'ember', 3.18, 1.72, () => {
          g.sfx('lamp');
          const [lx, ly] = lapel(p);
          g.fx.ring(lx, ly, 45, FLAME, 0.77, 0.5);
          door.carries = true;
          zhu.pale = 0.97;
        });
        // Whether watched, skipped or resumed, her light has changed hands.
        door.carries = true;
        zhu.pale = 0.97;
        p.ctl = true;
        yield* frame(words.gate.slice(5), 1.79);
      },
      after(before) {
        if (door.parting) {
          if (g.scn.grip === door) g.scn.grip = null;
          g.talk.bars.classList.remove('on');
          g.ui.show(true);
        }
        door.parting = false;
        door.open = !lv.inside;
        door.carries = true;
        p.stroll = 1;
        zhu.pale = 0.97;
        zhu.want = 0.12;
        if (before) return;
        p.ctl = true;
        g.cam.look = null;
        g.cam.tz = 1;
        g.sfx('whale');
        g.shake(6);
        zhu.come(DOOR - 210, 14);
      },
    },
    {
      // he has kept this place warm for her, and does not need it any longer
      id: 'cliff',
      on: 'over',
      *run() {
        g.exit = null;
        g.hintNow = null;
        // Retire the courtyard loop before she can hear him at the edge.
        yin.loud = 0;
        yin.k = 0;
        if (S.mute) return;
        for (let t = 0; p.x < EDGE - 300 && t < 240; t += 0.05) yield 0.05;
        p.stroll = STROLL;
        for (let t = 0; p.x < EDGE - 236 && t < 12; t += 0.05) yield 0.05;
        // two light, one heavy: the scabbard at her hip answers, and she stands still for it
        p.ctl = false;
        p.vx = 0;
        p.f = 1;
        g.cam.look = [EDGE - 120, 0.85, 20];
        yield* knocks(g, yin);
        p.ctl = true;
        yield* S.talk(words.cliff);
        p.ctl = false;
        yield 0.5;
        g.sfx('wing');
        leaves();
        for (let i = 0; i < 34; i++)
          g.fx.fly(EDGE + rnd(-60, 40), rnd(14, 130), {
            to: () => [p.x + rnd(-10, 10), p.y + rnd(50, 120)],
            size: rnd(9, 17),
            life: rnd(1.6, 3.4),
            vx: rnd(-220, 220),
            vy: rnd(60, 380),
            c: [0.93, 0.95, 0.92, 1],
          });
        yield 3;
      },
      after(before) {
        leaves();
        p.stroll = 1;
        if (before) return;
        p.ctl = true;
        g.cam.look = null;
        g.exit = { t: 0, x: lv.x1 - 150 };
      },
    },
  ];
};
