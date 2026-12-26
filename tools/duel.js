// One fight with a boss, from the line where he wakes to the moment his life is gone, by a hand that keeps to one way of fighting.
// It is here to answer one question: does a hand that reads him do better than a hand that repeats itself?
// usage in the page /try: eval(bot.js); eval(duel.js); duel('four', { who: 'two', every: 6, seed: 1 })
//   who    one two three   dash so many times, then sheathe
//          chop            cuts and nothing else
//          chopL           cuts, and sheathes as soon as there is any seam
//          mix             cuts near, dashes far, sheathes over two seams or a free one
//          light           mix, and answers the flash: white with J, red with K
//          read            reads this boss's weak point (bot.tactics)
//          j hold kl       strict controls for bosses only: tap J, hold J, or one K then L without J
//   every  frames between two decisions: 6 = a tenth of a second
// In node: tools/bouts.mjs plays many of them.
//   mid    instead of the one at the end, one of those on the way: duel('four', { mid: 'lei' })
//   phase  the age of his it begins with; move: { four: 'stab' }, he does nothing else
//   foes   instead of the boss, these: [[kind, how far from her, { y, f, awake }]] at `at`; over when nobody is left
window.duel = (
  id,
  {
    who = 'two',
    every = 6,
    seed = 20261224,
    max = 240,
    tries = 0,
    god = false,
    watch = null,
    foes = null,
    at = 0,
    lock = 700,
    mid = null,
    phase = 1,
    move = {},
  } = {},
) => {
  const { g, set } = bot,
    p = g.player,
    R = (() => {
      let s = seed * 7 + 13;
      return () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
    })();
  // the same way in as the sandbox (try/ring.js): in headless.mjs through `also: RING`, in a page through /try
  const know = foes && ((a, b, n, T) => !!n && !!FOE[n.e.kind] && FOE[n.e.kind](a, n.e, n, T));
  window.__seed && window.__seed(seed);
  const arena = window.__try?.ring ?? window.ring;
  arena.enter(g, {
    who: foes ? [[foes[0][0], 1]] : [[mid || id, 1]],
    foes: foes && foes.map(([k, dx, o = {}]) => [k, dx, { ...o, asleep: o.awake === false }]),
    ...(foes && { on: id, at, lock: [at - lock, at + lock] }),
    dist: 560, // as far as from the line where he wakes
    phase,
    move,
    tries,
  });
  if (foes) {
    p.flaskMax = p.flask = 3;
    if (!lock) g.arena = null;
  }
  g.god = god;
  const reader = !foes && ['read', 'j', 'hold', 'kl'].includes(who) && bot.tactics.hand({ key: mid || id, who, every }),
    eye = [],
    glint = Object.getOwnPropertyDescriptor(g.fx, 'glint'),
    parried = Object.getOwnPropertyDescriptor(p, 'parried'),
    G0 = g.fx.glint,
    H0 = p.parried,
    out = {
      id,
      who,
      every,
      seed,
      t: 0,
      over: false,
      hits: 0,
      lost: 0,
      foils: 0,
      fines: 0,
      passes: 0,
      sheaths: 0,
      sips: 0,
      safe: 0,
      seq: 0,
      opens: 0,
    };
  let now = 0,
    hp0 = p.hp,
    f0 = null,
    perfect = 0,
    next = 0,
    ax = 0,
    ay = 0,
    hold = 0,
    lastSip = -9,
    broke = 0;
  g.fx.glint = function (x, y, c, r) {
    if (!this.mute && reader) reader.flash(x, y, c);
    if (!this.mute) eye.unshift({ t: now, red: c[1] < 0.5, x, y });
    if (eye.length > 6) eye.pop();
    return G0.call(this, x, y, c, r);
  };
  p.parried = function (d, q, fine) {
    out.foils++;
    if (fine) out.fines++;
    g.fx.mute = 1;
    H0.call(this, d, q, fine);
    g.fx.mute = 0;
  };
  const act = {
    p,
    g,
    R,
    eye,
    press: (k) => p.press(k),
    turn: (dir) => (p.f = dir),
    set: (x, y) => ((ax = x), (ay = y)),
    now: () => now,
    jump: () => (p.press('jump'), (hold = 1)),
    soon: () => (next -= every - Math.min(every, 4)),
    out,
  };
  const face = (e) => Math.sign(e.x - p.x) || p.f;
  const toward = (e) => {
    const dx = e.x - p.x,
      dy = e.cy - p.cy;
    ax = Math.abs(dx) > Math.abs(dy) * 0.5 ? Math.sign(dx) || p.f : 0;
    ay = Math.abs(dy) > 80 ? Math.sign(dy) : 0;
    p.press('dash');
  };
  const cut = (e) => {
    const dx = e.x - p.x,
      dy = e.cy - p.cy;
    ax = Math.abs(dx) > 90 + (e.w || 0) * 0.5 ? Math.sign(dx) : 0;
    ay = 0;
    if (Math.abs(dx) < 185 + (e.w || 0) * 0.5) {
      if (!ax) p.f = Math.sign(dx) || p.f;
      if (dy > 130 && p.ground) {
        act.jump();
        return;
      }
      p.press('atk');
    }
  };
  Object.assign(act, { face, toward, cut });
  try {
    for (let f = 0; f < max * 60; f++) {
      now = f / 60;
      const b = foes ? CROWD : g.bossFoe;
      if (b && b.st !== 'intro' && f0 === null) f0 = f;
      if (p.hp < hp0 - 0.5) {
        out.hits++;
        out.lost += hp0 - p.hp;
      }
      hp0 = p.hp;
      if (p.perfectT > 0 && !perfect) out.passes++;
      perfect = p.perfectT > 0;
      if (p.dead) break;
      if (foes ? !g.foes.some((e) => !e.gone && !e.lamp && e.rig) : b && (b.over || b.parting)) {
        out.over = true;
        break;
      }
      // 七窍魔 never reels: the gold in one of his nails is the same thing
      const bare = b && (b.open || (b.nails && !!b.lit));
      if (bare && !broke) out.opens++;
      broke = bare;
      out.safe += p.safe || p.outT > 0 || p.perfectT > 0 ? 1 : 0;
      out.seq += g.seq ? 1 : 0;
      if (
        !g.lesson &&
        p.hp < 45 &&
        p.flask > 0 &&
        p.ctl &&
        !g.seq &&
        p.heal <= 0 &&
        p.st !== 'drink' &&
        now > lastSip + 1.2
      ) {
        p.press('drink');
        lastSip = now;
      }
      if (reader) reader.step(f);
      else if (
        f >= next &&
        !(foes && now < 0.8) &&
        !g.seq &&
        p.ctl &&
        p.st !== 'hurt' &&
        p.st !== 'dash' &&
        p.st !== 'drink' &&
        b &&
        b.st !== 'intro'
      ) {
        next = f + every;
        const T0 = g.targets().filter((e) => !e.lamp),
          // 影刺 cannot be reached, but where he is can be seen: in the water
          T = T0.length ? T0 : g.foes.filter((e) => e.below && !e.gone),
          n = T.map((e) => ({ e, d: Math.hypot(e.x - p.x, e.cy - p.cy) })).sort((u, v) => u.d - v.d)[0],
          S = p.seams.length;
        ax = ay = hold = 0;
        const told = who === 'read' && know && know(act, b, n, T);
        if (told) {
          /* it has already said what to do */
        } else if ((who === 'light' || who === 'read') && n && glance(act, n)) {
          /* answered */
        } else if (!n) {
          if (S) p.press('sheath');
        } else if (who === 'one' || who === 'two' || who === 'three') {
          const k = { one: 1, two: 2, three: 3 }[who];
          if (S >= k || (S && (!p.canDash || n.d > 460))) p.press('sheath');
          else if (p.canDash && n.d < 440) toward(n.e);
          else if (!p.canDash) cut(n.e);
          else ax = face(n.e);
        } else if (who === 'chop' || who === 'chopL') {
          if (who === 'chopL' && S) p.press('sheath');
          else cut(n.e);
        } else {
          if (S >= 2 || (S && p.seams.some((s) => s.free || s.gold)) || (S && !p.canDash)) p.press('sheath');
          else if (Math.abs(n.e.x - p.x) < 185 && Math.abs(n.e.cy - p.cy) < 130) cut(n.e);
          else if (p.canDash && n.d < 440) toward(n.e);
          else cut(n.e);
        }
      }
      if (!reader) {
        if (!p.atk || !p.atk.charging) g.input.atk = g.input.atk && p.freshAttack > 0;
        else ((ax = 0), (ay = -1));
        set(ax, ay, !p.ground && p.vy > 0 ? true : !!hold);
      }
      if (watch) watch(f, g, act);
      const previous = g.seq,
        flask = p.flask;
      g.update(1 / 60);
      if (!previous && g.seq) out.sheaths++;
      if (p.flask < flask) out.sips++;
      if (!isFinite(p.x + p.y) || g.foes.some((e) => !isFinite(e.x + e.cy))) {
        out.nan = 1;
        break;
      }
    }
  } finally {
    if (glint) Object.defineProperty(g.fx, 'glint', glint);
    else delete g.fx.glint;
    if (parried) Object.defineProperty(p, 'parried', parried);
    else delete p.parried;
    g.input.atk = false;
    set(0, 0);
  }
  const n = Math.max(1, now * 60 - f0);
  return {
    ...out,
    breaches: g.bossFoe?.breachCount ?? null,
    t: +(now - f0 / 60).toFixed(1),
    lost: Math.round(out.lost),
    left: g.bossFoe ? Math.round(g.bossFoe.hp) : -1,
    safe: +(out.safe / n).toFixed(2),
    seq: +(out.seq / n).toFixed(2),
    hp: Math.round(p.hp),
    dead: p.dead,
  };
};
// The helpers are also used by the practice hands for ordinary foes.
const { glance, burst, heavy, send, through, clear } = bot.tactics,
  FOE = {
    // 司礼天工: a line of his across the way: aslant over it. Then everything
    gong(a, e, n) {
      const { p, g } = a,
        q = g.haz.find((h) => h.cord && h.from === e && !h.done && h.t > 0.05);
      if (e.st === 'hurt') return burst(a, n);
      if (q) {
        const [, y] = q.at(p.x);
        if (p.canDash && q.t > 0.2) (a.set(a.face(e), y > p.cy - 30 ? 1 : -1), p.press('dash'));
        a.soon();
        return true;
      }
      if (glance(a, n)) return true;
      if (n.d > 420) return (a.set(a.face(e), 0), true);
      return true;
    },
    // 相府玉卫: turn all of the white ones. He says himself when it is over
    wei(a, e, n) {
      if (e.st === 'hurt') return burst(a, n);
      if (glance(a, n)) return true;
      if (e.st === 'wind' || e.st === 'hit') return (a.soon(), true);
      if (n.d > 300) return (a.set(a.face(e), 0), true);
      return true;
    },
    // 提线飞仙: over her head, slantwise, and home. When she lies there, flat will do
    xian(a, e, n) {
      const { p } = a,
        dx = Math.abs(e.x - p.x);
      if (p.seams.some((s) => e.nicked.has(s))) return (p.press('sheath'), true);
      if (glance(a, n)) return true;
      if (!p.canDash) return p.seams.length ? (p.press('sheath'), true) : (a.cut(e), true);
      if (e.low) {
        if (dx < 300) (a.set(a.face(e), 0), p.press('dash'));
        else a.set(a.face(e), 0);
        return true;
      }
      if (dx < 70) a.set(-a.face(e), 0);
      else if (dx < 270 && p.ground) (a.set(a.face(e), 1), p.press('dash'));
      else a.set(a.face(e), 0);
      return true;
    },
    // 九韶钟官: nothing goes before his ring. Back to him with it, and then everything
    zhong(a, e, n) {
      const { p, g } = a,
        q = g.haz.find((h) => h.from === e && h.v && h.dir && !h.back && (p.x - h.x) * h.dir > -20);
      if (e.st === 'hurt') return burst(a, n);
      if (clear(a)) return true;
      if (glance(a, n)) return true;
      if (q) return (a.soon(), true);
      if (e.st === 'wind') return true;
      a.cut(e);
      return true;
    },
    // 替名贵人: stand still, and it has to stand still too
    ti(a, e, n, T) {
      if (glance(a, n)) return true;
      if (e.solid || e.fake) return burst(a, n);
      const q = T.find((o) => o.solid && o !== e && Math.abs(o.x - a.p.x) < 220);
      if (q) return (a.cut(q), true);
      return true;
    },
    // 影刺: across the red line, S and to one side; white as always. When he is out of the water, everything
    ci(a, e, n) {
      const { p, eye } = a;
      if (!e.below) return burst(a, n);
      if (e.road) {
        if (e.road.k > 0.35 && p.canDash) (a.set(a.face(e), -1), p.press('dash'));
        a.soon();
        return true;
      }
      return glance(a, n) || true;
    },
    // 执灯罔两: its fire back to it, and never mind the others till then
    deng(a, e, n) {
      if (send(a) || glance(a, n)) return true;
      if (e.out > 0 || e.agape || e.st === 'hurt') return burst(a, n);
      a.cut(e);
      return true;
    },
    // 旱鱼灵: the blade until it lies about, then through and home
    han(a, e, n) {
      const { p } = a;
      if (send(a) || glance(a, n)) return true;
      if (e.down > 0) {
        if (p.seams.length) p.press('sheath');
        else if (p.canDash && n.d < 440) (a.set(a.face(e), 0), p.press('dash'));
        return true;
      }
      a.cut(e);
      return true;
    },
    // 星沫鲛人: wait for her bubbles, and cut them when they are there
    jiao(a, e, n) {
      if (e.agape) return burst(a, n);
      if (send(a, 125) || glance(a, n)) return true;
      if (a.g.haz.some((h) => h.from === e && h.turnBack && !h.back)) return true;
      if (n.d < 200) return (a.cut(e), true);
      a.set(n.d > 520 ? a.face(e) : 0, 0);
      return true;
    },
    // 巡河金使: through, and back through; two gold seams, and home. When he lies on the ground, everything
    shi(a, e, n) {
      const { p } = a;
      if (e.low && (e.st === 'hurt' || e.agape)) return burst(a, n);
      if (p.seams.filter((s) => s.crest === e).length >= 2) return (p.press('sheath'), true);
      if (through(a)) return true;
      if (a.g.haz.some((h) => h.crash && !h.down && !h.met) || (e.tide && a.g.haz.some((h) => h.crash))) return true;
      if (send(a) || glance(a, n)) return true;
      if (n.d < 220) return (a.cut(e), true);
      return true;
    },
    // 蝉侍: the blade while the shell is on her, then through and home
    chan(a, e, n) {
      const { p } = a;
      if (glance(a, n)) return true;
      if (e.shell && !(e.st === 'hurt' && e.stun > 0)) a.cut(e);
      else if (p.seams.length) p.press('sheath');
      else if (p.canDash && n.d < 440) (a.set(a.face(e), 0), p.press('dash'));
      else a.cut(e);
      return true;
    },
    // 武生: through his charge, and at his back
    wu(a, e, n) {
      if (e.st === 'hurt' || e.past) return burst(a, n);
      if (glance(a, n)) return true;
      const free = e.st === 'rest' || e.st === 'fight';
      if (free && e.rack > 0) a.cut(e);
      else if (free) return false;
      return true;
    },
    // 玉骨剑侍: light cuts until it has cracked, then the heavy blow; after that he is anybody
    jian(a, e, n) {
      const { p } = a;
      if (glance(a, n)) return true;
      if (!e.shell) return burst(a, n);
      if (e.split >= 3) return heavy(a, e);
      if (e.st === 'hit') return true;
      a.cut(e);
      return true;
    },
    // 流金司炉: his own gold between him and her. While he stands fast, everything
    lu(a, e, n, T) {
      const { p, g } = a,
        L = g.haz.filter((h) => h.over && !h.cold),
        q = L.find((h) => h.hot && h.stay - (h.t - h.wait) > 0.9);
      if (e.agape) return burst(a, n);
      const under = L.find((h) => Math.abs(h.x - p.x) < h.w + 36);
      // out of the ring before it is poured, on the far side of it
      if (under) {
        const f = Math.sign(under.x - e.x) || -a.face(e);
        if (p.canDash && under.t > 0.25 && !under.hot && Math.abs(under.x - p.x) < 40) {
          a.set(f, 0);
          p.press('dash');
        } else a.set(f, 0);
        return true;
      }
      if (e.st === 'wind' && e.act.push > 1000) {
        if (q && (q.x - e.x) * (p.x - q.x) > 0) return true; // let him come
        return glance(a, n) || true;
      }
      if (glance(a, n)) return true;
      if (q) {
        const side = Math.sign(q.x - e.x) || 1,
          to = q.x + side * (q.w + 90);
        if ((p.x - q.x) * side < 0) {
          // over it to the other side
          a.set(side, 0);
          if (Math.abs(p.x - q.x) < q.w + 70 && p.ground) a.jump();
        } else a.set(Math.abs(to - p.x) > 30 ? Math.sign(to - p.x) : 0, 0);
        return true;
      }
      if (T.length > 1 && T.some((o) => o !== e && Math.abs(o.x - p.x) < 200)) return false;
      if (e.st === 'rest' && n.d < 300) return (a.cut(e), true);
      if (n.d < 230) a.set(-a.face(e), 0);
      return true;
    },
  },
  CROWD = { st: 'fight' }; // stands where the boss would, when there is none
