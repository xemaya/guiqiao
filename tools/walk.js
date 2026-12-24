// Pasted after bot.js: walk through 庖丁's dream by script and keep a frame of every place where stone is cut.
window.walk = async (id, steps) => {
  const g = window.__g,
    out = [];
  for (const [k, a, b, c] of steps) {
    if (k === 'at') {
      bot.play(a, 'ding');
      g.god = true;
      g.advance(b || 0.5);
    } else if (k === 'go') {
      bot.set(a, b || 0);
      g.advance(c);
    } else if (k === 'key') {
      g.player.press(a);
      g.advance(b || 0.05);
    } else if (k === 'shot') {
      await g.shot(id + a);
    } else if (k === 'say')
      out.push([
        Math.round(g.player.x),
        Math.round(g.player.y),
        g.player.st,
        g.player.seams.length,
        g.player.wings,
        g.stat.parted || 0,
        g.stat.kills,
        g.foes.filter((e) => !e.lamp).length,
      ]);
  }
  bot.set(0, 0);
  return JSON.stringify(out);
};
