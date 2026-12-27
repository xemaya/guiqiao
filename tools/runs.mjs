// The runs every build has to go through. One run = one process: node tools/runs.mjs <name> prints the result as one line of JSON.
import { boot, watch } from './headless.mjs';
import { ORDER, REST } from '../src/dreams/index.js';

const DREAMS = ORDER.map((d) => d.id);
export const RUNS = {};
for (const id of DREAMS)
  for (const [n, skill] of [
    ['稳', 0.8],
    ['平', 0.55],
    ['手生', 0.25],
  ])
    RUNS[`${id}-${n}`] = (G) => G.auto(id, { skill, max: 600 });

// walk through everything that is not a fight: title, lessons, pause, spoken lines, changes of form, films, the last page
RUNS.流程 = (G) => {
  const { g } = G,
    log = [],
    film = () => {
      if (g.mode === 'film' && g.film.vid) {
        const v = g.film.vid;
        v.currentTime = (v.currentTime || 0) + 1 / 60;
        v.duration = 12;
      }
    };
  const go = (sec, each) => {
    for (let i = 0; i < sec * 60; i++) {
      film();
      each && each(i);
      if (g.talk.reading && !g.menu.btns) g.key('atk');
      g.tick(1 / 60);
    }
  };
  const hold = (x, y) => G.bot.set(x, y);
  g.fast = false;
  g.flow.title();
  go(1);
  g.flow.rack();
  go(0.5);
  g.ui.stat.classList.remove('on');
  g.flow.title();
  g.flow.start('learn');
  go(6, (i) => {
    hold(1, 0);
    if (i % 40 === 0) g.player.press('atk');
    if (i % 90 === 0) g.player.press('dash');
    if (i % 130 === 0) g.player.press('sheath');
  });
  log.push(['学步', g.level.id, !!g.lesson]);
  for (const id of DREAMS) {
    G.bot.play(null, id);
    g.fast = false;
    hold(1, 0);
    go(3);
    hold(0, 0);
    g.flow.pause();
    go(0.2);
    g.menu.close();
    g.mode = 'play';
    g.ui.stat.classList.remove('on');
    const p = g.player,
      from = g.level.id;
    if (!g.level.boss) {
      let n = 0;
      p.reset(g.level.x1 - 900, 0);
      while (g.level.id === from && n++ < 40) {
        hold(1, 0);
        go(1);
      }
      hold(0, 0);
      log.push([id, 0, true, g.level.id, g.mode, n]);
      continue;
    }
    const L = g.level.boss;
    for (const q of g.groups) q.st = 'done';
    g.arena = null;
    g.god = true;
    p.reset(L.at + 30, 0);
    g.check = { x: L.at, y: 0 };
    g.tries = 0;
    go(16, (i) => {
      if (i % 50 === 0) g.talk.press('atk');
    });
    const b = g.bossFoe;
    log.push([id, !!b, b && b.st]);
    if (!b) continue;
    for (const k of [0.6, 0.25]) {
      b.hp = Math.min(b.hp, b.maxHp * k);
      go(7, (i) => {
        hold(i % 200 < 100 ? 1 : -1, 0);
        if (i % 45 === 0) p.press('atk');
        if (i % 70 === 0) p.press('dash');
        if (i % 150 === 0) p.press('sheath');
      });
      hold(0, 0);
    }
    // some of them have to be beaten once for every phase
    go(12, () => !b.over && b.st === 'fight' && (b.nails || b.settle ? b.finish() : b.hurtBy(1e6)));
    let t = 0;
    const half = g.rules.find((r) => r.halfway);
    while (g.level.id === from && g.mode !== 'end' && t++ < 130)
      go(1, (i) => {
        if (i % 30 === 0) g.talk.press('atk');
        if (half) {
          hold(0, 0);
          if (half.on && p.ctl && i % 30 === 10) g.key('sheath');
        } else if (b.parting && p.ctl) {
          if (p.seams.length && i % 20 === 10) p.press('sheath');
          else if (i % 20 === 0) {
            hold(Math.sign((b.road || b).x - p.x) || 1, 0); // the line may be a long way from him
            p.press('dash');
          }
        } else if (b.mine) {
          const to = b.maskOn ? b.maskAt : b.deskAt;
          hold(Math.sign(to - b.x), 0);
          if (b.maskOn && Math.abs(to - b.x) < 90) b.grab = true;
        } else if (b.over) hold(1, 0);
      });
    hold(0, 0);
    log.push([id, b.phase, !!b.over, g.level.id, g.mode, t]);
    if (g.level.id !== REST.id) continue;
    // what is said in the courtyard, and out on the other side
    t = 0;
    while (g.level.id === REST.id && t++ < 60)
      go(1, (i) => {
        // The first step into a courtyard is part of play. A transition
        // can finish on the final frame of go(1), before she has taken it.
        hold(p.ctl ? 1 : 0, 0);
        if (i % 30 === 0) g.talk.press('atk');
      });
    hold(0, 0);
    log.push([REST.id, id, !!g.save.told(`${REST.id}.${id}`), g.level.id, g.mode, t]);
  }
  hold(0, 0);
  go(12);
  log.push([g.mode, g.level.id, g.save.book.end, g.ui.stat.innerHTML.includes('起来吧')]);
  // and once more from where he kneels, for the other one
  const pick = (a) => g.menu.btns.find((q) => q.dataset.a === a).onclick();
  pick('t');
  go(2);
  log.push(['标题', g.mode, g.level.id]);
  g.menu.close();
  g.flow.start('half');
  let n = 0;
  while (g.mode !== 'end' && n++ < 130)
    go(1, (i) => {
      const H = g.rules.find((r) => r.halfway),
        d = H && H.on ? g.bossFoe.x + 318 - g.player.x : 0;
      hold(Math.abs(d) > 20 ? Math.sign(d) : 0, 0);
      if (H && H.on && g.player.ctl && Math.abs(d) <= 20 && i % 30 === 10) {
        g.player.f = 1;
        g.key('dash');
      }
      if (i % 30 === 0) g.talk.press('atk');
    });
  hold(0, 0);
  go(12);
  log.push([g.mode, g.level.id, g.save.book.end, g.ui.stat.innerHTML.includes('再入梦')]);
  return { log };
};

// the ways in and out: first start with its film, the ink drop, all six lessons, falling, dying, waking, the pause page, going on from a save
RUNS.起落 = async (G) => {
  const { g } = G,
    p = g.player,
    log = [],
    timers = [];
  let now = 0;
  globalThis.setTimeout = (f, ms = 0) => timers.push({ f, at: now + ms });
  globalThis.clearTimeout = (n) => {
    if (timers[n - 1]) timers[n - 1].f = null;
  };
  const go = async (sec, each, stop) => {
    for (let i = 0; i < sec * 60; i++) {
      if (g.mode === 'film' && g.film.vid) {
        const v = g.film.vid;
        v.currentTime = (v.currentTime || 0) + 1 / 30;
        v.duration = 20;
      }
      each && each(i);
      if (g.talk.reading) g.key('atk');
      g.tick(1 / 60);
      now += 1000 / 60;
      for (const q of timers)
        if (q.f && q.at <= now) {
          const f = q.f;
          q.f = null;
          f();
        }
      if (i % 6 === 0) for (let k = 0; k < 8; k++) await null;
      if (stop && stop()) return i;
    }
    return -1;
  };
  const hold = (x, y, j) => G.bot.set(x, y, j),
    at = () => [g.mode, g.level.id, Math.round(p.x), Math.round(p.y), Math.round(p.hp), p.wings, p.flask],
    pick = (a) => g.menu.btns.find((b) => b.dataset.a === a).onclick();
  g.fast = false;
  g.god = false;
  g.flow.title();
  await go(1);
  pick('new');
  await go(14, null, () => g.mode === 'play');
  log.push(['开场', ...at()]);
  await go(4);
  hold(1, 0);
  await go(6);
  log.push(['落笔', ...at()]);
  let met = null;
  await go(
    170,
    (i) => {
      const b = g.bossFoe;
      hold(1, 0);
      if (b && !b.over) {
        // the one at the bridge: through him and home, over and over
        met = b;
        const d = b.x - p.x;
        hold(Math.abs(d) > 200 ? Math.sign(d) : 0, 0);
        if (g.talk.on && i % 30 === 0) g.talk.press('ok');
        if (i % 22 || (!p.ground && p.y > 200)) return; // not higher and higher over his head
        if (p.seams.length > 1 || p.seams.some((s) => s.gap)) p.press('sheath');
        else {
          p.f = Math.sign(d) || p.f;
          p.press(p.canDash ? 'dash' : 'atk');
        }
        return;
      }
      if (i % 100 === 99) g.key('ok');
      if (p.ground && g.level.floorAt(p.x + 70, 12) === null) p.press('jump');
      if (i % 170 === 20) p.press('atk');
      if (i % 210 === 60) p.press('dash');
      if (i % 260 === 90) p.press('sheath');
      if (p.y < -60) p.y = 400;
    },
    () => g.level.id === 'four',
  );
  log.push(['学完', ...at(), !!g.lesson, !!met && met.over, g.save.game.learnt]);
  await go(3);
  hold(0, 0);
  g.lesson = null;
  g.flow.start('learn');
  await go(1);
  p.reset(5600, 0);
  g.lesson.i = 3;
  g.lesson.next();
  g.lesson.enter();
  await go(16, (i) => {
    if (g.lesson.frozen && i % 40 === 0) g.key('atk');
  });
  log.push(['格', ...at(), g.lesson.i, g.lesson.n]);
  if (g.arena) g.arena = null;
  p.reset(7000, 0);
  g.lesson.i = 4;
  g.lesson.next();
  g.lesson.enter();
  await go(16, (i) => {
    if (g.lesson.frozen && i % 40 === 0) {
      hold(1, 0);
      g.key('dash');
    } else hold(0, 0);
  });
  log.push(['无厚', ...at(), g.lesson.i, g.lesson.n]);
  hold(0, 0);
  g.load('four', { x: 5380, y: 0 });
  p.ctl = true;
  g.ui.show(true);
  hold(1, 0);
  await go(3);
  log.push(['落水', ...at()]);
  p.hp = 9;
  await go(2.5);
  hold(0, 0);
  log.push(['沉下去', ...at(), p.dead]);
  await go(5);
  log.push(['醒来', ...at(), g.stat.deaths]);
  for (const id of DREAMS) {
    G.bot.play(null, id);
    g.fast = false;
    const B = g.level.boss;
    if (!B) continue;
    for (const q of g.groups) q.st = 'done';
    p.reset(B.at + 30, 0);
    g.tried = null;
    await go(2);
    g.talk.press('ok');
    await go(4, (i) => {
      if (i % 30 === 0) g.talk.press('ok');
    });
    for (let n = 0; n < 2; n++) {
      g.god = false;
      p.inv = 0;
      p.outT = p.perfectT = 0;
      p.st = 'idle';
      p.hp = 1;
      p.hurt(50, 1, null, true);
      await go(6);
      if (p.dead) await go(3);
      p.reset(B.at + 30, 0);
      await go(4, (i) => {
        if (i % 30 === 0) g.talk.press('ok');
      });
    }
    const f = g.bossFoe;
    log.push([id + ' 输两次', ...at(), f && Math.round(f.maxHp), g.tries, p.flaskMax, g.naps]);
  }
  G.bot.play(9850, 'ding');
  g.fast = false;
  g.god = true;
  await go(0.5);
  hold(1, 0);
  await go(0.45);
  for (let k = 0; k < 4; k++) {
    p.press('dash');
    await go(0.2);
  }
  p.press('sheath');
  hold(0, 0);
  await go(4);
  log.push(['断肋落水', ...at(), g.stat.parted]);
  hold(1, 0);
  await go(2);
  hold(0, 0);
  g.check = { x: 3700, y: 0 };
  g.flow.store();
  g.key('pause');
  await go(0.5);
  pick('c');
  await go(1);
  log.push(['回到白纸', ...at()]);
  g.key('pause');
  await go(0.3);
  pick('t');
  await go(1.5);
  log.push(['标题', ...at()]);
  pick('go');
  await go(3);
  log.push(['续梦', ...at()]);
  g.key('pause');
  await go(0.2);
  pick('t');
  await go(1);
  g.save.game.reach = 'paper';
  for (const id of DREAMS) g.save.book.slips[id] = 7;
  g.flow.title();
  pick('slips');
  await go(1);
  pick('t');
  await go(0.5);
  pick('chapters');
  pick('2');
  await go(4);
  log.push(['第三梦', ...at(), p.maxWings]);
  return { log };
};

if (process.argv[1] && process.argv[1].endsWith('runs.mjs')) {
  const name = process.argv[2],
    G = await boot(),
    w = watch(G, 15);
  let result;
  try {
    result = await RUNS[name](G);
  } catch (e) {
    result = { log: ['崩溃 ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' ')] };
  }
  delete result.ms;
  console.log(JSON.stringify({ name, result, keys: w.keys, trail: w.stop() }));
  process.exit(0);
}
