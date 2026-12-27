// 齐物纸: nothing happens on the way. Then he kneels, they say what is left to say, and she chooses (half.js); what comes of it is in ends.js.
import { paperDetail } from './detail.js';
import { ReturningLight } from './parting.js';
import { damp, sign } from '../../util.js';
import { Ends } from './ends.js';
import { Half } from './half.js';
import { Page } from './page.js';
import { BESIDE, SEAT } from './place.js';
import { Wick } from './things.js';

export default (S) => {
  const { g, words } = S,
    p = g.player,
    page = g.rule(Page),
    half = g.rule(Half),
    wick = S.put(new Wick(g)),
    zhu = S.cast('zhu', new ReturningLight(g, { alpha: 0, here: 0 })),
    ends = new Ends(S, { page, wick, zhu });

  // he has knelt, and everything of the fight is off the picture
  const kneeling = (him) => {
    him.settle();
    him.x = SEAT;
    page.show('tai');
    page.torn = 1;
    page.mouth.to = 1;
    page.shake = 0.35;
    page.hush = 0.8;
    g.snd.music(null);
    g.ui.show(false);
    g.ui.bossBar(null);
    g.cam.look = null;
    g.cam.tz = 1;
    g.arena = { lock: g.level.boss.lock, t: 0, bare: true }; // she cannot walk away from it, and nothing says so
    p.inv = 0;
    p.ctl = true;
    half.begin(him);
  };

  return [
    {
      id: 'kneels',
      on: 'kneels',
      *run(him) {
        p.ctl = false;
        if (S.mute) return;
        g.ui.show(false);
        for (let i = 0; i < 200 && !p.ground; i++) yield 0.02;
        g.cam.look = [SEAT - 70, 0.8];
        him.f = sign(p.x - him.x || 1);
        him.tick = (dt) => {
          const d = SEAT - him.x;
          him.x = damp(him.x, SEAT, 2.6, dt);
          him.mod = { r: Math.max(-0.12, Math.min(0.12, d * 0.0006 * him.f)) };
        };
        yield* ends.goes(BESIDE - 60, 330);
        p.f = 1;
        for (let i = 0; i < 160 && Math.abs(him.x - SEAT) > 8; i++) yield 0.02;
        him.halt();
        him.x = SEAT;
        him.f = -1;
        him.mod = null;
        yield 0.3;
        yield* ends.tell(words.third, him);
        yield 0.5;
        him.settle();
        him.kneels = 1;
        g.sfx('land');
        g.shake(4);
        page.mouth.to = 1;
        page.show('tai');
        yield 1.1;
        // it slips by a hair, and a corner of the stage goes dark
        g.sfx('snag');
        g.sfx('sheathSoft');
        page.mouth.out = 9;
        page.shake = 1.8;
        page.hush = 0.2;
        g.shake(5);
        yield 0.34;
        // she takes the weight of it, for the first time herself
        const palm = paperDetail(g, 'insert_palm', 2.04);
        for (let t = 0; t < 0.24; t += 0.008) {
          p.x += (BESIDE - p.x) * 0.12;
          yield 0.008;
        }
        ends.pose([
          [0.12, 'guard', { x: 6 }, {}],
          [600, 'sh1', {}, {}],
        ]);
        palm.touch();
        g.sfx('clang');
        yield 0.4;
        page.mouth.out = 17;
        page.shake = 0.5;
        page.hush = 0.85;
        yield 1.4;
        palm.end();
        yield* ends.tell(words.heavy, him);
        yield 0.7;
        wick.to = 1.5;
        yield 0.7;
        yield* ends.tell(words.lamp, him);
        wick.to = 0.6;
        yield 0.6;
        ends.free();
      },
      after(before) {
        let him = g.bossFoe;
        if (!him) {
          // from a white page, or from the title: nobody has been fought here
          him = g.bossFoe = new g.dream.boss(g, { ...g.level.boss, y: 0, done: true });
          g.foes.push(him);
        }
        g.check = { x: BESIDE, y: 0 };
        kneeling(him);
        if (!before) g.flow.store();
      },
    },
    {
      id: 'k',
      on: 'end:k',
      run: (him) => ends.stays(him),
      after: (before) => before || g.flow.ending('k'),
    },
    {
      id: 'l',
      on: 'end:l',
      run: (him) => ends.goesHome(him),
      after: (before) => before || g.flow.ending('l'),
    },
  ];
};
