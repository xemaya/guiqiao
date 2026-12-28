// Who is on, and when: groups wake as she comes near, an arena shuts until everyone in it is gone, and at the end somebody is waiting.
import { clamp, damp, rnd } from './util.js';
import { FOES } from './foes/index.js';
import { MIDS } from './bosses/mids.js';
import { Bottle } from './yao.js';
import { Fall } from './hazards.js';
import { EASE, bossLife, flasks } from './ease.js';

const DRINK = { k: [['H'], '喝药'] };

export class Stage {
  constructor(g) {
    this.g = g;
  }

  // ---- coming on. o: { k, x, y, ... } as written in level.js
  make(o) {
    const g = this.g;
    return new ((g.dream.foes || {})[o.k] || FOES[o.k])(g, { ...o, kind: o.k, y: o.y || 0 });
  }

  spawn(o, awake) {
    const g = this.g,
      e = this.make(o);
    g.foes.push(e);
    if (awake) {
      e.wake(0.1);
      g.fx.ink(e.x, e.y + 70, 9, 260);
      g.fx.petals(e.x, e.y + 80, 8, [1, 0.4, 0.1, 1], 300, 0.6);
    }
    return e;
  }

  // something is still on her side: every time a boss changes, a bottle comes down
  brew() {
    if (!EASE.brew) return;
    const g = this.g,
      p = g.player,
      [a, b] = g.bounds(),
      B = g.bossFoe,
      s = B && B.x > p.x ? -1 : 1,
      x = clamp(p.x + s * 190, a + 140, b - 140);
    g.foes.push(new Bottle(g, x, g.level.floorAt(x, 60) || 0, 800));
  }

  // ---- how a crowd behaves
  targets() {
    const g = this.g;
    return g.foes.filter((e) => !e.gone && !e.over && (e.lamp ? e.aim : !e.hidden) && Math.abs(e.x - g.player.x) < 900);
  }

  // Give the next attacker room to step up before the last one recovers.
  // Only a fighter who can actually begin here gets a turn.
  token(e) {
    if (e.st === 'wind' || e.st === 'hit') return true;
    const g = this.g;
    if (g.lesson) return this.lessonTurn(e);
    const px = g.player.x,
      dx = e.x - px,
      d = Math.abs(dx),
      ahead = e.drawAhead?.(d) || 0;
    let slot = 0,
      busy = 0,
      side = 0,
      wait = false,
      drawing = false;
    for (const f of g.foes) {
      if (f === e || !f.awake || f.gone || f.boss || f.lamp || !f.rig) continue;
      const x = f.x - px;
      if (x * dx > 0 && Math.abs(x) < d && Math.abs(e.y - f.y) < 135 && f.st !== 'rest') slot++;
      if (f.st !== 'wind' && f.st !== 'hit') continue;
      if (Math.abs(x) >= 1700) continue; // outside the simulation
      busy++;
      side = Math.sign(x);
      // Keep the spear's landing, Wei's follow-up and Ci's short
      // consecutive stabs together. Only a drawn bow can start early.
      const a = f.act,
        elapsed = f.st === 'wind' ? f.t - a.wind : f.t,
        tail = a.melee && a.time > 0.55 ? 0.32 : 0.52,
        turn = Math.max(0.02, a.time - tail);
      if (f.then || a.time <= 0.2 || (a.land && !f.fired)) wait = true;
      if (elapsed < turn) {
        if ((a.melee || (a.red && a.push)) && elapsed + ahead >= turn) drawing = true;
        else wait = true;
      }
    }
    e.slot = Math.min(2, slot);
    if (wait || busy >= 2 || !e.ready(d)) return false;
    // Ink cords and arrows can land after their owners have recovered.
    // Start the next wind-up just as the last arrow is about to land.
    for (const h of g.haz)
      if ((h.cord && !h.done && !h.gone) || (h instanceof Fall && h.wait - h.t > 0.27 + ahead)) return false;
    if (drawing) return true;
    // Alternate sides when possible. An archer who waited longer takes
    // priority over a closer fighter who has just finished his turn.
    const weight = (f, x) => Math.min(4, f.t) - Math.abs(x) / 710 + (x * side < 0 ? 0.6 : 0),
      score = weight(e, dx);
    for (const f of g.foes) {
      if (f === e || f.st !== 'fight' || f.gone || f.boss || f.lamp || !f.awake || f.listen || !f.ready) continue;
      const x = f.x - px;
      if (weight(f, x) > score && f.ready(Math.abs(x))) return false;
    }
    return true;
  }

  lessonTurn(e) {
    const px = this.g.player.x,
      a = this.g.foes.filter((f) => !f.lamp && !f.gone && f.awake && f.rig && !f.boss),
      far = (f) => Math.abs(f.x - px) + f.cool * 60;
    const busy = a.filter((f) => f !== e && (f.st === 'wind' || f.st === 'hit')).length,
      i = a
        .filter((f) => f.st === 'fight')
        .sort((p, q) => far(p) - far(q))
        .indexOf(e);
    e.slot = Math.max(0, i - 1);
    return busy + i < 2;
  }

  alarm(from) {
    for (const f of this.g.foes)
      if (!f.lamp && !f.gone && !f.boss && !f.awake && Math.abs(f.x - from.x) < 620)
        f.wake(f === from ? 0 : 0.18 + rnd(0.3));
  }

  // ---- every step
  direct(dt) {
    const g = this.g,
      B = g.level.boss,
      p = g.player;
    for (const q of g.groups) this.group(q);
    if (g.arena) g.arena.t += dt;
    if (!g.bossFoe && !p.dead && !g.arena) {
      const M = this.mids().find((q) => !q.done && p.x > q.at && p.x < q.lock[1]);
      if (M) this.meet(M);
      else if (B && p.x > B.at) this.meet(B);
    }
    this.boss(dt);
    this.exit(dt);
    this.hint();
  }

  group(q) {
    const g = this.g,
      p = g.player;
    if (q.st === 'wait') {
      // A patrol's spawn radius can reach into the previous arena. If
      // spawned now, fallTo clamps the whole patrol to its locked edge.
      // Let the active group finish all its waves before loading the next.
      if (g.arena) return;
      if (q.foes && p.x > q.at - 900) {
        q.st = 'on';
        q.live = q.foes.map((o) => this.spawn(o));
      }
      if (q.waves && p.x > q.at && (q.y === undefined || p.y > q.y - 90)) {
        // y: up there, not for somebody who is just falling past it
        q.st = 'on';
        q.w = 0;
        this.sealRoad(q.at);
        g.arena = { lock: q.lock, t: 0 };
        g.sfx('gong');
        q.live = q.waves[0].map((o) => this.spawn(o, true));
      }
    } else if (q.st === 'on' && q.live.every((e) => e.gone)) {
      if (q.waves && ++q.w < q.waves.length) {
        q.live = q.waves[q.w].map((o) => this.spawn(o, true));
        return;
      }
      q.st = 'done';
      if (q.waves) {
        g.arena = null;
        g.sfx('open');
        g.slow = Math.max(g.slow, 0.5);
      }
      if (p.x < g.level.end - 200 && !p.dead) this.rest(q);
    }
  }

  // Leaving a patrol behind is not a kill, a checkpoint or a refill.
  // Resolve it before narrowing bounds, or every pursuer (and even a
  // sleeping archer) teleports onto the new arena's left seal.
  sealRoad(at) {
    const g = this.g;
    for (const q of g.groups) {
      if (!q.foes || q.st !== 'on' || q.at >= at) continue;
      q.st = 'done';
      for (const e of q.live) {
        if (!e.gone && Math.abs(e.x - g.player.x) < 800) g.fx.ink(e.x, e.y + 70, 9, 260);
        e.gone = true;
      }
    }
    // The only attacks in flight at the first gong belong to the old fight.
    g.shots.length = g.haz.length = g.waves.length = 0;
    g.combat.tells.clear();
  }

  // level.mids: those who stand in her way before the end of the road: [{ k: who (bosses/mids.js), at, lock, x, cue }].
  // Whoever is behind the place where she woke has been dealt with
  mids() {
    const g = this.g,
      L = g.level.mids || [];
    for (const q of L) if (q.done === undefined) q.done = q.at < g.check.x - 100;
    return L;
  }

  // a fight is over: a bottle is refilled, and this is where she would wake again
  rest(q) {
    const g = this.g,
      p = g.player;
    if (p.flask < p.flaskMax && !g.lesson) {
      p.flask++;
      g.sfx('yao');
      g.ui.gotFlask();
    }
    const least = q.k ? q.at + 140 : q.lock ? q.lock[0] + 80 : -1e9; // past the line where he wakes, or he would be there again
    g.check = { x: clamp(p.safeX, least, 1e9), y: q.k && p.safeX < least ? 0 : p.safeY };
    this.store();
  }

  // the first road keeps nothing: who leaves it halfway begins it again
  store() {
    if (!this.g.lesson) this.g.flow.store();
  }

  // the one at the end, or one of those on the way (B.k). Each of them counts for himself how often she has lost to him
  meet(B) {
    const g = this.g,
      p = g.player,
      mid = B.k && MIDS[B.k],
      id = mid ? `${g.dream.id}:${B.k}` : g.dream.id;
    this.sealRoad(B.at);
    for (const f of g.foes)
      if (!f.gone && !f.lamp) {
        f.gone = true;
        g.fx.ink(f.x, f.y + 70, 9, 260);
      }
    for (const q of g.groups) if (!mid || q.at < B.at) q.st = 'done';
    if (g.tried !== id) {
      g.tried = id;
      g.tries = 0;
    }
    if (!mid && !g.trial) g.flow.reel(); // the next film has the whole fight to arrive
    const b = (g.bossFoe = new (mid || g.dream.boss)(g, { ...B, y: B.y || 0 }));
    const relief = b.relief ?? g.tries;
    b.hp *= bossLife(relief);
    b.maxHp = b.hp;
    p.mp = p.maxMp;
    p.breathDelay = 0;
    p.flaskMax = flasks(relief);
    p.flask = p.flaskMax; // the same dream wears thinner every time you wake from it
    g.foes.push(b);
    if (B.lock) g.arena = { lock: B.lock, t: 0 };
    g.check = { x: B.at - 60, y: B.py || 0 };
    this.store();
    if (B.cue) g.snd.music(B.cue);
  }

  // one of those on the way has stood aside. He stays where he is; the road is open again
  passed(b) {
    const g = this.g,
      p = g.player,
      M = this.mids().find((q) => q.k === b.k);
    g.bossFoe = null;
    g.arena = null;
    g.tried = null;
    g.tries = 0;
    g.ui.bossBar(null);
    g.sfx('open');
    if (M.cue) g.snd.music(g.dream.music || 'calm');
    M.done = true;
    p.flaskMax = flasks(0);
    p.flask = Math.min(p.flask, p.flaskMax);
    this.rest(M);
    if (g.beat) g.beat('mid:' + b.k, b);
  }

  boss(dt) {
    const g = this.g,
      b = g.bossFoe,
      S = g.scn;
    if (!b) return;
    if (b.season !== undefined)
      S.force = b.snap ? b.season : damp(S.force === undefined ? S.s : S.force, b.season, 2.2, dt); // he carries the light of the dream with him
    g.ui.bossBar(b.over || b.st === 'intro' ? null : b.say, b.hp / b.maxHp, b.cells);
  }

  exit(dt) {
    const g = this.g,
      q = g.exit;
    if (!q) return;
    q.t += dt;
    if (g.player.x > q.x) {
      g.exit = null;
      g.hintNow = null;
      g.flow.leave();
    } else if (q.t > 2.6) g.hintNow = { k: [['D'], '往前走'] };
  }

  hint() {
    const g = this.g,
      p = g.player;
    let h = g.hintNow;
    if (
      !h &&
      !g.lesson &&
      p.hp < EASE.low &&
      p.hp > 0 &&
      p.flask > 0 &&
      (g.book.drunk || 0) < EASE.told &&
      p.st !== 'drink' &&
      p.heal <= 0
    )
      h = DRINK;
    if (!h && !g.bossFoe && g.mode === 'play' && !p.dead)
      for (const q of g.level.hints) if (p.x > q.x && p.x < q.to) h = q;
    g.ui.tell(h);
  }

  // A boss kill is not a pillar. Only a manual crossing and click grants growth. how: 'walk' = she walks out herself; otherwise she is taken along after a while
  cleared(how) {
    const g = this.g;
    g.arena = null;
    g.ui.bossBar(null);
    g.snd.music('calm');
    if (how === 'walk' && !g.fast) g.exit = { t: 0, x: g.level.x1 - 150 };
    else g.after(how ? 5.2 : 4.4, () => g.flow.leave());
  }
}
