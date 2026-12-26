// One fight with a boss, from the line where he wakes to the moment his life is gone, by a hand that keeps to one way of fighting.
// It is here to answer one question: does a hand that reads him do better than a hand that repeats itself?
// usage in the page /try: eval(bot.js); eval(duel.js); duel('four', { who: 'two', every: 6, seed: 1 })
//   who    one two three   dash so many times, then sheathe
//          chop            cuts and nothing else
//          chopL           cuts, and sheathes as soon as there is any seam
//          mix             cuts near, dashes far, sheathes over two seams or a free one
//          light           mix, and answers the flash: white with J, red with K
//          read            light, and knows what this boss is afraid of (KNOW below)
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
  const know = foes ? (a, b, n, T) => !!n && !!FOE[n.e.kind] && FOE[n.e.kind](a, n.e, n, T) : KNOW[mid || id];
  window.__seed && window.__seed(seed);
  ring.enter(g, {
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
  const eye = [],
    G0 = Object.getPrototypeOf(g.fx).glint,
    H0 = Object.getPrototypeOf(p).parried,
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
    f0 = 0,
    perfect = 0,
    next = 0,
    ax = 0,
    ay = 0,
    hold = 0,
    lastSip = -9,
    broke = 0;
  g.fx.glint = function (x, y, c, r) {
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
  for (let f = 0; f < max * 60; f++) {
    now = f / 60;
    const b = foes ? CROWD : g.bossFoe;
    if (b && b.st !== 'intro' && !f0) f0 = f;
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
    const bare = b && (b.st === 'stun' || !!b.lit);
    if (bare && !broke) out.opens++;
    broke = bare;
    out.safe += p.safe || p.outT > 0 || p.perfectT > 0 ? 1 : 0;
    out.seq += g.seq ? 1 : 0;
    if (p.hp < 45 && p.flask > 0 && p.ctl && !g.seq && p.heal <= 0 && p.st !== 'drink' && now > lastSip + 1.2) {
      p.press('drink');
      lastSip = now;
      out.sips++;
    }
    if (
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
    if (!p.atk || !p.atk.charging) g.input.atk = g.input.atk && p.freshAttack > 0;
    else ((ax = 0), (ay = -1));
    set(ax, ay, !p.ground && p.vy > 0 ? true : !!hold);
    if (watch) watch(f, g, act);
    g.update(1 / 60);
    if (!isFinite(p.x + p.y) || g.foes.some((e) => !isFinite(e.x + e.cy))) {
      out.nan = 1;
      break;
    }
  }
  delete g.fx.glint;
  delete p.parried;
  set(0, 0);
  const n = Math.max(1, now * 60 - f0);
  return {
    ...out,
    t: +(now - f0 / 60).toFixed(1),
    lost: Math.round(out.lost),
    left: g.bossFoe ? Math.round(g.bossFoe.hp) : -1,
    safe: +(out.safe / n).toFixed(2),
    seq: +(out.seq / n).toFixed(2),
    hp: Math.round(p.hp),
    dead: p.dead,
  };
};
// the flash, as an eye sees it: nothing before a fifth of a second has gone by, too late after the blow
function glance(a, n) {
  const { p, eye } = a,
    q = eye.find((v) => a.now() - v.t > 0.2 && a.now() - v.t < 0.4 && !v.used);
  if (!q || !n) return false;
  q.used = 1;
  if (q.red) {
    if (!p.canDash || n.d > 520) return false;
    a.set(a.face(n.e), 0);
    p.press('dash');
    return true;
  }
  if (n.d > 460) return false;
  p.f = a.face(n.e);
  a.set(0, 0);
  p.press('atk');
  return true;
}
// what an open boss gets: everything
function burst(a, n) {
  const { p } = a,
    S = p.seams.length;
  if (S >= 2 || (S && p.seams.some((s) => s.free || s.gold)) || (S && !p.canDash)) p.press('sheath');
  else a.cut(n.e);
  return true;
}
// the heavy blow, held to the full: S and J, close to him
function heavy(a, e) {
  const { p, g } = a,
    d = Math.abs(e.x - p.x);
  if (d > 110 + e.w || !p.ground) a.set(d > 60 ? a.face(e) : 0, 0);
  else {
    p.f = a.face(e);
    a.set(0, -1);
    g.input.atk = true;
    p.press('atk');
  }
  return true;
}
// the line in him: along it, and home
function along(a, b, n) {
  const { p } = a;
  if (p.seams.some((s) => s.gap && s.gap.src === b)) p.press('sheath');
  else {
    const f = a.face(b),
      w = p.canDash && p.thread(f, 0);
    if (w && w.q === b.gap) (a.set(f, 0), p.press('dash'));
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
  p.f = Math.sign(q.h.x - p.x) || p.f;
  p.press('atk');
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
  p.press('dash');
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
      if (p.x + s * d > l + 30 && p.x + s * d < r - 30 && ok(p.x + s * d)) return (a.soon(), a.set(s, 0), true);
  return false;
}
// what each boss is afraid of
const KNOW = {
    // 监河侯: do not run after him. His edicts back to him, one of every volley sticks; three, and all of it comes down on his own head
    hou(a, b, n) {
      const { p } = a;
      if (b.open) return n ? burst(a, n) : false;
      if (send(a) || clear(a)) return true;
      if (b.mark && Math.abs(p.x - b.mark.x) < b.mark.r + 50) {
        if (b.mark.t > b.mark.T - 0.4) a.set(Math.sign(p.x - b.mark.x) || -b.f, 0);
        a.soon();
        return true;
      }
      if (!n || b.move === 'yin' || b.move === 'yu') return true;
      if (glance(a, n)) return true;
      if (b.stuck > 0) return burst(a, n);
      return true;
    },
    // 弄影: wait for the light, and turn it, whoever it is; in between go for the man himself, the one the water shows
    nong(a, b, n) {
      if (!n) return false;
      if (b.open || b.st === 'stun') return burst(a, n);
      if (glance(a, n)) return true;
      if (b.move === 'lun' || b.line) return (a.set(0, 0), a.soon(), true);
      return false;
    },
    // 鲁侯: along the gold line in the nearer bars, and home; three cages, and the roof comes down on him
    niao(a, b, n) {
      const { p } = a,
        c = b.cage;
      if (b.open || b.st === 'stun') return n ? burst(a, n) : false;
      if (p.seams.some((s) => s.gap && s.gap.src === c)) return (p.press('sheath'), true);
      const m = c.next && c.sides.map((q) => c.next.x + q.s * c.next.w).find((x) => Math.abs(x - p.x) < 80);
      if (m !== undefined && c.next && c.next.t > c.next.T - 0.6)
        return (a.set(Math.sign(c.next.x - p.x) || 1, 0), true);
      if (send(a) || (n && glance(a, n))) return true;
      if (c.w && !c.from) {
        const q = c.sides.map((k) => k.gap).sort((u, v) => Math.abs(u.x - p.x) - Math.abs(v.x - p.x))[0],
          s = Math.sign(q.x - p.x) || 1,
          w = p.canDash && p.thread(s, 0);
        if (w && w.q === q) (a.set(s, 0), p.press('dash'));
        else a.set(Math.abs(q.x - p.x) < 60 ? -s : s, 0);
        return true;
      }
      return b.move === 'long' || false;
    },
    // 守阙双剑: whatever the light says; and when both of them stand on one side, one road through both, and home
    shuang(a, b, n) {
      const { p } = a,
        B = b.big,
        both = p.seams.some((s) => s.hits.has(b) && s.hits.has(B));
      if (b.open) return n ? burst(a, n) : false;
      if (both) return (p.press('sheath'), true);
      if (n && glance(a, n)) return true;
      if (b.st === 'stun') return n ? burst(a, n) : false;
      const u = b.x - p.x,
        v = B.x - p.x;
      if (p.canDash && u * v > 0 && Math.max(Math.abs(u), Math.abs(v)) < 330) return (a.set(Math.sign(u), 0), p.press('dash'), true);
      if (b.move) return true;
      return false;
    },
    // 七窍魔: answer what comes out of the hole, and then along the gold in its nail
    qiao(a, b, n) {
      const { p } = a,
        into = (q) => {
          const f = Math.sign(q.x - p.x) || p.f,
            w = p.canDash && p.thread(f, 0);
          if (w && w.q === q) (a.set(f, 0), p.press('dash'));
          else {
            a.set(Math.abs(q.x - p.x) < 50 ? -f : f, 0);
            if (q.y - p.cy > 140 && p.ground) a.jump();
          }
          a.soon();
          return true;
        };
      if (b.parting) return p.seams.some((s) => s.gap && s.gap.src === b) ? (p.press('sheath'), true) : into(b.road);
      if (b.lit) return into(b.lit.gap);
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
        if (b.look_.t > 0.62 && p.canDash) (a.set(a.face(b), 1), p.press('dash'));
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
                if (off(p.x + s * d) && Math.abs(p.x + s * d - b.mid) < 700) return (a.set(s, 0), a.soon(), true);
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
      if (w && p.ground) return (a.jump(), true);
      if (!n) return true;
      if (b.shape === 'pao' && (b.gap || p.seams.some((s) => s.gap && s.gap.src === b))) return along(a, b, n);
      if (b.shape === 'fu') {
        if (b.hook > 0 && p.seams.length) return (p.press('sheath'), true);
        if (b.charge) {
          if (Math.abs(b.x - p.x) < 420 && (p.x - b.x) * b.f > 0 && p.canDash) (a.set(a.face(b), 0), p.press('dash'));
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
      if (w && p.ground) return (a.jump(), true);
      if (b.phase === 1) {
        if (p.seams.some((s) => s.gap && s.gap.src.R)) return (p.press('sheath'), true);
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
        if (t && t.q === v.gap) p.press('dash');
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
      return n ? glance(a, n) : false;
    },
    // 断戈卫: whatever his light says. Then the line in his chest
    ge(a, b, n) {
      if (!n) return false;
      if (b.gap) return along(a, b, n);
      if (b.st === 'stun') return burst(a, n);
      return glance(a, n) || !!b.move;
    },
    // 玉骸: whatever its light says; then the line that shows, which lies differently in each of the three joints
    hai(a, b, n) {
      const { p } = a,
        q = b.gap,
        held = p.seams.some((s) => s.gap && s.gap.src === b);
      if (held) return (p.press('sheath'), true);
      if (q) {
        a.soon();
        if (q.part === 'leg') {
          const f = Math.sign(q.x - p.x) || 1,
            w = p.thread(f, 0);
          if (w && w.q === q) (a.set(f, 0), p.press('dash'));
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
            if (w && w.q === q) (a.set(f, 0), p.press('dash'));
            else a.set(f, 0);
          } else a.set(Math.sign(q.x - p.x), 0);
          return true;
        }
        const w = p.thread(0, 1);
        if (w && w.q === q) (a.set(0, 1), p.press('dash'));
        else if (!p.ground && (() => ((v) => v && v.q === q)(p.thread(0, -1)))()) (a.set(0, -1), p.press('dash'));
        else a.set(Math.sign(q.x + (Math.cos(q.a) > 0 ? -1 : 1) * 30 - p.x), 0);
        return true;
      }
      // over what runs along the floor
      const v = a.g.waves.find((u) => Math.sign(p.x - u.x) === u.dir && Math.abs(p.x - u.x) < 190);
      if (v && p.ground) return (a.jump(), true);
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
          p.f = Math.sign(q.x - p.x) || p.f;
          p.press('atk');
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
      if (!n) return false;
      const { p } = a,
        S = p.seams.length;
      if (b.open || b.st === 'stun') return burst(a, n);
      if (glance(a, n)) return true;
      if (b.last === 'bind' && b.lash.length) {
        const y = b.y + 104;
        if (S && p.seams.some((s) => (s.a[1] - y) * (s.b[1] - y) < 0)) return (p.press('sheath'), true);
        if (p.canDash) {
          a.set(a.face(b), p.cy > y ? -1 : 1);
          if (p.ground || p.cy > y) p.press('dash');
          return true;
        }
      }
      if (b.faced) {
        if (S && p.seams.some((s) => s.hits.has(b))) p.press('sheath');
        else if (p.canDash && Math.abs(b.x - p.x) < 440 && b.fan && b.fan.t > 0.5)
          (a.set(a.face(b), 0), p.press('dash'));
        else a.set(Math.abs(b.x - p.x) > 260 ? a.face(b) : 0, 0);
        return true;
      }
      if ((b.aimAt || (b.last === 'spear' && b.co && b.rig.fr === 'draw')) && n.d < 440) {
        a.set(0, 0);
        a.p.f = a.face(n.e);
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
      if (held) return (p.press('sheath'), true);
      if (q && b.vis > 0.15) {
        for (const e of [1, -1]) {
          const c = Math.cos(q.a) * e,
            v = Math.sin(q.a) * e,
            x = Math.abs(c) > 0.38 ? Math.sign(c) : 0,
            y = Math.abs(v) > 0.38 ? Math.sign(v) : 0,
            l = Math.hypot(x, y),
            w = p.thread(x / l, y / l);
          if (w && w.q === q) return (a.set(x, y), p.press('dash'), true);
        }
        if (!b.open && b.st !== 'stun') {
          if (n.d > 300) a.set(a.face(b), 0);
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
      if (b.phase > 2 && !b.open && b.st !== 'stun') {
        // nine strings: from the ground, up and across, as many as lie that way
        const L = b.harp.L.filter((q) => !q.cut && q.k > 0.6),
          mine = p.seams.flatMap((s) => s.harp || []).filter((q) => !q.cut).length;
        if (mine && (mine >= 2 || !p.canDash || b.left <= mine)) return (p.press('sheath'), true);
        const red = L.find((q) => q.hum > 0.55 && Math.abs(q.x - p.x) < 60);
        if (red) return (a.soon(), a.set(Math.sign(p.x - red.x) || 1, 0), true);
        if (n && glance(a, n)) return true;
        if (!p.canDash) return mine ? (p.press('sheath'), true) : false;
        const on = (s) => L.filter((q) => (q.x - p.x) * s > q.y - p.cy + 14 && (q.x - p.x) * s < 285).length,
          s = on(1) >= on(-1) ? 1 : -1;
        if (on(s) && p.cy > 60) return (a.set(s, 1), p.press('dash'), true);
        a.set(Math.sign(b.mid - p.x) || 1, 0);
        return true;
      }
      if (b.open) {
        if (b.segs.length < 4) return n ? burst(a, n) : false;
        if (S >= 2 || (S && !p.canDash)) p.press('sheath');
        else if (n && p.canDash) {
          const L = b.segs.length ? b.segs : [b],
            m = L.reduce((q, e) => q + e.x, 0) / L.length;
          a.set(Math.sign(m - p.x) || 1, 0);
          p.press('dash');
        } else if (n) a.cut(n.e);
        return true;
      }
      if (k.aim && p.seams.some((s) => s.hits.has(k))) return (p.press('sheath'), true);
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
          if (q === k) return (a.set(x, y), p.press('dash'), true);
        }
      }
      if (Math.abs(dx) > 200) a.set(Math.sign(dx), 0);
      if (p.ground && dy > 60 && Math.abs(dx) < 380) a.jump();
      return true;
    },
    // 惠施: turn his sword once and his name is gone. Then every picture the way it once was undone: J for the sleeves, across the red roads, through the strings and home
    paper(a, b, n) {
      const { p, g } = a;
      if (b.bind) return (g.key('atk'), true);
      if (b.open || b.st === 'stun') return n ? burst(a, n) : false;
      if (through(a)) return true;
      const law = g.haz.filter((h) => h.ch && !h.down).sort((u, v) => Math.abs(u.x - p.x) - Math.abs(v.x - p.x))[0];
      if (law) {
        const d = p.x - law.x;
        a.set(Math.abs(d) < 82 ? Math.sign(d) || 1 : 0, 0);
        a.soon();
        return true;
      }
      if (b.strings) {
        if (p.seams.some((s) => s.str)) return (p.press('sheath'), true);
        const q = b.strings.L.filter((s) => !s.cut).sort((u, v) => Math.abs(u.b[0] - p.x) - Math.abs(v.b[0] - p.x))[0];
        if (q && p.canDash && Math.abs(q.b[0] - p.x) < 260) (a.set(Math.sign(q.b[0] - p.x) || 1, 0), p.press('dash'));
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
        if (q) return (a.set(...q), p.press('dash'), true);
        const r = b.roads[0];
        a.set(Math.sign((r.a[0] + r.b[0]) / 2 - p.x) || 1, 0);
        return true;
      }
      if (n && glance(a, n)) return true;
      if (b.aim) return true;
      return false;
    },
  },
  // and what some of the others are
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
