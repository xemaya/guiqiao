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
      while (g.mode === 'boot') await new Promise((r) => setTimeout(r, 50));
      await g.paintings();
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
    // the same with one of those on the way: mid('four', 'lei'); then film('dan', [...])
    mid(id, k) {
      this.play(null, id);
      const M = g.level.mids.find((q) => q.k === k),
        p = g.player;
      if (g.lesson) Object.assign(g.lesson, { i: 99, on_: false });
      g.arena = null;
      for (const q of g.groups) q.st = 'done';
      for (const e of g.foes) if (!e.lamp) e.gone = true;
      g.god = true;
      p.reset(M.at + 30, 0);
      g.advance(5);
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
    // time runs to each of these moments, keys are pressed on the way, and every moment is a picture
    async takes(ts, keys, name, each) {
      const K = keys.slice();
      let t = 0;
      for (const [i, q] of ts.entries()) {
        while (t < q - 0.001) {
          while (K.length && K[0][0] <= t + 0.001) {
            const [, k, x = 0, y = 0] = K.shift();
            set(x, y);
            g.player.press(k);
          }
          g.update(1 / 60);
          t += 1 / 60;
        }
        await g.shot(`${name}_${i}`);
        each();
      }
      set(0, 0);
    },
    async key(k, x, y, s) {
      set(x, y);
      g.player.press(k);
      g.advance(s);
    },
  };
})();

// Shared by the full journey, the practice ring and the headless scanner.
// Keep the two-script browser entry points: paste bot.js then either auto.js or duel.js.
window.bot.tactics = (() => {
  // the flash, as an eye sees it: nothing before a fifth of a second has gone by, too late after the blow
  function glance(a, n) {
    const { p, eye } = a,
      q = eye.find((v) => a.now() - v.t > 0.2 && a.now() - v.t < 0.4 && !v.used);
    if (!q || !n) return false;
    q.used = 1;
    if (q.red) {
      if (!p.canDash || n.d > 520) return false;
      a.set(a.face(n.e), 0);
      a.press('dash');
      return true;
    }
    if (n.d > 460) return false;
    a.turn(a.face(n.e));
    a.set(0, 0);
    a.press('atk');
    return true;
  }
  // what an open boss gets: everything
  function burst(a, n) {
    const { p } = a,
      S = p.seams.length;
    if (S >= 2 || (S && p.seams.some((s) => s.free || s.gold)) || (S && !p.canDash)) a.press('sheath');
    else a.cut(n.e);
    return true;
  }
  // the heavy blow, held to the full: S and J, close to him
  function heavy(a, e) {
    const { p, g } = a,
      d = Math.abs(e.x - p.x);
    if (d > 110 + e.w || !p.ground) a.set(d > 60 ? a.face(e) : 0, 0);
    else {
      a.turn(a.face(e));
      a.set(0, -1);
      g.input.atk = true;
      a.press('atk');
    }
    return true;
  }
  // the line in him: along it, and home
  function along(a, b, n) {
    const { p } = a;
    if (p.seams.some((s) => s.gap && s.gap.src === b)) a.press('sheath');
    else {
      const f = a.face(b),
        w = p.canDash && p.thread(f, 0);
      if (w && w.q === b.gap) a.set(f, 0), a.press('dash');
      else if (Math.abs(b.x - p.x) > 260) a.set(f, 0);
      else if (Math.abs(b.x - p.x) < 60) a.set(-f, 0);
      else a.cut(n.e);
    }
    return true;
  }
  const over = (a, b, c, d) => {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  // what comes flying, close enough to be sent back: she turns to it and cuts
  function send(a, r = 135) {
    const { p, g } = a,
      q = g.haz
        .filter(
          (h) =>
            h.reflectable !== false &&
            !h.back &&
            !h.gone &&
            h.vx !== undefined &&
            Math.hypot(h.x - p.x, h.y - p.cy) < r + 60,
        )
        .map((h) => ({ h, d: Math.hypot(h.x + h.vx * 0.09 - p.x, h.y + h.vy * 0.09 - p.cy) }))
        .sort((u, v) => u.d - v.d)[0];
    if (!q) return false;
    a.soon();
    if (q.d > r) return false;
    a.set(0, 0);
    a.turn(Math.sign(q.h.x - p.x) || p.f);
    a.press('atk');
    return true;
  }
  // a wave as high as a house: through it, against the way it runs
  function through(a) {
    const { p, g } = a,
      w = g.haz.find(
        (h) => h.crash && !h.down && !h.met && (p.x - h.x) * h.dir > -30 && (p.x - h.x) * h.dir < h.v * 0.17 + 40,
      );
    if (g.haz.some((h) => h.crash && !h.down && !h.met && (p.x - h.x) * h.dir > 0)) a.soon();
    if (!w || !p.canDash) return false;
    a.set(-w.dir, 0);
    a.press('dash');
    return true;
  }
  // out from under what is about to come down: red rings on the ground
  function clear(a) {
    const { p, g } = a,
      [l, r] = g.bounds(),
      L = g.haz.filter((h) => h.vx === undefined && h.wait > 0 && !h.hit && !h.crash && h.dmg),
      ok = (x) => L.every((h) => Math.abs(h.x - x) > (h.r || 40) + 26);
    if (!L.length || ok(p.x)) return false;
    for (let d = 12; d < 260; d += 12)
      for (const s of [1, -1])
        if (p.x + s * d > l + 30 && p.x + s * d < r - 30 && ok(p.x + s * d)) return a.soon(), a.set(s, 0), true;
    return false;
  }
  // what each boss is afraid of
  const KNOW = {
    // 监河侯: do not run after him. His edicts back to him, one of every volley sticks; three, and all of it comes down on his own head
    hou(a, b, n) {
      const { p } = a;
      if (b.open) {
        if (!n) return a.set(a.face(b), 0), true;
        if (n.d > 200 && n.d < 440 && p.canDash) return a.toward(b), true;
        return burst(a, n);
      }
      if (send(a, 90) || clear(a)) return true;
      if (b.mark && Math.abs(p.x - b.mark.x) < b.mark.r + 50) {
        if (b.mark.t > b.mark.T - 0.4) a.set(Math.sign(p.x - b.mark.x) || -b.f, 0);
        a.soon();
        return true;
      }
      if (b.move === 'yin' || b.move === 'yu') return true;
      if (b.move === 'fu' && n && glance(a, n)) return true;
      // Give the next fan some room. Close melee keeps the chair trapped and the edicts never arrive.
      const side = a.face(b),
        [l, r] = b.stage;
      if (!n || n.d > 470) a.set(side, 0);
      else if (n.d < 340) {
        if ((side === 1 ? p.x - l : r - p.x) < 90 && p.canDash) a.toward(b);
        else a.set(-side, 0);
      }
      return true;
    },
    // 弄影: wait for the light, and turn it, whoever it is; in between go for the man himself, the one the water shows
    nong(a, b, n) {
      // The man can be visible on the opposite bank but beyond targeting range.
      if (!n && b.open) return a.set(a.face(b), 0), true;
      if (!n) return false;
      if (b.open || b.st === 'stun') return burst(a, n);
      // In a group the nearest figure can be the one not attacking.
      // Face the wrist carrying the live cue, retaining the same delay.
      const wrist = b.attacking;
      if (b.line?.slit != null && Math.abs(a.p.x - b.line.slit) < 74) {
        a.set(0, 0);
        return true;
      }
      if (glance(a, wrist ? { e: wrist, d: Math.abs(a.p.x - wrist.x) } : n)) return true;
      if (b.move === 'lun' || b.line) return a.set(0, 0), a.soon(), true;
      return false;
    },
    // 鲁侯: along the gold line in the nearer bars, and home; three cages, and the roof comes down on him
    niao(a, b, n) {
      const { p } = a,
        c = b.cage;
      if (b.open || b.st === 'stun') return n ? burst(a, n) : false;
      if (p.seams.some((s) => s.gap && s.gap.src === c)) return a.press('sheath'), true;
      const m = c.next && c.sides.map((q) => c.next.x + q.s * c.next.w).find((x) => Math.abs(x - p.x) < 80);
      if (m !== undefined && c.next && c.next.t > c.next.T - 0.6) return a.set(Math.sign(c.next.x - p.x) || 1, 0), true;
      // An edict or dish is still in the air when the hand flashes.
      // React to the arriving dish. Wait for the seat to travel rather
      // than spending the dash while the chair is still over his head.
      const chair = a.g.haz.find(
        (h) =>
          h.from === b &&
          h.go &&
          !h.spent &&
          !h.gone &&
          (p.x - h.x) * h.dir > 0 &&
          Math.abs(h.x - p.x) < h.v * 0.22 + h.w,
      );
      if (chair && p.y < chair.h) {
        if (p.canDash) {
          a.set(-chair.dir, 0);
          a.press('dash');
        } else if (p.ground) a.jump();
        return true;
      }
      if (send(a) || (b.move === 'fu' && n && glance(a, n))) return true;
      if (c.w && !c.from) {
        const q = c.sides.map((k) => k.gap).sort((u, v) => Math.abs(u.x - p.x) - Math.abs(v.x - p.x))[0],
          s = Math.sign(q.x - p.x) || 1,
          v = Math.abs(q.a) > 0.55 ? Math.sign(q.a) * s : 0,
          length = v ? Math.SQRT2 : 1,
          w = p.canDash && p.thread(s / length, v / length);
        if (w && w.q === q) a.set(s, v), a.press('dash');
        else a.set(Math.abs(q.x - p.x) < 60 ? -s : s, 0);
        return true;
      }
      return true; // leave the melee alone until the next cage
    },
    // 守阙双剑: whatever the light says; and when both of them stand on one side, one road through both, and home
    shuang(a, b, n) {
      const { p } = a,
        B = b.big,
        both = p.seams.some((s) => s.hits.has(b) && s.hits.has(B));
      if (b.open) return n ? burst(a, n) : false;
      if (b.knotted) {
        if (n) glance(a, n);
        return true; // let a sword come first, then go through both
      }
      if (both) return a.press('sheath'), true;
      if (n && glance(a, n)) return true;
      if (b.st === 'stun') return n ? burst(a, n) : false;
      const u = b.x - p.x,
        v = B.x - p.x;
      if (p.canDash && u * v > 0 && Math.max(Math.abs(u), Math.abs(v)) < 330)
        return a.set(Math.sign(u), 0), a.press('dash'), true;
      if (b.move) return true;
      return false;
    },
    // 七窍魔: answer what comes out of the hole, and then along the gold in its nail
    qiao(a, b, n) {
      const { p } = a,
        into = (q) => {
          const f = Math.sign(q.x - p.x) || p.f,
            w = p.canDash && p.thread(f, 0);
          if (w && w.q === q) a.set(f, 0), a.press('dash');
          else {
            a.set(Math.abs(q.x - p.x) < 50 ? -f : f, 0);
            if (q.y - p.cy > 140 && p.ground) a.jump();
          }
          a.soon();
          return true;
        };
      if (b.parting) return p.seams.some((s) => s.gap && s.gap.src === b) ? (a.press('sheath'), true) : into(b.road);
      if (b.lit) return into(b.lit.gap);
      if (b.wet) {
        // Read the places he has marked on the ground. Leave time to
        // notice, then run rather than dash through the falling drops.
        const { dry, step, t } = b.wet;
        const start = b.x - p.x;
        const dx = dry.map((i) => start + i * step).sort((u, v) => Math.abs(u) - Math.abs(v))[0];
        a.set(t > 0.42 && Math.abs(dx) > 31 ? Math.sign(dx) : 0, 0);
        return true;
      }
      const m = b.move,
        S = a.g.foes.find((e) => e.of === b && e.q && !e.gone);
      if (S) return b.shell > 1 || !a.g.combat.hasHeavy ? (a.cut(S), true) : heavy(a, S);
      if (m === 'lang') return through(a) || true;
      if (m === 'xi') {
        const x = b.nails[2].gap.x;
        if (n && glance(a, { e: b, d: 100 })) return true;
        a.set(Math.abs(x - p.x) > 40 ? Math.sign(x - p.x) : 0, 0);
        return true;
      }
      if (m === 'xiao') {
        a.set(Math.abs(b.x - p.x) > 50 ? Math.sign(b.x - p.x) : 0, 0);
        return true;
      }
      if (m === 'shi' && b.look_ && !b.look_.cut) {
        if (b.look_.t > 0.62 && p.canDash) a.set(a.face(b), 1), a.press('dash');
        a.soon();
        return true;
      }
      return glance(a, { e: { x: p.x + p.f * 40, w: 30 }, d: 60 }) || true;
    },
    // 影主: whatever undid the one whose shape it has. Then it is her: across her own roads before its blade is home
    jing(a, b, n, T) {
      const { p } = a;
      if (b.open || b.st === 'stun') return n ? burst(a, n) : false;
      if (b.phase > 1) {
        if (b.trace) {
          // not to stand on them
          const off = (x) =>
            b.trace.L.every((s) => x < Math.min(s.a[0], s.b[0]) - 60 || x > Math.max(s.a[0], s.b[0]) + 60);
          if (!off(p.x))
            for (let d = 30; d < 500; d += 30)
              for (const s of [1, -1])
                if (off(p.x + s * d) && Math.abs(p.x + s * d - b.mid) < 700) return a.set(s, 0), a.soon(), true;
          return true;
        }
        return KNOW.self(a, b, n);
      }
      if (b.spot && Math.abs(p.x - b.spot.x) < b.spot.r + 50) {
        if (b.spot.t > b.spot.T - 0.5) a.set(Math.sign(p.x - b.spot.x) || -b.f, 0);
        a.soon();
        return true;
      }
      const w = a.g.waves.find((u) => Math.sign(p.x - u.x) === u.dir && Math.abs(p.x - u.x) < 190);
      if (w && p.ground) return a.jump(), true;
      if (!n) return true;
      if (b.shape === 'pao' && (b.gap || p.seams.some((s) => s.gap && s.gap.src === b))) return KNOW.ding(a, b, n);
      if (b.shape === 'fu') {
        if (b.hook > 0 && p.seams.length) return a.press('sheath'), true;
        if (b.charge) {
          if (Math.abs(b.x - p.x) < 420 && (p.x - b.x) * b.f > 0 && p.canDash) a.set(a.face(b), 0), a.press('dash');
          a.soon();
          return true;
        }
        if (b.last === 'li' && b.rear) return true;
      }
      return glance(a, n) || (b.last === 'xiu' && !!b.rig.move);
    },
    // 鲋鱼王. In the sand: a dry vein, through it and home, and wait behind the mud. In the sea: his own bubbles into his mouth while he draws breath
    ze(a, b, n) {
      const { p, g } = a,
        [l, r] = b.lock;
      if (b.open) {
        const own = p.seams.some((s) => s.gap && s.gap.src === b);
        if ((b.gap || own) && Math.abs(b.x - p.x) < 420) return along(a, b, n || { e: b });
        return n ? burst(a, n) : (a.set(a.face(b), 0), true);
      }
      if (through(a) || clear(a)) return true;
      if (b.mark && Math.abs(p.x - b.mark.x) < b.mark.r + 40) {
        if (b.mark.t > b.mark.T - 0.75) a.set(Math.sign(p.x - b.mark.x) || 1, 0);
        a.soon();
        return true;
      }
      const w = g.waves.find((u) => Math.sign(p.x - u.x) === u.dir && Math.abs(p.x - u.x) < 190);
      if (w && p.ground) return a.jump(), true;
      if (b.phase === 1) {
        if (p.seams.some((s) => s.gap && s.gap.src.R)) return a.press('sheath'), true;
        if (b.move !== 'li' && send(a)) return true;
        const V = b.veins.list,
          wet = V.find((v) => v.st === 'wet');
        if (n && b.move === 'wei' && glance(a, n)) return true;
        if (wet) {
          const s = Math.sign(p.x - wet.x) || 1,
            to = wet.x + s * 260;
          a.set(Math.abs(p.x - to) > 40 ? Math.sign(to - p.x) : 0, 0);
          return true;
        }
        if (b.move === 'li') return n && glance(a, n);
        const v = V.filter((q) => q.st === 'dry').sort((q, u) => Math.abs(q.x - p.x) - Math.abs(u.x - p.x))[0];
        if (!v) return false;
        const d = Math.sign(v.x - p.x) || p.f,
          t = p.canDash && p.thread(d, 0);
        a.set(d, 0);
        if (t && t.q === v.gap) a.press('dash');
        return true;
      }
      // the bubbles are left alone until he draws breath
      const L = g.haz.filter((h) => h.turnBack && !h.back);
      if ((b.inhale > 0.1 || !['pao', 'tun'].includes(b.last)) && send(a)) return true;
      const q = L.sort((u, v) => Math.hypot(u.x - p.x, u.y - p.cy) - Math.hypot(v.x - p.x, v.y - p.cy))[0];
      if (b.inhale && q) {
        a.soon();
        a.set(Math.abs(q.x - p.x) > 60 ? Math.sign(q.x - p.x) : 0, 0);
        if (q.y - p.cy > 90 && p.ground) a.jump();
        return true;
      }
      if (q && ['pao', 'tun'].includes(b.last) && Math.hypot(q.x - p.x, q.y - p.cy) < 150) {
        const f = Math.sign(p.x - q.x) || 1;
        if ((f > 0 ? r - p.x : p.x - l) < 160) return send(a, 110);
        a.set(f, 0); // walk before them, they are slow
        return true;
      }
      return (n && glance(a, n)) || ['pao', 'tun'].includes(b.last); // save bubbles for the inhale
    },
    // 断戈卫: whatever his light says. Then the line in his chest
    ge(a, b, n) {
      if (!n) return false;
      if (b.gap && b.gap.a) {
        const p = a.p,
          f = a.face(b);
        if (p.seams.some((s) => s.gap === b.gap)) return a.press('sheath'), true;
        const y = Math.sign(b.gap.a) * f;
        const align = p.thread(f * Math.SQRT1_2, y * Math.SQRT1_2);
        if (align?.q === b.gap && p.canDash) a.set(f, y), a.press('dash');
        else a.set(n.d > 132 ? f : n.d < 81 ? -f : 0, 0);
        return true;
      }
      if (b.gap) return along(a, b, n);
      if (b.st === 'stun') return burst(a, n);
      return glance(a, n) || !!b.move;
    },
    // 玉骸: whatever its light says; then the line that shows, which lies differently in each of the three joints
    hai(a, b, n) {
      const { p } = a,
        q = b.gap,
        held = p.seams.some((s) => s.gap && s.gap.src === b);
      if (held) return a.press('sheath'), true;
      if (q) {
        a.soon();
        if (q.part === 'leg') {
          const f = Math.sign(q.x - p.x) || 1,
            w = p.thread(f, 0);
          if (w && w.q === q) a.set(f, 0), a.press('dash');
          else a.set(f, 0);
          return true;
        }
        if (q.part === 'spine') {
          if (p.ground) {
            // up from beside it, not from under it
            const d = q.x - p.x;
            if (Math.abs(d) < 330) a.jump();
            a.set(Math.abs(d) > 130 ? Math.sign(d) : 0, 0);
          } else if (Math.abs(p.cy - q.y) < 110) {
            const f = Math.sign(q.x - p.x) || p.f,
              w = p.thread(f, 0);
            if (w && w.q === q) a.set(f, 0), a.press('dash');
            else a.set(f, 0);
          } else a.set(Math.sign(q.x - p.x), 0);
          return true;
        }
        const w = p.thread(0, 1);
        if (w && w.q === q) a.set(0, 1), a.press('dash');
        else if (!p.ground && (() => ((v) => v && v.q === q)(p.thread(0, -1)))()) a.set(0, -1), a.press('dash');
        else a.set(Math.sign(q.x + (Math.cos(q.a) > 0 ? -1 : 1) * 30 - p.x), 0);
        return true;
      }
      // over what runs along the floor
      const v = a.g.waves.find((u) => Math.sign(p.x - u.x) === u.dir && Math.abs(p.x - u.x) < 190);
      if (v && p.ground) return a.jump(), true;
      if (b.move === 'ta' && b.mark && Math.abs(p.x - b.mark.x) < b.mark.r + 40) {
        a.set(Math.sign(p.x - b.mark.x) || -b.f, 0);
        return true;
      }
      if (!n) return true;
      if (b.move === 'chong' && n.d < 230 && b.aim && b.aim.t < b.aim.T - 0.45) {
        a.set(-a.face(b), 0);
        return true;
      }
      return b.move === 'ta' ? true : glance(a, n) || !!b.move || b.st === 'stun';
    },
    // 雷公: not the light, the ring itself: cut when it is there. In between he can be cut like anybody
    lei(a, b, n) {
      if (!n) return false;
      const { p, g } = a,
        q = g.haz.find((h) => h.lit && !h.back && !h.spent);
      if (q) {
        if (Math.abs(q.x - p.x) < 100) {
          a.turn(Math.sign(q.x - p.x) || p.f);
          a.press('atk');
        }
        a.soon();
        return true;
      }
      if (b.open || b.st === 'stun') return burst(a, n);
      if (glance(a, n)) return true;
      if (b.move === 'dan' || b.move === 'san' || g.haz.length) {
        // out of the eye, where the rings bite and can be sent back; past him if there is a wall at her back
        const [l, r] = g.bounds(),
          f = -a.face(b),
          room = f > 0 ? r - b.x : b.x - l;
        if (n.d < 330) a.set(room > 420 ? f : -f, 0);
        return true;
      }
      return false;
    },
    // 伶人: his white silk: while he aims it, stand still and wait for the light. A sleeve that hangs stretched: go across it.
    // Three of him: the one that is in the water
    four(a, b, n) {
      const { p } = a,
        S = p.seams.length;
      // In summer, cross the extended red sleeve near its root, then include its owner in the same sheath.
      if (b.phase === 2 && !b.open) {
        const root = b.x + b.f * 179;
        if (b.level_ || (b.last === 'bind' && b.lash.length)) {
          const across = p.seams.find((s) => s.b[1] - s.a[1] > 180);
          if (across && b.lash.length) {
            if (p.seams.some((s) => s.hits.has(b)) || !p.canDash) a.press('sheath');
            else a.toward(b);
          } else if (
            p.ground &&
            p.canDash &&
            (b.lash.length || b.level_.T - b.level_.t < 0.1) &&
            Math.abs(p.x - root) < 55
          ) {
            a.set(-b.f, 1);
            a.press('dash');
          } else if (Math.abs(root - p.x) > 20) a.set(Math.sign(root - p.x), 0);
        } else if (b.floor && b.floor.T - b.floor.t < 0.22 && p.ground) a.jump();
        else if (b.last === 'bloom' && n) a.cut(n.e);
        else if (Math.abs(root - p.x) > 23) a.set(Math.sign(root - p.x), 0);
        return true;
      }
      if (!n) return false;
      if (b.open || b.st === 'stun') return burst(a, n);
      if (glance(a, n)) return true;
      if (b.faced) {
        if (S && p.seams.some((s) => s.hits.has(b))) a.press('sheath');
        else if (p.canDash && Math.abs(b.x - p.x) < 440 && b.fan && b.fan.t > 0.5) a.set(a.face(b), 0), a.press('dash');
        else a.set(Math.abs(b.x - p.x) > 260 ? a.face(b) : 0, 0);
        return true;
      }
      if ((b.aimAt || (b.last === 'spear' && b.co && b.rig.fr === 'draw')) && n.d < 440) {
        a.set(0, 0);
        a.turn(a.face(n.e));
        a.soon(); // she is waiting for just this: no time is lost thinking of something else. The eye still needs its fifth of a second
        return true;
      }
      return false;
    },
    // 庖丁: the line in him. Go along it the way it lies, then sheathe
    ding(a, b, n) {
      if (!n) return false;
      const { p } = a,
        q = b.gap,
        held = p.seams.some((s) => s.gap && s.gap.src === b);
      if (held) return a.press('sheath'), true;
      if (q && b.vis > 0.15) {
        for (const e of [1, -1]) {
          const c = Math.cos(q.a) * e,
            v = Math.sin(q.a) * e,
            x = Math.abs(c) > 0.38 ? Math.sign(c) : 0,
            y = Math.abs(v) > 0.38 ? Math.sign(v) : 0,
            l = Math.hypot(x, y),
            w = p.thread(x / l, y / l);
          if (w && w.q === q) return a.set(x, y), a.press('dash'), true;
        }
        if (!b.open && b.st !== 'stun') {
          // A sloping joint has a near end as well as a far end.
          // Take a step out of his sleeve or close the last body length
          // instead of waiting at a distance a diagonal cannot reach.
          const d = Math.abs(p.x - b.x);
          if (d > 158) a.set(a.face(b), 0);
          else if (d < 106) a.set(-a.face(b), 0);
          return glance(a, n) || true;
        }
      }
      if (b.open || b.st === 'stun') return burst(a, n);
      return glance(a, n);
    },
    // 纸鸢: the knot on his string. Get level with it or under it, go through, sheathe; then all along him while he lies there
    kun(a, b, n) {
      const { p, g } = a,
        k = b.knot,
        S = p.seams.length;
      if (!b.open && !b.challengeWindow) {
        // Wait for the tell rather than chasing an invisible cord. Keep
        // enough qi for the loose end and step out of the marked strings.
        const red = b.harp.L.find((q) => !q.cut && q.hum && Math.abs(q.x - p.x) < 70);
        if (red) return a.set(Math.sign(p.x - red.x) || 1, 0), true;
        if (b.floor && b.floor.T - b.floor.t < 0.15 && p.ground) return a.jump(), true;
        if (clear(a)) return true;
        if (n && glance(a, n)) return true;
        const shot = g.shots.find((s) => !s.back && !s.spent && Math.hypot(p.x - s.x, p.cy - s.y) < 160);
        if (shot) {
          a.turn(Math.sign(shot.x - p.x) || p.f);
          a.press('atk');
          return true;
        }
        if (Math.abs(p.x - b.mid) > 500) a.set(Math.sign(b.mid - p.x), 0);
        return true;
      }
      if (b.phase > 2 && !b.open && b.st !== 'stun') {
        // nine strings: from the ground, up and across, as many as lie that way
        const L = b.harp.L.filter((q) => !q.cut && q.k > 0.6),
          mine = p.seams.flatMap((s) => (!b.ownsEnd(s) ? [] : s.harp || [])).filter((q) => !q.cut).length;
        if (mine && (mine >= 2 || !p.canDash || b.left <= mine)) return a.press('sheath'), true;
        const red = L.find((q) => q.hum > 0.55 && Math.abs(q.x - p.x) < 60);
        if (red) return a.soon(), a.set(Math.sign(p.x - red.x) || 1, 0), true;
        if (n && glance(a, n)) return true;
        if (!p.canDash) return mine ? (a.press('sheath'), true) : false;
        const on = (s) => L.filter((q) => (q.x - p.x) * s > q.y - p.cy + 14 && (q.x - p.x) * s < 285).length,
          s = on(1) >= on(-1) ? 1 : -1;
        if (on(s) && p.cy > 60) return a.set(s, 1), a.press('dash'), true;
        a.set(Math.sign(b.mid - p.x) || 1, 0);
        return true;
      }
      if (b.open) {
        if (!p.ground && p.y > 95 && p.st !== 'plunge') {
          const target = n?.e || b;
          a.set(Math.sign(target.x - p.x), -1);
          if (Math.abs(target.x - p.x) > 210 && p.canDash) a.press('dash');
          else a.press('atk');
          return true;
        }
        if (b.segs.length < 4) return n ? burst(a, n) : false;
        if (S >= 2 || (S && !p.canDash)) a.press('sheath');
        else if (n && p.canDash) {
          const L = b.segs.length ? b.segs : [b],
            m = L.reduce((q, e) => q + e.x, 0) / L.length;
          a.set(Math.sign(m - p.x) || 1, 0);
          a.press('dash');
        } else if (n) a.cut(n.e);
        return true;
      }
      if (k.aim && p.seams.some((s) => s.hits.has(k) && b.ownsEnd(s))) return a.press('sheath'), true;
      if (n && glance(a, n)) return true;
      if (!k.aim) return false;
      const dx = k.x - p.x,
        dy = k.cy - p.cy,
        d = Math.hypot(dx, dy);
      if (p.canDash && d < 470) {
        const T = g.targets();
        for (const [x, y] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
          [0, -1],
        ]) {
          if (y < 0 && p.ground) continue;
          const l = Math.hypot(x, y);
          let q = null,
            m = 1e9;
          for (const e of T) {
            const u = e.x - p.x,
              v = e.cy - p.cy,
              r = Math.hypot(u, v),
              c = (u * x + v * y) / l / r;
            if (r > 480 || c < Math.cos(0.55)) continue;
            if (r * (2.2 - c) < m) {
              m = r * (2.2 - c);
              q = e;
            }
          }
          if (q === k) return a.set(x, y), a.press('dash'), true;
        }
      }
      if (Math.abs(dx) > 200) a.set(Math.sign(dx), 0);
      if (p.ground && dy > 60 && Math.abs(dx) < 380) a.jump();
      return true;
    },
    // 惠施: turn his sword once and his name is gone. Then every picture the way it once was undone: J for the sleeves, across the red roads, through the strings and home
    paper(a, b, n) {
      const { p, g } = a;
      if (b.bind) return g.key('atk'), true;
      if (b.order) {
        const o = b.order,
          crane = o.crane;
        if (o.stage === 'lift') {
          if (o.t > 0.55 && Math.abs(o.x - p.x) < 156) a.set(o.x < b.mid ? 1 : -1, 0);
        } else if (crane && !crane.back && !crane.spent) {
          a.turn(a.face(crane));
          if (Math.hypot(crane.x - p.x, crane.y - p.cy) < Math.hypot(crane.vx, crane.vy) * 0.166 + 30) a.press('atk');
        }
        return true;
      }
      if (b.open || b.st === 'stun') return n ? burst(a, n) : false;
      if (through(a)) return true;
      // At the bridge, put the blade down on the visible silver lift.
      // Give one answer to the main flash, at the same reaction delay as
      // everywhere else. A held attack and the simpler hands are unchanged.
      const tell = g.combat.tells.get(b);
      if (tell?.melee) {
        a.turn(a.face(b));
        if (!tell.preparing && n) glance(a, n);
        return true;
      }
      if (b.fold) {
        if (p.seams.some((s) => s.fold === b.fold)) return a.press('sheath'), true;
        if (b.gap && n) return along(a, b, n);
        if (tell?.red && n && !p.dashing) {
          if (!p.canDash && p.ground) a.jump();
          else glance(a, n);
        } else if (!b.fold.held && n && n.d > 330) a.set(a.face(b), 0);
        return true;
      }
      const law = g.haz.filter((h) => h.ch && !h.down).sort((u, v) => Math.abs(u.x - p.x) - Math.abs(v.x - p.x))[0];
      if (law) {
        const d = p.x - law.x;
        a.set(Math.abs(d) < 82 ? Math.sign(d) || 1 : 0, 0);
        a.soon();
        return true;
      }
      if (b.strings) {
        if (b.strings.armed === false) {
          const closest = b.strings.L.map((q) => q.b[0]).sort((x, y) => Math.abs(p.x - x) - Math.abs(p.x - y))[0];
          if (Math.abs(p.x - closest) < 65) a.set(closest < b.mid ? 1 : -1, 0);
          return true;
        }
        if (p.seams.some((s) => s.str === b.strings)) return a.press('sheath'), true;
        const q = b.strings.L.filter((s) => !s.cut).sort((u, v) => Math.abs(u.b[0] - p.x) - Math.abs(v.b[0] - p.x))[0];
        if (q && p.canDash && Math.abs(q.b[0] - p.x) < 260) a.set(Math.sign(q.b[0] - p.x) || 1, 0), a.press('dash');
        else if (q) a.set(Math.sign(q.b[0] - p.x), 0);
        return true;
      }
      if (b.aims) return true;
      return KNOW.self(a, b, n);
    },
    // 另一只: let him draw, then go across it, up or down, before his blade is home
    self(a, b, n) {
      const { p } = a;
      if (b.open || b.st === 'stun') return n ? burst(a, n) : false;
      if (b.roads.length && (b.home || (b.roads.length > 1 && !b.aim)) && p.canDash) {
        let q = null,
          m = 0;
        for (const [x, y] of [
          [0, 1],
          [1, 1],
          [-1, 1],
          [0, -1],
          [1, -1],
          [-1, -1],
        ]) {
          if (y < 0 && p.ground) continue;
          const l = Math.hypot(x, y),
            L = x ? 400 : 340,
            A = [p.x - (x / l) * 40, p.cy - (y / l) * 40],
            B = [p.x + (x / l) * L, Math.max(60, p.cy + (y / l) * L)],
            k = b.roads.filter((r) => over(A, B, r.a, r.b)).length;
          if (k > m) {
            m = k;
            q = [x, y];
          }
        }
        if (q) return a.set(...q), a.press('dash'), true;
        const r = b.roads[0];
        a.set(Math.sign((r.a[0] + r.b[0]) / 2 - p.x) || 1, 0);
        return true;
      }
      if (n && glance(a, n)) return true;
      if (b.aim) return true;
      return false;
    },
  };

  function hand({ key, who = 'read', every = 6, drink = false }) {
    const { g } = bot,
      b = g.bossFoe;
    const p = g.player,
      eye = [],
      press = (k) => g.key(k),
      face = (e) => Math.sign(e.x - p.x) || p.f;
    let next = 0,
      frame = 0,
      x = 0,
      y = 0,
      turn = 0,
      jump = false,
      sip = -Infinity;
    const act = {
      p,
      g,
      eye,
      face,
      press,
      turn(dir) {
        turn = dir;
      },
      now: () => frame / 60,
      soon() {}, // no extra decisions for one particular hand
      set(ax, ay) {
        x = ax;
        y = ay;
      },
      jump() {
        jump = true;
        press('jump');
      },
      cut(e) {
        const dx = Math.abs(e.x - p.x),
          w = (e.w || 0) * 0.5;
        x = dx > 90 + w ? face(e) : 0;
        y = 0;
        if (dx >= 185 + w) return;
        turn = face(e);
        if (e.cy - p.cy > 130 && p.ground) act.jump();
        else press('atk');
      },
      toward(e) {
        const dy = e.cy - p.cy;
        x = Math.abs(e.x - p.x) > Math.abs(dy) * 0.5 ? face(e) : 0;
        y = Math.abs(dy) > 80 ? Math.sign(dy) : 0;
        press('dash');
      },
    };
    const know = KNOW[key];
    if (who === 'read' && !know) throw Error(key + ' 缺少首领针对打法');
    function decide() {
      x = y = turn = 0;
      jump = false;
      const T = g.targets().filter((e) => !e.lamp);
      const n = T.map((e) => ({ e, d: Math.hypot(e.x - p.x, e.cy - p.cy) })).sort((a, b) => a.d - b.d)[0];
      if (who === 'j') return n && act.cut(n.e);
      if (who === 'hold') {
        if (!n) return;
        const dx = Math.abs(n.e.x - p.x),
          w = (n.e.w || 0) * 0.5;
        x = dx > 90 + w ? face(n.e) : 0;
        turn = face(n.e);
        if (dx < 185 + w && n.e.cy - p.cy > 130 && p.ground) act.jump();
        if (!g.input.atk && dx < 185 + w) {
          g.input.atk = true;
          press('atk');
        }
        return;
      }
      if (who === 'one' || who === 'kl') {
        if (p.seams.length) press('sheath');
        else if (n && p.canDash && n.d < 440) act.toward(n.e);
        else if (n && who === 'one' && !p.canDash) act.cut(n.e);
        else if (n && n.d >= 300) x = face(n.e);
        return;
      }
      // Use the actual charge after a break once S+J is learnt. Leave belly and knot routing to KNOW.
      if (p.atk?.charging) return;
      if (
        ['ding', 'hou', 'nong', 'jing', 'niao', 'shuang'].includes(key) &&
        g.combat.hasHeavy &&
        b.open &&
        b.payoff &&
        b.stunT > 0.85 &&
        p.ground &&
        !p.atk &&
        n &&
        n.d < 145
      )
        return heavy(act, n.e);
      if (know(act, b, n, T)) return;
      if (n && glance(act, n)) return;
      const S = p.seams;
      if (S.length && (!n || S.length >= 2 || S.some((s) => s.free || s.gold) || !p.canDash)) press('sheath');
      else if (n) {
        if (Math.abs(n.e.x - p.x) < 185 && Math.abs(n.e.cy - p.cy) < 130) act.cut(n.e);
        else if (p.canDash && n.d < 440) act.toward(n.e);
        else act.cut(n.e);
      }
    }
    return {
      flash(x, y, c) {
        eye.unshift({ t: frame / 60, red: c[1] < 0.5, x, y });
        if (eye.length > 6) eye.pop();
      },
      step(f) {
        frame = f;
        if (g.talk.on || g.talk.reading || g.combat.ultimate) return bot.set(0, 0);
        if (
          drink &&
          !g.lesson &&
          p.hp < 45 &&
          p.flask > 0 &&
          p.ctl &&
          !g.seq &&
          !p.heal &&
          p.st !== 'drink' &&
          f > sip + 72
        ) {
          press('drink');
          sip = f;
        }
        if (
          f >= next &&
          !g.seq &&
          (p.ctl || (key === 'paper' && b.bind && g.hintNow && who === 'read')) &&
          !['hurt', 'dash', 'drink'].includes(p.st)
        ) {
          next = f + every;
          decide();
        }
        if (p.atk?.charging) {
          x = 0;
          y = -1;
        } else if (who !== 'hold') g.input.atk = !!g.input.atk && p.freshAttack > 0;
        bot.set(x || (turn && turn !== p.f ? turn : 0), y, (!p.ground && p.vy > 0) || jump);
      },
    };
  }

  return { hand, glance, burst, heavy, send, through, clear };
})();
