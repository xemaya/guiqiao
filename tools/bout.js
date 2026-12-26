// Puts her in front of a boss in the page /try, has him do one of his moves and takes pictures of it: await bout('ding', 'dao', [0.4, 0.9], { age: 2 }).
// before(b, g, p): anything to be done to him first; keys as in pose.js. After eval(bot.js). The pictures go to .shots/
// id: his name in the list of the sandbox (try/ring.js): 'four', 'ge', 'lei', ...
window.bout = async (
  id,
  move,
  ts,
  { age = 1, dx = -300, keys = [], before, name = `${id}_${move}`, god = true } = {},
) => {
  const { g } = bot,
    p = g.player,
    out = [],
    { boss: b } = __try.ring.enter(g, { who: [[id, 1]], phase: age, wings: 6 });
  g.god = god;
  b.since = 1e9;
  p.reset((b.mid || (b.lock[0] + b.lock[1]) / 2) + dx, 0);
  if (before) before(b, g, p);
  if (move) {
    b.force = move;
    b.next(0.05);
  }
  await bot.takes(ts, keys, name, () =>
    out.push(
      `${b.st}/${b.last} hp${Math.round(b.hp)} left${b.left} ${Math.round(b.x - p.x)},${Math.round(b.y)} S${p.seams.length}`,
    ),
  );
  return out;
};
