// Pasted after bot.js: stand her somewhere, let some time pass, save the picture. look('w1', 'four', 800, { s: 2.4 })
window.look = async (name, id, x, { y = 0, s = 1, keep = false, f = null, w = 1280, h = 720 } = {}) => {
  const g = bot.g;
  if (!keep || g.level.id !== id) bot.play(null, id);
  g.groups.forEach((q) => (q.st = 'done'));
  g.foes = g.foes.filter((e) => e.lamp);
  g.player.reset(x, y);
  g.cam.bx = undefined;
  bot.set(0, 0);
  g.advance(s, f);
  await g.shot(name);
  return [name, g.words.list.map((q) => q.t), Math.round(g.player.x)];
};
