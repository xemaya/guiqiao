// auto player + frames: film('kun', { at: 9700, every: 0.5, n: 24, tag: 'k' })
window.film = async (
  id,
  { at = null, every = 0.5, n = 24, tag = 'f', skill = 0.6, dash = 0.14, warm = 0, god = true } = {},
) => {
  let k = 0;
  const g = bot.g,
    up = g.update.bind(g),
    jobs = [];
  let f = 0,
    stop = false;
  const real = performance.now;
  g.update = (dt) => {
    up(dt);
    f++;
    if (f > warm * 60 && f % Math.round(every * 60) === 0 && k < n) {
      g.render(1 / 60);
      jobs.push([tag + k, g.r.canvas.toDataURL('image/jpeg', 0.86)]);
      k++;
    }
    if (god) g.player.hp = Math.max(g.player.hp, 60);
  };
  const r = auto(id, { at, skill, dash, max: warm + n * every + 2 });
  delete g.update;
  for (const [m, d] of jobs) await fetch('/__shot?name=' + m, { method: 'POST', body: d });
  return r;
};

// a scripted take at 30 frames a second: reel('e1', 90, (i) => { if (i === 10) press('dash') })
window.reel = async (tag, n, step, from = 0) => {
  const g = bot.g,
    S = [];
  for (let i = 0; i < n; i++) {
    step && step(i);
    g.update(1 / 60);
    g.update(1 / 60);
    g.render(1 / 30);
    if (i >= from) S.push(g.r.canvas.toDataURL('image/jpeg', 0.93));
  }
  for (let i = 0; i < S.length; i += 6)
    await Promise.all(
      S.slice(i, i + 6).map((d, k) =>
        fetch('/__shot?name=' + tag + '_' + String(i + k).padStart(3, '0'), { method: 'POST', body: d }),
      ),
    );
  return S.length;
};
