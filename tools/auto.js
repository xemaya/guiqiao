// A player made of rules. Plays silently, without drawing, much faster than real time.
// usage in the page: eval(bot.js); eval(auto.js); auto('four', { skill: 0.7, max: 400 })
// legacy: keep the old general-purpose combat routine for comparison.
const B0 = (g) => {
  const x = g.bossFoe.x;
  return { mouth: x - 150, tear: x + 318 };
}; // where the two things can be done
const stones = () => (__g.rules.find((r) => r.list) || { list: [] }).list;
window.auto = (
  id,
  {
    skill = 0.75,
    max = 400,
    at = null,
    wings = 0,
    dash = 0.16,
    ring = 2,
    atk = 0.75,
    sip = true,
    fromHere = false,
    legacy = false,
  } = {},
) => {
  const { g, set } = bot,
    p = g.player;
  // A continuous run must inherit the actual checkpoint and combat progress.
  if (!fromHere) bot.play(null, id);
  else if (g.mode !== 'play' || g.level.id !== id) throw new Error(`Expected ${id}, got ${g.mode}/${g.level.id}`);
  if (wings) {
    p.maxWings = wings;
    p.wings = wings;
  }
  if (at) {
    p.reset(at, 0);
    g.check = { x: at, y: 0 };
    for (const q of g.groups) if (q.at < at - 100) q.st = 'done';
  }
  g.god = false;
  const log = [],
    t0 = performance.now();
  let s = 0x1234567,
    R = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff,
    next = 0,
    jumpT = 0,
    hp0 = p.hp,
    lost = 0,
    hits = 0,
    keep = {},
    lastK = 0,
    kx = 0,
    dead = 0,
    last = p.x,
    lastT = 0,
    hurt0 = 0,
    bossT = null,
    hpAt = [];
  let ax = 0,
    ay = 0,
    seen = 0,
    sips = 0,
    lastSip = -9;
  const eye = [],
    G0 = Object.getPrototypeOf(g.fx).glint,
    H0 = Object.getPrototypeOf(p).parried;
  let currentBoss = null,
    reader = null,
    now = 0,
    foils = 0,
    fines = 0;
  g.fx.glint = function (x, y, c, r) {
    if (!this.mute && reader) reader.flash(x, y, c);
    if (!this.mute) eye.unshift({ t: now, red: c[1] < 0.5 });
    if (eye.length > 6) eye.pop();
    return G0.apply(this, arguments);
  };
  p.parried = function (d, q, fine) {
    foils++;
    if (fine) fines++;
    g.fx.mute = 1;
    H0.call(this, d, q, fine);
    g.fx.mute = 0;
  };
  const lv = g.level,
    fl = (x, y) => lv.floorAt(x, y);
  // stone: go in along the gold line, sheathe once nothing more stands in the way
  let gw = false,
    go = [0, 0],
    threads = 0,
    parted = 0;
  const gapWork = (t, n, T, R) => {
    const B = g.bossFoe,
      held = p.seams.filter((q) => q.gap && !q.gap.src.parting),
      W = stones().filter((q) => q.wall && q.x > p.x - 60 && q.x < p.x + 330 && !p.seams.some((k) => k.gap === q.q)),
      C = g.haz.find((h) => h.gap && (h.x - p.x) * h.dir < 0 && Math.abs(h.x - p.x) < 210),
      K = (q) => {
        go = [
          Math.abs(Math.cos(q.a)) > 0.4 ? Math.sign(q.x - p.x) || 1 : 0,
          Math.abs(Math.cos(q.a)) > 0.4 ? 0 : Math.sign(q.y - p.cy),
        ];
        p.press('dash');
        threads++;
        return true;
      };
    if (B && B.parting) {
      if (p.seams.some((q) => q.gap === B.road)) {
        go = [0, 0];
        p.press('sheath');
      } else {
        go = [Math.sign(B.road.x - p.x) || 1, 0];
        p.press('dash');
      }
      return true;
    }
    if (C && R() < skill) return K(C.gap);
    // 鲋鱼王: a dry vein, if there is one close by and he is not
    const V =
      B && B.veins && !B.over && B.phase === 1 && !B.open && !held.length && B.veins.list.filter((q) => q.st === 'dry');
    if (V && V.length && !(n && n.d < 260) && !B.veins.wet) {
      const v = V.sort((q, k) => Math.abs(q.x - p.x) - Math.abs(k.x - p.x))[0];
      if (Math.abs(v.x - p.x) < 200 && p.ground && p.canDash && R() < skill * 0.4) return K(v.gap);
      go = [Math.abs(v.x - p.x) < 130 ? 0 : Math.sign(v.x - p.x), 0];
      return true;
    }
    // 水闸: through the break in the chain, and then leave the seam alone until the gate is wedged
    const L = g.rules.find((r) => r.wedged === false && Math.abs(r.x - p.x) < 520);
    if (L && !(n && n.e.awake && n.d < 400)) {
      if (L.seam) go = [0, 0];
      else if (L.st === 'hang' && Math.abs(L.gap.x - p.x) < 190) return p.canDash && K(L.gap);
      else go = [Math.abs(L.gap.x - p.x) < 150 ? 0 : Math.sign(L.gap.x - p.x), 0];
      return true;
    }
    // 浮桥: the same with people on it
    const F = g.rules.find((r) => r.folk && !r.done && Math.abs(r.x - p.x) < 900);
    if (F) {
      if (F.seam) go = [0, 0];
      else if (F.st === 'hang' && Math.abs(F.gap.x - p.x) < 215 && p.ground) p.canDash && K(F.gap);
      else {
        // come down on the near bank first, whatever she was doing up there
        const to = F.gap.x - 160 - p.x;
        go = [Math.abs(to) < 40 ? 0 : Math.sign(to), 0];
      }
      return 'stay';
    }
    // 金笼: along the line in the nearer bars
    const H = B && B.cage && !B.over && !B.open && B.cage.w && !B.cage.from && !held.length && B.cage;
    if (H && R() < skill * 0.7) {
      const q = H.sides.map((k) => k.gap).sort((c, d) => Math.abs(c.x - p.x) - Math.abs(d.x - p.x))[0];
      if (Math.abs(q.x - p.x) < 200 && p.canDash) return K(q);
      go = [Math.sign(q.x - p.x), 0];
      return true;
    }
    // 满天的线: up and across
    if (B && B.harp && B.phase > 2 && B.challengeWindow) {
      if (p.seams.some((k) => B.ownsEnd(k) && (k.harp || []).some((q) => !q.cut))) {
        go = [0, 0];
        p.press('sheath');
        return true;
      }
      if (p.ground && p.canDash && R() < skill * 0.35) {
        go = [p.x < B.mid ? 1 : -1, 1];
        p.press('dash');
        return true;
      }
    }
    // 惠施: hand against hand, and the silver strings
    if (B && B.bind) {
      go = [0, 0];
      g.key('atk');
      return 'stay';
    }
    if (B && B.strings && !B.over && !B.open) {
      if (held.some((k) => k.str)) {
        go = [0, 0];
        p.press('sheath');
        return 'stay';
      }
      const q = B.strings.L.filter((k) => !k.cut).sort((c, d) => Math.abs(c.b[0] - p.x) - Math.abs(d.b[0] - p.x))[0];
      if (q && R() < skill) {
        go = [Math.sign(q.b[0] - p.x) || p.f, 0];
        if (p.canDash && Math.abs(q.b[0] - p.x) < 230) p.press('dash');
        return 'stay';
      }
    }
    // 七窍魔: the nail that shines
    if (B && B.nails && B.lit && !B.over) {
      const q = B.lit.gap,
        d = q.x - p.x,
        s = Math.sign(d) || p.f,
        w = p.canDash && p.thread(s, 0);
      go = [Math.abs(d) < 60 ? (q.y - p.cy > 140 ? 0 : -s) : s, 0];
      if (w && w.q === q) {
        go = [s, 0];
        p.press('dash');
        threads++;
      } else if (q.y - p.cy > 140 && p.ground) return 'up';
      return true;
    }
    // 提线飞仙: over her head
    if (n && n.e.kind === 'xian' && n.e.awake) {
      const d = Math.abs(n.e.x - p.x),
        s = Math.sign(n.e.x - p.x) || p.f;
      if (p.seams.some((k) => n.e.nicked.has(k))) {
        go = [0, 0];
        p.press('sheath');
        return true;
      }
      if (p.canDash && d > 60 && d < 300 && R() < skill * 0.5) {
        go = [s, n.e.low ? 0 : 1];
        p.press('dash');
        return true;
      }
    }
    // 玉骸: one of its three lines shows. Along it, the way each of them lies
    if (B && B.lit_ && !held.length) {
      const q = B.gap,
        d = q.x - p.x,
        s = Math.sign(d) || p.f,
        w = p.thread(q.part === 'neck' ? 0 : s, q.part === 'neck' ? 1 : 0);
      go = [q.part === 'neck' ? Math.sign(q.x + (Math.cos(q.a) > 0 ? -30 : 30) - p.x) : s, 0];
      if (w && w.q === q) {
        go = q.part === 'neck' ? [0, 1] : [s, 0];
        p.press('dash');
        threads++;
      } else if (q.part === 'spine' && p.ground && Math.abs(d) < 330) return 'up';
      return true;
    }
    // 玉骨剑侍: light ones until the cracks run together, then the heavy one, held to the full
    if (n && n.e.kind === 'jian' && n.e.shell && n.e.awake) {
      const d = n.e.x - p.x;
      go = [Math.abs(d) > 90 ? Math.sign(d) : 0, 0];
      p.f = Math.sign(d) || p.f;
      if (n.e.split < 3) {
        if (Math.abs(d) < 170 && R() < 0.5) p.press('atk');
      } else if (p.ground && Math.abs(d) < 140) {
        go = [0, -1];
        g.input.atk = true;
        p.press('atk');
      }
      return true;
    }
    if (n && n.e.kind === 'ward' && n.e.awake) {
      const q = held.some((k) => k.gap.src === n.e);
      if (q && R() < 0.5) {
        go = [0, 0];
        p.press('sheath');
        return true;
      }
      if (n.d < 300 && R() < 0.4) return K(n.e.gap);
      go = [Math.abs(n.e.x - p.x) > 200 ? Math.sign(n.e.x - p.x) : 0, 0];
      return true;
    }
    const w = W.sort((a, b) => a.x - b.x)[0];
    if (w && !w.temp && !(n && n.e.awake && n.d < 260 && p.ground && !w.rib)) {
      if (Math.abs(w.x - p.x) < 300) return K(w.q);
      go = [1, 0];
      return true;
    }
    if (held.length && !W.length && !(p.vy > 0 && !p.ground && held.some((q) => q.gap.src.rib) && p.x < 11860)) {
      go = [0, 0];
      p.press('sheath');
      return true;
    }
    const up = stones().find(
      (q) => !q.open && q.k !== 'wall' && Math.abs(q.x - p.x) < 130 && T.some((e) => Math.abs(e.x - q.x) < q.w / 2),
    );
    if (up && R() < 0.12) return K(up.q);
    return false;
  };
  for (let f = 0; f < max * 60; f++) {
    const t = (now = f / 60);
    // With story beats active, turn the pages and use the newly learnt
    // ultimate in a fight. Leave the silent, per-chapter trials unchanged.
    if (!g.fast && g.mode === 'play' && g.level.id === id) {
      if (g.talk.on || g.talk.reading) {
        if (f % 20 === 0) g.key('atk');
      } else if (g.arena && f % 9 === 0 && g.combat.canPrepare()) {
        g.key('ult');
      }
    }
    if (g.level.id === id) {
      if (p.hp < hp0 - 0.5) {
        lost += hp0 - p.hp;
        hits++;
      }
      hp0 = p.hp;
      if (g.stat.kills !== keep.kills || g.bossFoe) lastK = t;
      else if (t - lastK > 14 && Math.abs(p.x - kx) < 700) {
        log.push(
          `${t.toFixed(0)}s 磨蹭 x${Math.round(p.x)},${Math.round(p.y)} 敌${g
            .targets()
            .filter((e) => !e.lamp)
            .map((e) => e.kind + (e.awake ? '!' : '') + '@' + Math.round(e.x) + ',' + Math.round(e.y) + e.st)
            .join(' ')}`,
        );
        lastK = t;
      }
      if (lastK === t) kx = p.x;
      keep = { ...g.stat };
    }
    if (g.level.id !== id || g.mode === 'end') {
      log.push(`通关 ${t.toFixed(0)}s`);
      break;
    }
    if (p.dead) {
      if (!dead) {
        dead = 1;
        log.push(`${t.toFixed(0)}s 死 x${Math.round(p.x)} ${g.bossFoe ? '首领' + Math.round(g.bossFoe.hp) : ''}`);
        g.advance(0.5);
        g.flow.wake();
        hurt0 = g.stat.hurt;
      }
      dead = 0;
    }
    if (currentBoss !== g.bossFoe) {
      currentBoss = g.bossFoe;
      if (reader) g.input.atk = false;
      reader = null;
      bossT = null;
    }
    if (g.bossFoe && bossT === null) {
      bossT = t;
      log.push(`${t.toFixed(0)}s 首领开始 血${Math.round(p.hp)} 断${g.stat.kills}`);
    }
    if (g.bossFoe && g.bossFoe.over && bossT !== -1) {
      log.push(`首领战 ${(t - bossT).toFixed(0)}s 剩血${Math.round(p.hp)}`);
      bossT = -1;
    }
    if (sip && p.hp < 45 && p.flask > 0 && p.ctl && !g.seq && p.heal <= 0 && p.st !== 'drink' && t > lastSip + 1.2) {
      p.press('drink');
      lastSip = t;
      sips++;
    }
    // 最后的半寸: the careful one gives him the sword back, the others go through the break
    const H = g.rules.find((r) => r.halfway);
    if (H && H.on) {
      const [to, k] = skill > 0.7 ? [B0(g).mouth, 'sheath'] : [B0(g).tear, 'dash'],
        d = to - p.x;
      set(p.ctl && Math.abs(d) > 20 ? Math.sign(d) : 0, 0, false);
      if (p.ctl && Math.abs(d) <= 20 && p.ground && f % 12 === 0) {
        p.f = 1;
        g.key(k);
      }
      g.update(1 / 60);
      lastT = lastK = t;
      continue;
    }
    // Keep old hands for comparison. The pace of reading a fight varies with skill.
    // The chapter's own controls handle the pillar and the last half inch.
    if (!legacy && currentBoss && !currentBoss.over && !currentBoss.parting && currentBoss.st !== 'intro') {
      // 关中首领以字符串命名。章主也可能用数值 k 记录招式速度（如七窍魔）。
      const key = typeof currentBoss.k === 'string' ? currentBoss.k : id;
      reader ??= bot.tactics.hand({ key, every: Math.max(1, Math.round(10 - skill * 5)) });
      reader.step(f);
    } else if (reader) {
      reader = null;
      g.input.atk = false;
      ax = ay = jumpT = 0;
    } else if (t >= next && !g.seq && p.ctl) {
      next = t + 0.05 + (1 - skill) * 0.16 * R();
      const T0 = g.targets().filter((e) => !e.lamp && !e.husk),
        // nobody within sight of targets(): in a shut arena the last of them may stand at its far end
        T = T0.length
          ? T0
          : g.foes.filter((e) => !e.gone && (e.below || (g.arena && !g.bossFoe && e.awake && !e.lamp))),
        near = T.map((e) => ({ e, d: Math.hypot(e.x - p.x, e.cy - p.cy) })).sort((a, b) => a.d - b.d),
        n = near[0];
      ax = 1;
      ay = 0;
      jumpT = 0;
      // what a person has to go by: the glint. White means cut now, red means go through now
      const sig = eye.find((q) => t - q.t > 0.1 + (1 - skill) * 0.12 && t - q.t < 0.42),
        fast = g.shots.some((q) => !q.back && Math.hypot(q.x - p.x, q.y - p.cy) < 190),
        low =
          g.waves.some((w) => Math.abs(w.x - p.x) < 100 && (p.x - w.x) * w.dir > 0) ||
          g.haz.some((h) => Math.abs(h.x - p.x) < 60 && h.t > (h.wait || h.T || 9) - 0.12) ||
          (g.bossFoe &&
            ['aimAt', 'floor', 'line', 'drop', 'aim', 'mark'].some((k) => {
              const q = g.bossFoe[k];
              return q && q.T && q.t > q.T - 0.1;
            }));
      if (sig && !sig.used && R() < skill && n) {
        sig.used = 1;
        seen++;
        const d = n.e.x - p.x;
        if (sig.red) {
          if (p.canDash && n.d < 420) {
            ax = Math.sign(d) || 1;
            ay = n.e.below ? -1 : 0; // 影刺: down and across
            p.press('dash');
          } else {
            p.press('jump');
            jumpT = 1;
          }
        } else if (n.d < 420) {
          p.f = Math.sign(d) || p.f;
          ax = 0;
          p.press('atk');
          next = t + 0.12;
        }
      } else if ((gw = gapWork(t, n, T, R))) {
        ax = go[0];
        ay = go[1];
        if (gw === 'up') {
          p.press('jump');
          jumpT = 1;
        }
      } else if (fast && R() < skill) {
        p.press('atk');
      } else if (low && R() < skill) {
        if (p.canDash && n) {
          ax = Math.sign(n.e.x - p.x) || 1;
          p.press('dash');
        } else {
          p.press('jump');
          jumpT = 1;
        }
      } else if (
        p.seams.length &&
        (p.seams.length >= ring || !p.canDash || (n && !n.e.awake && n.d > 300)) &&
        T.some((e) => p.seams.some((q) => q.hits.has(e)))
      )
        p.press('sheath');
      // At the right-hand barrier a retreating enemy can be just outside
      // normal pursuit range. Turn back into the arena instead of walking
      // into the wall until timeout.
      else if (g.arena && !g.bossFoe && n && n.e.awake && n.d >= 620 && p.x >= g.arena.lock[1] - 40) {
        ax = Math.sign(n.e.x - p.x);
      } else if (n && n.d < 620 && Math.abs(n.e.x - p.x) < 620) {
        const dx = n.e.x - p.x,
          dy = n.e.cy - p.cy;
        ax = Math.abs(dx) > 90 ? Math.sign(dx) : 0;
        if (Math.abs(dx) < 175 && Math.abs(dy) < 110 && n.e.awake && R() < atk) {
          p.press('atk');
          if (R() < 0.2) ay = 1;
          p.f = Math.sign(dx) || p.f;
        }
        if (p.canDash && n.d < 440 && R() < (n.e.awake ? dash : 0.75)) {
          ax = Math.abs(dx) > Math.abs(dy) * 0.5 ? Math.sign(dx) : 0;
          ay = Math.abs(dy) > 80 ? Math.sign(dy) : 0;
          p.press('dash');
        } else if (dy > 130 && p.ground && R() < 0.4) {
          p.press('jump');
          jumpT = 1;
        }
      }
      // the road: jump at edges, go up to lamps when the next ground is far
      // The old slip across this cliff is beyond a closed wind wall until the crowd is gone.
      const y = p.y + 12,
        cliff = id === 'kun' && g.arena && g.groups.some((q) => q.cliff && q.st === 'on');
      if (!cliff && gw !== 'stay' && !(n && n.d < 500 && fl(p.x, y) !== null && n.e.awake)) {
        if (p.ground && fl(p.x + 70, y) === null) {
          ax = 1;
          p.press('jump');
          jumpT = 1;
        }
        if (!p.ground && fl(p.x + 40, y + 400) === null && p.vy < 100) {
          ax = 1;
          const L = g.foes.filter(
            (e) => e.lamp && e.aim && e.x > p.x + 20 && Math.hypot(e.x - p.x, e.cy - p.cy) < 460,
          )[0];
          if (L && p.canDash) {
            ay = L.cy - p.cy > 60 ? 1 : 0;
            p.press('dash');
          } else if (p.jumps > 0) p.press('jump');
          else if (p.canDash) {
            ay = 1;
            p.press('dash');
          }
        }
        jumpT = 1;
      }
    }
    if (!reader) {
      if (!p.atk || !p.atk.charging) g.input.atk = g.input.atk && p.freshAttack > 0;
      else (ax = 0), (ay = -1);
      set(ax, ay, !p.ground && p.vy > 0 ? true : !!jumpT);
    }
    try {
      g.update(1 / 60);
    } catch (e) {
      log.push('崩溃 ' + e.message + ' ' + (e.stack || '').split('\n')[1]);
      break;
    }
    const lostActor = g.foes.find((e) => !e.gone && !Number.isFinite(e.x + e.cy));
    if (lostActor && lostActor !== g.bossFoe) {
      log.push('敌人坐标坏了 ' + (lostActor.kind || lostActor.name) + ' ' + lostActor.st + ' ' + t.toFixed(1) + 's');
      break;
    }
    if (g.bossFoe && !isFinite(g.bossFoe.x + g.bossFoe.cy)) {
      log.push(
        `首领坐标坏了 ${t.toFixed(1)}s 招 ${g.bossFoe.last} ${g.bossFoe.st} ang${g.bossFoe.ang} spd${g.bossFoe.spd} py${g.bossFoe.py}`,
      );
      break;
    }
    if (Math.abs(p.x - last) > 260 || g.bossFoe || g.arena) {
      last = p.x;
      lastT = t;
    }
    if (t - lastT > 45 && !g.bossFoe && !g.arena) {
      log.push(`卡住 x${Math.round(p.x)} y${Math.round(p.y)} foes${g.targets().length}`);
      break;
    }
    if (!isFinite(p.x + p.y + g.cam.x)) {
      log.push('NaN');
      break;
    }
    if (f === max * 60 - 1)
      log.push(
        `超时 x${Math.round(p.x)} 首领${g.bossFoe ? Math.round(g.bossFoe.hp) : '-'} 剩敌${g
          .targets()
          .map((e) => (e.kind || e.name) + '@' + Math.round(e.x) + ',' + Math.round(e.y))
          .join(' ')}`,
      );
  }
  delete g.fx.glint;
  delete p.parried;
  const S = keep;
  return {
    id,
    threads,
    parted: S.parted,
    sips,
    foils,
    fines,
    skill,
    log,
    hits,
    lost: Math.round(lost),
    kills: S.kills,
    best: S.best,
    silent: S.silent,
    hulls: S.hulls,
    hurt: S.hurt,
    ms: Math.round(performance.now() - t0),
  };
};
