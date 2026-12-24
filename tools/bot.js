// Pasted into the page while testing: drives the game by keys, silently, and saves frames through POST /__shot.
window.bot = (() => {
  const g = window.__g;
  g.held = true;
  g.fast = true;
  g.snd.muted = true;
  const I = g.input;
  I.poll = () => I;
  const set = (x = 0, y = 0, jump = false) => {
    I.x = x;
    I.y = y;
    I.jump = jump;
  };
  return {
    ready: async () => {
      g.held = false;
      while (
        g.mode === 'boot' ||
        !['cast_boss', 'cast_kite', 'cast_ding', 'far_void', 'room_wake'].every((n) => g.r.tex[n])
      )
        await new Promise((r) => setTimeout(r, 100));
      g.held = true;
    },
    g,
    set,
    press: (k) => g.player.press(k),
    run: (s, f) => g.advance(s, f),
    shot: (n) => g.shot(n),
    play(at, id = 'four') {
      g.menu.close();
      g.ui.title.innerHTML = '';
      g.ui.title.style.opacity = 0;
      g.stat.deaths = 0;
      g.load(id, at ? { x: at, y: 0 } : null);
      g.mode = 'play';
      g.player.ctl = true;
      g.ui.show(true);
    },
    // straight to the end of a dream; then film(move, [seconds...]) saves one frame per moment of that move
    boss(id) {
      this.play(null, id);
      const L = g.level.boss,
        p = g.player;
      for (const q of g.groups) q.st = 'done';
      g.god = true;
      p.reset(L.at + 30, 0);
      g.check = { x: L.at, y: 0 };
      g.advance(id === 'kun' ? 3.6 : 4.4);
      g.held = true;
      return g.bossFoe;
    },
    async film(move, ts, o = {}) {
      const b = g.bossFoe,
        p = g.player;
      b.halt();
      b.onBreak && b.onBreak();
      g.haz = [];
      g.waves = [];
      g.shots = [];
      if (o.phase) b.phase = o.phase;
      b.sinceFaces = 9;
      if (o.bx) b.x = b.mid + o.bx;
      p.reset(b.mid + (o.px === undefined ? -260 : o.px), 0);
      p.ctl = true;
      b.st = 'fight';
      b.force = move;
      b.next(0.02);
      let t = 0;
      const out = [];
      for (const [i, q] of ts.entries()) {
        g.advance(q - t);
        t = q;
        const n = `${o.name || b.last}_${i}`;
        await g.shot(n);
        out.push(n);
      }
      return out;
    },
    async key(k, x, y, s) {
      set(x, y);
      g.player.press(k);
      g.advance(s);
    },
  };
})();
