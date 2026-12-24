// Pasted after bot.js: 庖丁's moves, one strip of frames each.
window.cook = async (list) => {
  const f = bot.boss('ding'),
    g = window.__g,
    out = [[f.st, f.hp, f.phase, Math.round(f.x), f.stage]];
  g.god = true;
  for (const [m, ts, o] of list) {
    if (o && o.season !== undefined) {
      f.season = o.season;
      f.snap = true;
    }
    if (o && o.phase) f.phase = o.phase;
    const n = await bot.film(m, ts, { ...o, name: (o && o.name) || 'x_k' + m });
    out.push(n.length);
  }
  return JSON.stringify(out);
};

// the two changes and the ending, by letting him lose
window.cookEnd = async (id) => {
  const f = window.__g.bossFoe || bot.boss('ding'),
    g = window.__g,
    p = g.player;
  let i = 0;
  const s = async () => {
      await g.shot(id + i);
      i++;
    },
    say = [];
  f.halt();
  f.onBreak();
  f.st = 'fight';
  g.haz = [];
  p.reset(f.mid - 260, 0);
  p.ctl = true;
  f.next(0.5);
  f.hp = f.maxHp * 0.67;
  g.advance(1.1);
  await s();
  g.advance(0.9);
  await s();
  g.advance(1.0);
  await s();
  g.advance(1.2);
  await s();
  g.advance(0.7);
  await s();
  say.push([f.phase, f.season, g.haz.length]);
  f.halt();
  f.onBreak();
  g.haz = [];
  f.st = 'fight';
  f.next(0.5);
  f.hp = f.maxHp * 0.33;
  g.advance(0.8);
  await s();
  for (const t of [0.9, 0.5, 0.45, 0.45, 0.8]) {
    g.advance(t);
    await s();
  }
  say.push([f.phase, f.st]);
  f.hurtBy(9999);
  say.push([f.over, f.st]);
  g.advance(1.6);
  await s();
  g.advance(1.6);
  await s();
  for (let k = 0; k < 90 && !(f.parting && p.ctl); k++) g.advance(0.1);
  g.advance(0.9);
  await s();
  say.push([!!f.parting, p.ctl, f.fr]);
  bot.set(Math.sign(f.x - p.x) || 1, 0);
  p.press('dash');
  g.advance(0.35);
  await s();
  bot.set(0, 0);
  say.push([f.went, p.seams.length, p.x]);
  p.press('sheath');
  g.advance(0.3);
  await s();
  g.advance(0.6);
  await s();
  g.advance(0.6);
  await s();
  g.advance(0.8);
  await s();
  g.advance(1.6);
  await s();
  g.advance(2.5);
  await s();
  say.push([f.st, f.fr, g.mode, p.ctl, g.arena, f.season]);
  return JSON.stringify(say);
};
